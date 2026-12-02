package com.mamais01.backend.service;

import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.model.User;
import com.mamais01.backend.order.service.OrderStateMachine;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.user.service.UserAccountService;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Quản lý đơn hàng phía admin (tách khỏi OrderService): danh sách đơn, đổi trạng thái đơn / thanh toán theo máy trạng
 * thái, gắn link vận chuyển SPX, sửa thông tin giao hàng, hoàn kho khi hủy / trả hàng.
 */
@Service
public class AdminOrderService {

    private final OrderStore orderStore;
    private final CouponService couponService;
    private final UserAccountService accounts;
    private final OrderNotifier notifier;
    private final InventoryService inventory;

    public AdminOrderService(OrderStore orderStore, CouponService couponService, UserAccountService accounts,
                             OrderNotifier notifier, InventoryService inventory) {
        this.orderStore = orderStore;
        this.couponService = couponService;
        this.accounts = accounts;
        this.notifier = notifier;
        this.inventory = inventory;
    }

    public Page<Order> getAllOrders(String status, String paymentStatus, String search, String sortField, String orderDir, int page, int limit) {
        Page<Order> result = orderStore.search(status, paymentStatus, search, sortField, orderDir, page, limit);

        // Thông tin khách của cả trang nạp trong 1 truy vấn (tránh N+1: trước đây mỗi đơn 2 câu)
        Map<String, User> byId = accounts.findBasicByIds(
                result.getContent().stream().map(Order::getUser).toList());
        result.forEach(o -> o.setUserObj(Order.UserDto.of(o.getUser() == null ? null : byId.get(o.getUser())))); // đơn khách vãng lai: không có user
        return result;
    }

    @Transactional
    public Order updateOrderStatus(String id, String orderStatus, String paymentStatus) {
        return updateOrderStatus(id, orderStatus, paymentStatus, "admin");
    }

    /**
     * Admin đổi trạng thái đơn / thanh toán theo máy trạng thái (A4): chỉ đi tiến từng bước, hủy trước khi hoàn tất,
     * không quay ngược. Mỗi lần đổi ghi lịch sử (A3) kèm người đổi. Gửi lại đúng trạng thái hiện tại → không đổi gì.
     */
    @Transactional
    public Order updateOrderStatus(String id, String orderStatus, String paymentStatus, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (orderStatus == null && paymentStatus == null) {
            throw ApiException.badRequest("Thiếu trạng thái cần cập nhật");
        }

        String previousStatus = order.getOrderStatus();
        String previousPayment = order.getPaymentStatus();
        boolean statusChanges = orderStatus != null && OrderStateMachine.checkOrder(previousStatus, orderStatus);
        boolean paymentChanges = paymentStatus != null && OrderStateMachine.checkPayment(previousPayment, paymentStatus);
        if (!statusChanges && !paymentChanges) {
            populateUserObj(order);
            return order; // không có gì thay đổi → không ghi lịch sử, không gửi email
        }

        // Ràng buộc giữa trạng thái đơn và thanh toán (trạng thái SAU khi đổi)
        String nextStatus = statusChanges ? orderStatus : previousStatus;
        String nextPayment = paymentChanges ? paymentStatus : previousPayment;
        if (paymentChanges && "paid".equals(paymentStatus) && "cancelled".equals(nextStatus)) {
            throw ApiException.badRequest("Đơn đã hủy, không thể ghi nhận đã thanh toán");
        }
        if (statusChanges && ("shipping".equals(orderStatus) || "completed".equals(orderStatus))
                && "bank_transfer".equals(order.getPaymentMethod()) && !"paid".equals(nextPayment)) {
            throw ApiException.badRequest("Đơn chuyển khoản chưa nhận được tiền, chưa thể giao hàng");
        }
        if (statusChanges && "cancelled".equals(orderStatus) && "paid".equals(nextPayment)) {
            // Không để đơn "đã hủy" mà vẫn "đã thanh toán" (không ai biết phải hoàn tiền): hủy kèm hoàn tiền
            throw ApiException.badRequest("Đơn đã thanh toán: hãy hoàn tiền cho khách và chọn \"Đã hoàn tiền\" khi hủy đơn");
        }

        if (statusChanges) order.setOrderStatus(orderStatus);
        if (paymentChanges) order.setPaymentStatus(paymentStatus);
        String note = "Admin cập nhật trạng thái";

        // Trả hàng: đơn đã giao xong được hoàn tiền → hàng về lại kho
        if (paymentChanges && "refunded".equals(paymentStatus) && "completed".equals(nextStatus)) {
            note = "Khách trả hàng, đã hoàn tiền, nhập lại kho";
            restoreStock(order, InventoryMovementReason.RETURN_RESTOCK, actor, note);
        }

        if (statusChanges && "completed".equals(orderStatus)) {
            order.setDeliveredAt(Instant.now());
            note = "Giao hàng thành công";
            // C3: COD giao thành công = đã thu tiền (trừ khi admin chỉ định trạng thái thanh toán khác)
            if (paymentStatus == null && "cod".equals(order.getPaymentMethod()) && "pending".equals(order.getPaymentStatus())) {
                order.setPaymentStatus("paid");
                note = "Giao hàng thành công, đã thu tiền COD";
            }
        }

        if (statusChanges && "cancelled".equals(orderStatus)) {
            order.setCancelledAt(Instant.now());
            // Hủy khi đang giao = giao không thành công (hàng quay về kho); còn lại là hủy trước khi giao
            boolean deliveryFailed = "shipping".equals(previousStatus);
            note = deliveryFailed ? "Giao hàng không thành công, hàng về kho" : "Admin hủy đơn";
            if (order.getCancelledReason() == null || order.getCancelledReason().isBlank()) order.setCancelledReason(note);
            restoreStock(order, deliveryFailed ? InventoryMovementReason.DELIVERY_FAILED : InventoryMovementReason.ORDER_CANCELLED,
                    actor, note);
            // E3: chỉ hoàn lượt khi hủy TRƯỚC khi giao (chờ xác nhận / đã xác nhận)
            if (!deliveryFailed) {
                couponService.releaseForOrder(order.getId());
            }
        }

        Order saved = orderStore.update(order, actor, note);

        // Báo khách khi đơn được xác nhận / đang giao / giao thành công / bị hủy (qua outbox, gửi sau khi lưu xong)
        if (statusChanges && OrderNotifier.NOTIFIED_STATUSES.contains(orderStatus)) {
            notifier.statusChanged(saved.getId());
        }

        return saved;
    }

    /** Tên miền được phép cho link tra cứu vận chuyển (SPX và tên miền con) — link này được gửi cho khách qua email. */
    static final java.util.Set<String> TRACKING_HOSTS = java.util.Set.of("spx.vn");
    private static final java.util.regex.Pattern TRACKING_NUMBER = java.util.regex.Pattern.compile("^[A-Z0-9-]{4,40}$");
    /** Trạng thái được gắn link tra cứu: đã xác nhận (vừa tạo vận đơn trên SPX), đang giao, đã giao (sửa lại link). */
    private static final java.util.Set<String> TRACKING_STATUSES = java.util.Set.of("confirmed", "shipping", "completed");

    /**
     * Admin gắn link tra cứu SPX (và mã vận đơn, tùy chọn) vào đơn sau khi tạo vận đơn trên SPX. Để trống link = gỡ link.
     * {@code notify}: đơn "Đã xác nhận" → chuyển sang "Đang giao" (khách nhận email kèm link); đơn "Đang giao" → gửi lại
     * email "Đang giao" có link mới. Đơn đã giao không gửi email.
     */
    @Transactional
    public Order updateTracking(String id, String trackingUrl, String trackingNumber, boolean notify, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        String status = order.getOrderStatus();
        if (!TRACKING_STATUSES.contains(status)) {
            throw ApiException.badRequest("Chỉ gắn link vận chuyển cho đơn đã xác nhận, đang giao hoặc đã giao (đơn đang \""
                    + OrderStateMachine.label(status) + "\")");
        }
        String url = normalizeTrackingUrl(trackingUrl);
        String number = trackingNumber == null || trackingNumber.isBlank() ? null : trackingNumber.trim().toUpperCase();
        if (number != null && !TRACKING_NUMBER.matcher(number).matches()) {
            throw ApiException.badRequest("Mã vận đơn chỉ gồm chữ, số, dấu gạch ngang (4–40 ký tự)");
        }
        if (url == null && number != null) throw ApiException.badRequest("Vui lòng nhập link tra cứu vận chuyển");
        if (url == null && notify) throw ApiException.badRequest("Chưa có link tra cứu để gửi cho khách");

        boolean changed = !java.util.Objects.equals(url, order.getTrackingUrl())
                || !java.util.Objects.equals(number, order.getTrackingNumber());
        order.setTrackingUrl(url);
        order.setTrackingNumber(number);
        Order saved = changed
                ? orderStore.update(order, actor, url == null ? "Gỡ link vận chuyển" : "Cập nhật link vận chuyển SPX")
                : order;

        if (notify) {
            if ("confirmed".equals(status)) {
                // Đã giao cho SPX → "Đang giao": cùng kiểm tra + lịch sử + email như đổi trạng thái thường
                return updateOrderStatus(id, "shipping", null, actor);
            }
            if ("shipping".equals(status)) notifier.statusChanged(saved.getId());
        }
        populateUserObj(saved);
        return saved;
    }

    /** Link tra cứu: https, đúng tên miền SPX, không chứa thông tin đăng nhập; trống → null. */
    static String normalizeTrackingUrl(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = raw.trim();
        if (s.length() > 500) throw ApiException.badRequest("Link tra cứu quá dài (tối đa 500 ký tự)");
        java.net.URI uri;
        try {
            uri = new java.net.URI(s);
        } catch (java.net.URISyntaxException e) {
            throw ApiException.badRequest("Link tra cứu không hợp lệ");
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
        boolean allowedHost = TRACKING_HOSTS.stream().anyMatch(h -> host.equals(h) || host.endsWith("." + h));
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getUserInfo() != null || !allowedHost) {
            throw ApiException.badRequest("Link tra cứu phải là link https của SPX (spx.vn)");
        }
        return s;
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo) {
        return updateOrderShippingInfo(id, newShippingInfo, "admin");
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (!OrderStateMachine.canEditShipping(order.getOrderStatus())) {
            throw ApiException.badRequest("Đơn đang ở trạng thái \"" + OrderStateMachine.label(order.getOrderStatus())
                    + "\", không sửa được thông tin giao hàng (chỉ sửa khi chưa giao)");
        }
        if (newShippingInfo == null) throw ApiException.badRequest("Thiếu thông tin giao hàng");

        ShippingInfo currentShippingInfo = order.getShippingInfo();
        if (currentShippingInfo == null) {
            currentShippingInfo = new ShippingInfo();
        }

        // Update fields if provided
        if (newShippingInfo.getFullName() != null) currentShippingInfo.setFullName(newShippingInfo.getFullName());
        if (newShippingInfo.getEmail() != null) currentShippingInfo.setEmail(newShippingInfo.getEmail());
        if (newShippingInfo.getPhone() != null) currentShippingInfo.setPhone(newShippingInfo.getPhone());
        if (newShippingInfo.getStreet() != null) currentShippingInfo.setStreet(newShippingInfo.getStreet());
        if (newShippingInfo.getWard() != null) currentShippingInfo.setWard(newShippingInfo.getWard());
        if (newShippingInfo.getDistrict() != null) currentShippingInfo.setDistrict(newShippingInfo.getDistrict());
        if (newShippingInfo.getProvince() != null) currentShippingInfo.setProvince(newShippingInfo.getProvince());
        if (newShippingInfo.getNote() != null) currentShippingInfo.setNote(newShippingInfo.getNote());

        order.setShippingInfo(currentShippingInfo);

        for (String required : new String[]{currentShippingInfo.getFullName(), currentShippingInfo.getPhone(), currentShippingInfo.getStreet()}) {
            if (required == null || required.isBlank()) {
                throw ApiException.badRequest("Họ tên, số điện thoại và địa chỉ người nhận không được để trống");
            }
        }
        OrderInputRules.validateShipping(currentShippingInfo);

        return orderStore.update(order, actor, "Admin sửa thông tin giao hàng");
    }

    /** Hoàn kho ở PostgreSQL cho mọi món của đơn (gộp cùng sản phẩm + size), ghi sổ kho kèm lý do; sản phẩm đã xóa thì bỏ qua. */
    private void restoreStock(Order order, InventoryMovementReason reason, String actor, String note) {
        Map<String, Integer> qty = new java.util.TreeMap<>(); // cùng thứ tự khóa với lúc trừ kho → không deadlock
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() == null || item.getSize() == null || item.getQty() == null) continue;
            qty.merge(item.getProduct() + "|" + item.getSize().trim().toUpperCase(), item.getQty(), Integer::sum);
        }
        for (Map.Entry<String, Integer> e : qty.entrySet()) {
            String[] key = e.getKey().split("\\|", 2);
            inventory.releaseStock(key[0], key[1], e.getValue(), order.getId(), actor, reason, note);
        }
    }

    private void populateUserObj(Order order) {
        if (order.getUser() != null) {
            order.setUserObj(Order.UserDto.of(accounts.findBasicByIds(List.of(order.getUser())).get(order.getUser())));
        }
    }
}
