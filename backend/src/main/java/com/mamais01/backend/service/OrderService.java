package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.*;
import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.order.service.OrderPricing;
import com.mamais01.backend.order.service.OrderStateMachine;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.bson.types.ObjectId;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.DoubleSummaryStatistics;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(OrderService.class);

    private final OrderStore orderStore;
    private final ProductRepository productRepository;
    private final CouponService couponService;
    private final UserAccountService accounts;
    private final EmailService emailService;
    private final InventoryService inventory;

    public OrderService(OrderStore orderStore,
                        ProductRepository productRepository,
                        CouponService couponService,
                        UserAccountService accounts,
                        EmailService emailService,
                        InventoryService inventory) {
        this.orderStore = orderStore;
        this.productRepository = productRepository;
        this.couponService = couponService;
        this.accounts = accounts;
        this.emailService = emailService;
        this.inventory = inventory;
    }

    @Transactional
    public Order createOrder(Order orderRequest, User currentUser) {
        if (orderRequest.getItems() == null || orderRequest.getItems().isEmpty()) {
            throw ApiException.badRequest("Không có sản phẩm nào trong đơn hàng");
        }
        if (orderRequest.getShippingInfo() == null) {
            throw ApiException.badRequest("Thiếu thông tin giao hàng");
        }
        validateOrderInput(orderRequest);

        if (currentUser != null) {
            orderRequest.setUser(currentUser.getId());
            orderRequest.setGuest(false);
            
            // Sync phone number to User profile if it's missing
            if (orderRequest.getShippingInfo() != null && 
                orderRequest.getShippingInfo().getPhone() != null &&
                !orderRequest.getShippingInfo().getPhone().isEmpty()) {
                
                if (currentUser.getPhone() == null || currentUser.getPhone().isEmpty()) {
                    accounts.fillPhoneIfMissing(currentUser.getId(), orderRequest.getShippingInfo().getPhone());
                }
            }
        } else {
            orderRequest.setGuest(true);
        }

        // Server quyết định các trường trạng thái / thời gian: KHÔNG nhận từ trình duyệt
        // (trước đây gửi kèm "_id" ghi đè được đơn người khác, gửi "paymentStatus":"paid" thành đơn đã thanh toán...)
        resetServerControlledFields(orderRequest);

        // 1) Kiểm tra TOÀN BỘ món trước khi ghi bất cứ gì. Gộp các dòng cùng sản phẩm + size
        //    (trước đây kiểm tra từng dòng riêng → 2 dòng cùng size có thể trừ kho xuống âm; món sau lỗi thì món trước đã bị trừ kho)
        //    Tồn kho đọc từ PostgreSQL (nguồn gốc, task 4.3); MongoDB chỉ còn là bản sao để lọc / hiển thị.
        Map<String, Product> products = new LinkedHashMap<>();
        Map<String, Integer> requested = new LinkedHashMap<>(); // "productId|SIZE" → tổng số lượng
        BigDecimal itemsPrice = BigDecimal.ZERO;
        for (OrderItem item : orderRequest.getItems()) {
            Product product = products.computeIfAbsent(item.getProduct(), pid -> productRepository.findById(pid)
                    .orElseThrow(() -> ApiException.badRequest("Không tìm thấy sản phẩm " + item.getName())));
            if (!product.isActive()) {
                throw ApiException.badRequest("Sản phẩm " + product.getName() + " đã ngừng bán, vui lòng xóa khỏi giỏ hàng");
            }
            // E1: giá lấy từ CSDL. Giá trong giỏ khác giá hiện tại (admin vừa đổi giá / giỏ cũ / sửa request) → từ chối,
            // không tự lấy giá mới để khách không bị tính số tiền khác với số đã thấy khi bấm Đặt hàng.
            if (!OrderPricing.samePrice(item.getPrice(), product.getPrice())) {
                throw ApiException.badRequest("Giá sản phẩm " + product.getName() + " đã thay đổi (giá hiện tại "
                        + formatCurrency(product.getPrice()) + "). Vui lòng xóa sản phẩm khỏi giỏ và thêm lại");
            }
            // Ảnh chụp lúc mua lấy từ CSDL (không tin tên / ảnh do trình duyệt gửi)
            item.setPrice(product.getPrice());
            item.setName(product.getName());
            if (product.getImages() != null && !product.getImages().isEmpty()) item.setImage(product.getImages().get(0));
            String size = item.getSize().trim().toUpperCase();
            int stock = inventory.getVariant(product.getId(), size)
                    .orElseThrow(() -> ApiException.badRequest("Không tìm thấy size " + item.getSize() + " cho sản phẩm " + product.getName()))
                    .getStock();
            int totalQty = requested.merge(product.getId() + "|" + size, item.getQty(), Integer::sum);
            if (stock < totalQty) {
                throw ApiException.badRequest("Sản phẩm " + product.getName() + " (Size " + item.getSize() + ") không đủ hàng trong kho (Còn: " + stock + ")");
            }
            itemsPrice = itemsPrice.add(OrderPricing.lineTotal(OrderPricing.money(product.getPrice()), item.getQty()));
        }

        // 2) Mã giảm giá (PostgreSQL, cùng giao dịch với việc tạo đơn): giành lượt nguyên tử, kiểm tra mỗi khách 1 lần.
        //    Mã không dùng được → 400 kèm lý do, chưa có gì bị ghi. Tạo đơn lỗi phía sau → giao dịch rollback → lượt tự trả lại.
        BigDecimal discountAmount = BigDecimal.ZERO;
        String couponCode = orderRequest.getCouponCode() == null ? "" : orderRequest.getCouponCode().trim();
        if (!couponCode.isEmpty()) {
            AppliedCoupon applied = couponService.applyToOrder(couponCode, itemsPrice.doubleValue(),
                    currentUser == null ? null : currentUser.getId(), orderRequest.getShippingInfo().getPhone(), orderRequest.getId());
            discountAmount = BigDecimal.valueOf(applied.discountAmount());
            couponCode = applied.code();
        }
        orderRequest.setCouponCode(couponCode);

        // 3) Mọi kiểm tra đã qua → trừ kho NGUYÊN TỬ ở PostgreSQL (UPDATE ... WHERE stock >= qty) + ghi sổ kho + tăng đã bán,
        //    cùng giao dịch với lượt mã giảm giá. 2 khách cùng mua món cuối: chỉ 1 người được, người kia nhận 400 và
        //    toàn bộ giao dịch (cả lượt mã) được hoàn lại. Bản sao MongoDB tự đồng bộ qua outbox sau khi commit.
        String actor = currentUser != null ? currentUser.getId() : "guest";
        for (Map.Entry<String, Integer> e : requested.entrySet()) {
            String[] key = e.getKey().split("\\|", 2);
            inventory.reserveStock(key[0], key[1], e.getValue(), orderRequest.getId(), actor);
        }

        // C4: phí ship tính trên tiền hàng SAU giảm giá (1 quy tắc chung với giỏ hàng)
        BigDecimal shippingPrice = OrderPricing.shipping(itemsPrice, discountAmount);
        orderRequest.setItemsPrice(itemsPrice.doubleValue());
        orderRequest.setDiscountAmount(discountAmount.doubleValue());
        orderRequest.setShippingPrice(shippingPrice.doubleValue());
        orderRequest.setTotalPrice(OrderPricing.total(itemsPrice, discountAmount, shippingPrice).doubleValue());

        // 4) Lưu đơn ở PostgreSQL — CÙNG giao dịch với lượt mã + trừ kho: lỗi ở bất kỳ bước nào → không còn gì bị ghi
        Map<String, String> categoryByProduct = new HashMap<>();
        products.values().forEach(p -> { if (p.getCategory() != null) categoryByProduct.put(p.getId(), p.getCategory()); });
        Order createdOrder = orderStore.create(orderRequest, categoryByProduct, actor);

        // Email xác nhận: lỗi gửi email không được làm hỏng đơn đã đặt thành công
        try {
            sendOrderConfirmationEmail(createdOrder, currentUser);
        } catch (Exception e) {
            log.warn("Đơn #{}: không gửi được email xác nhận", getShortId(createdOrder.getId()), e);
        }

        return createdOrder;
    }

    /** Các trường do server quyết định khi tạo đơn; mã đơn do server cấp (không nhận _id từ trình duyệt). */
    static void resetServerControlledFields(Order order) {
        order.setId(new ObjectId().toHexString());
        order.setOrderStatus("pending");
        order.setPaymentStatus("pending");
        order.setDeliveredAt(null);
        order.setCancelledAt(null);
        order.setCancelledReason(null);
        order.setCreatedAt(null);
        order.setUpdatedAt(null);
        order.setUserObj(null);
        order.setDiscountAmount(0.0);
    }

    static final int MAX_ITEMS_PER_ORDER = 50;
    static final int MAX_QTY_PER_ITEM = 99;

    /**
     * Giới hạn đầu vào khi đặt hàng (A10). Quan trọng nhất là số lượng: trước đây qty âm làm tồn kho TĂNG
     * và tổng tiền âm. Độ dài thông tin giao hàng khớp với cột PostgreSQL sẽ dùng ở bảng orders.
     */
    static void validateOrderInput(Order order) {
        if (order.getItems().size() > MAX_ITEMS_PER_ORDER) {
            throw ApiException.badRequest("Đơn hàng tối đa " + MAX_ITEMS_PER_ORDER + " sản phẩm");
        }
        for (OrderItem item : order.getItems()) {
            if (item == null || item.getProduct() == null || item.getProduct().isBlank() || item.getSize() == null) {
                throw ApiException.badRequest("Sản phẩm trong đơn hàng không hợp lệ");
            }
            if (item.getQty() == null || item.getQty() < 1 || item.getQty() > MAX_QTY_PER_ITEM) {
                throw ApiException.badRequest("Số lượng mỗi sản phẩm phải từ 1 đến " + MAX_QTY_PER_ITEM);
            }
            if (item.getPrice() == null || item.getPrice() < 0) {
                throw ApiException.badRequest("Giá sản phẩm trong đơn hàng không hợp lệ");
            }
        }
        validateShipping(order.getShippingInfo());
        maxLength(order.getCouponCode(), 50, "Mã giảm giá");
    }

    /** Giới hạn thông tin giao hàng (khớp độ dài cột PostgreSQL) — dùng khi đặt hàng và khi admin sửa địa chỉ. */
    static void validateShipping(ShippingInfo s) {
        maxLength(s.getFullName(), 100, "Họ tên người nhận");
        maxLength(s.getEmail(), 255, "Email");
        maxLength(s.getPhone(), 20, "Số điện thoại");
        maxLength(s.getStreet(), 255, "Địa chỉ");
        maxLength(s.getWard(), 100, "Phường / xã");
        maxLength(s.getDistrict(), 100, "Quận / huyện");
        maxLength(s.getProvince(), 100, "Tỉnh / thành");
        maxLength(s.getNote(), 500, "Ghi chú");
    }

    private static void maxLength(String value, int max, String label) {
        if (value != null && value.length() > max) {
            throw ApiException.badRequest(label + " quá dài (tối đa " + max + " ký tự)");
        }
    }

    public Page<Order> getMyOrders(User currentUser, String status, int page, int limit) {
        return orderStore.findByUser(currentUser.getId(), status, page, limit);
    }

    /**
     * Tra cứu đơn hàng không cần đăng nhập (dùng cho chatbot / khách vãng lai).
     * Khách phải cung cấp đúng mã đơn (8 ký tự cuối, như hiển thị "#ABCD1234") VÀ SĐT đặt hàng.
     * Chỉ trả về thông tin tối thiểu, không trả địa chỉ chi tiết / email.
     */
    public Map<String, Object> trackOrder(String code, String phone) {
        String normalizedCode = code == null ? "" : code.trim().replace("#", "").toLowerCase();
        String digits = phone == null ? "" : phone.replaceAll("\\D", "");
        if (normalizedCode.length() < 8 || digits.length() < 9) {
            throw ApiException.badRequest("Vui lòng cung cấp mã đơn hàng (8 ký tự) và số điện thoại đặt hàng");
        }

        // Chuẩn hóa SĐT về dạng 0xxxxxxxxx rồi sinh các cách viết phổ biến
        String local = digits.startsWith("84") ? "0" + digits.substring(2) : digits;
        if (!local.startsWith("0")) local = "0" + local;
        String national = local.substring(1);
        List<String> phoneVariants = List.of(local, "84" + national, "+84" + national, phone.trim());

        Order order = orderStore.findByShipPhones(phoneVariants).stream()
                .filter(o -> o.getId() != null && o.getId().toLowerCase().endsWith(normalizedCode))
                .findFirst()
                // Cùng một thông báo cho cả 2 trường hợp sai mã / sai SĐT để tránh dò thông tin
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy đơn hàng với mã và số điện thoại này"));

        List<Map<String, Object>> items = order.getItems().stream()
                .map(i -> Map.<String, Object>of(
                        "name", String.valueOf(i.getName()),
                        "size", String.valueOf(i.getSize()),
                        "qty", i.getQty() == null ? 0 : i.getQty(),
                        "price", i.getPrice() == null ? 0.0 : i.getPrice()))
                .collect(Collectors.toList());

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("id", order.getId());
        result.put("code", order.getId().substring(order.getId().length() - 8).toUpperCase());
        result.put("orderStatus", order.getOrderStatus());
        result.put("paymentMethod", order.getPaymentMethod());
        result.put("paymentStatus", order.getPaymentStatus());
        result.put("items", items);
        result.put("itemsPrice", order.getItemsPrice());
        result.put("shippingPrice", order.getShippingPrice());
        result.put("discountAmount", order.getDiscountAmount());
        result.put("totalPrice", order.getTotalPrice());
        result.put("province", order.getShippingInfo() != null ? order.getShippingInfo().getProvince() : null);
        result.put("createdAt", order.getCreatedAt());
        result.put("deliveredAt", order.getDeliveredAt());
        result.put("cancelledAt", order.getCancelledAt());
        return result;
    }

    public Order getOrderById(String id, User currentUser) {
        Order order = orderStore.findById(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));

        if (!java.util.Objects.equals(order.getUser(), currentUser.getId()) && !"admin".equals(currentUser.getRole())) {
            throw ApiException.forbidden("Not authorized");
        }
        
        populateUserObj(order);
        return order;
    }

    @Transactional
    public Order cancelOrder(String id, String reason, User currentUser) {
        Order order = orderStore.findById(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));

        if (!java.util.Objects.equals(order.getUser(), currentUser.getId())) {
            throw ApiException.forbidden("Not authorized");
        }

        if (!OrderStateMachine.customerCanCancel(order.getOrderStatus())) {
            throw ApiException.badRequest("Đơn hàng đang ở trạng thái \"" + OrderStateMachine.label(order.getOrderStatus())
                    + "\", không thể hủy. Vui lòng liên hệ cửa hàng nếu cần hỗ trợ");
        }

        order.setOrderStatus("cancelled");
        order.setCancelledAt(Instant.now());
        String why = reason == null || reason.isBlank() ? "Khách hủy đơn" : reason.trim();
        order.setCancelledReason(why.length() > 500 ? why.substring(0, 500) : why);

        // Hoàn kho (PostgreSQL, ghi sổ kho ORDER_CANCELLED)
        restoreStock(order, InventoryMovementReason.ORDER_CANCELLED, currentUser.getId(), "Khách hủy đơn");
        // E3: hủy trước khi giao → hoàn lượt dùng mã
        couponService.releaseForOrder(order.getId());

        return orderStore.update(order, currentUser.getId(), order.getCancelledReason());
    }

    public Page<Order> getAllOrders(String status, String paymentStatus, String search, String sortField, String orderDir, int page, int limit) {
        Page<Order> result = orderStore.search(status, paymentStatus, search, sortField, orderDir, page, limit);

        result.forEach(this::populateUserObj);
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
        Order order = orderStore.findById(id)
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

        if (statusChanges) order.setOrderStatus(orderStatus);
        if (paymentChanges) order.setPaymentStatus(paymentStatus);
        String note = "Admin cập nhật trạng thái";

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

        // Notify user if status changed to confirmed or shipping
        if (statusChanges && ("confirmed".equals(orderStatus) || "shipping".equals(orderStatus))) {
            try {
                sendStatusUpdateEmail(saved);
            } catch (Exception e) {
                log.warn("Đơn #{}: không gửi được email cập nhật trạng thái", getShortId(saved.getId()), e);
            }
        }

        return saved;
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo) {
        return updateOrderShippingInfo(id, newShippingInfo, "admin");
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo, String actor) {
        Order order = orderStore.findById(id)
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
        validateShipping(currentShippingInfo);

        return orderStore.update(order, actor, "Admin sửa thông tin giao hàng");
    }

    public Map<String, Object> getAdminStats() {
        // Đếm / cộng bằng SQL ở PostgreSQL (không tải toàn bộ đơn). Cách tính giữ như cũ; tách doanh thu ở task 5.8.
        long totalOrders = orderStore.count();
        long pendingOrders = orderStore.countByStatus("pending");
        long totalProducts = productRepository.count();
        double totalRevenue = orderStore.sumTotalNotCancelled().doubleValue();

        return Map.of(
                "totalRevenue", totalRevenue,
                "monthRevenue", totalRevenue, // simplified
                "revenueGrowth", 0, // simplified
                "totalOrders", totalOrders,
                "pendingOrders", pendingOrders,
                "totalProducts", totalProducts
        );
    }
    
    // Admin reports method (simplified for brevity)
    public Map<String, Object> getAdminReports(int days) {
        Instant threshold = Instant.now().minus(days, ChronoUnit.DAYS);

        // Revenue by day (múi giờ sửa ở task 5.8)
        Map<String, DoubleSummaryStatistics> revByDay = orderStore.findCreatedAfter(threshold).stream()
            .filter(o -> !"cancelled".equals(o.getOrderStatus()))
            .collect(Collectors.groupingBy(
                o -> LocalDate.ofInstant(o.getCreatedAt(), ZoneId.systemDefault()).toString(),
                Collectors.summarizingDouble(o -> o.getTotalPrice() != null ? o.getTotalPrice() : 0.0)
            ));
            
        List<Map<String, Object>> revenueByDay = revByDay.entrySet().stream()
            .sorted(Map.Entry.comparingByKey())
            .map(e -> Map.<String, Object>of(
                "_id", e.getKey(),
                "revenue", e.getValue().getSum(),
                "orders", e.getValue().getCount()
            ))
            .toList();

        // Orders by status
        Map<String, Long> statusCounts = orderStore.countGroupedByStatus();
            
        List<Map<String, Object>> ordersByStatus = statusCounts.entrySet().stream()
            .map(e -> Map.<String, Object>of("_id", e.getKey(), "count", e.getValue()))
            .toList();

        // Top products
        List<Map<String, Object>> topProducts = productRepository.findAll().stream()
            .sorted((p1, p2) -> Integer.compare(p2.getSold(), p1.getSold()))
            .limit(5)
            .map(p -> Map.<String, Object>of(
                "name", p.getName() != null ? p.getName() : "Unknown",
                "image", p.getImages() != null && !p.getImages().isEmpty() ? p.getImages().get(0) : "",
                "totalSold", p.getSold(),
                "totalRevenue", (p.getPrice() != null ? p.getPrice() : 0.0) * p.getSold()
            ))
            .toList();

        return Map.of(
            "revenueByDay", revenueByDay,
            "topProducts", topProducts,
            "ordersByStatus", ordersByStatus
        );
    }

    /** Hoàn kho ở PostgreSQL cho mọi món của đơn (gộp cùng sản phẩm + size), ghi sổ kho kèm lý do; sản phẩm đã xóa thì bỏ qua. */
    private void restoreStock(Order order, InventoryMovementReason reason, String actor, String note) {
        Map<String, Integer> qty = new LinkedHashMap<>();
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
            accounts.findById(order.getUser()).ifPresent(u -> {
                Order.UserDto dto = new Order.UserDto();
                dto.setId(u.getId());
                dto.setName(u.getName());
                dto.setEmail(u.getEmail());
                order.setUserObj(dto);
            });
        }
    }

    private void sendOrderConfirmationEmail(Order order, User currentUser) {
        String code = getShortId(order.getId());
        Optional<String> to = resolveRecipient(order, currentUser != null ? currentUser.getEmail() : null);
        if (to.isEmpty()) {
            log.info("Đơn #{}: không có email người nhận, bỏ qua email xác nhận", code);
            return;
        }
        emailService.sendEmail(to.get(), "[MAMAIS01] Xác nhận đơn hàng #" + code, buildOrderHtmlTemplate(order));
    }

    private void sendStatusUpdateEmail(Order order) {
        String code = getShortId(order.getId());
        String accountEmail = order.getUser() == null ? null
                : accounts.findEmailById(order.getUser()).orElse(null);
        Optional<String> to = resolveRecipient(order, accountEmail);
        if (to.isEmpty()) {
            log.info("Đơn #{}: không có email người nhận, bỏ qua email cập nhật trạng thái", code);
            return;
        }
        String statusText = "confirmed".equals(order.getOrderStatus()) ? "Đã xác nhận" : "Đang giao hàng";

        String html = "<h2>Cập nhật đơn hàng MAMAIS01</h2>" +
                      "<p>Đơn hàng <strong>#" + code + "</strong> của bạn đã được chuyển sang trạng thái: <strong>" + statusText + "</strong></p>";

        emailService.sendEmail(to.get(), "[MAMAIS01] Cập nhật đơn hàng #" + code, html);
    }

    /**
     * Người nhận email của đơn: ưu tiên email khách nhập khi đặt đơn (thông tin giao hàng),
     * không có thì dùng email tài khoản. Khách vãng lai không nhập email → không gửi.
     */
    static Optional<String> resolveRecipient(Order order, String accountEmail) {
        String shippingEmail = order.getShippingInfo() != null ? order.getShippingInfo().getEmail() : null;
        return java.util.stream.Stream.of(shippingEmail, accountEmail)
                .filter(e -> e != null && EMAIL_PATTERN.matcher(e.trim()).matches())
                .map(String::trim)
                .findFirst();
    }

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    /** Mã đơn 8 ký tự cuối của id, viết hoa — giống mã hiển thị trên website và dùng để tra cứu đơn. */
    static String getShortId(String id) {
        if (id == null || id.length() < 8) return id;
        return id.substring(id.length() - 8).toUpperCase();
    }
    
    private String formatCurrency(Double amount) {
        if (amount == null) return "0đ";
        java.text.NumberFormat format = java.text.NumberFormat.getInstance(new java.util.Locale("vi", "VN"));
        return format.format(amount) + "đ";
    }

    private String buildOrderHtmlTemplate(Order order) {
        StringBuilder itemsHtml = new StringBuilder();
        if (order.getItems() != null) {
            for (OrderItem item : order.getItems()) {
                itemsHtml.append(String.format("""
                    <tr>
                        <td style="padding-bottom: 15px;">
                            <p style="margin: 0 0 5px 0; font-weight: bold; font-size: 14px;">%s</p>
                            <p style="margin: 0; color: #9ca3af; font-size: 12px;">SIZE: %s</p>
                        </td>
                        <td align="center" style="padding-bottom: 15px; color: #9ca3af; font-size: 14px;">x%d</td>
                        <td align="right" style="padding-bottom: 15px; font-size: 14px;">%s</td>
                    </tr>
                """, item.getName(), item.getSize(), item.getQty(), formatCurrency(item.getPrice())));
            }
        }
        
        ShippingInfo ship = order.getShippingInfo();
        String fullName = ship != null && ship.getFullName() != null ? ship.getFullName() : "";
        String phone = ship != null && ship.getPhone() != null ? ship.getPhone() : "";
        String address = ship != null ? String.format("%s, %s, %s, %s", ship.getStreet(), ship.getWard(), ship.getDistrict(), ship.getProvince()) : "";
        String note = ship != null && ship.getNote() != null && !ship.getNote().isEmpty() ? ship.getNote() : "Không có";
        
        String shippingText = order.getShippingPrice() == null || order.getShippingPrice() == 0 ? "Freeship" : formatCurrency(order.getShippingPrice());
        String paymentText = "cod".equals(order.getPaymentMethod()) ? "Thanh toán khi nhận hàng" : 
                             ("momo".equals(order.getPaymentMethod()) ? "Thanh toán qua MoMo" : "Chuyển khoản ngân hàng");

        return String.format("""
            <table width="100%%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; font-family: 'Inter', Arial, sans-serif; color: #000; line-height: 1.5;">
                <tr>
                    <td align="center" style="padding-bottom: 20px;">
                        <h1 style="margin: 0; font-size: 28px; font-weight: 900; letter-spacing: -1px;">MAMA<span style="color: #9ca3af;">IS</span>01</h1>
                    </td>
                </tr>
                <tr>
                    <td style="border-top: 1px solid #e5e7eb; padding-top: 20px; padding-bottom: 20px;">
                        <h2 style="font-size: 16px; margin: 0 0 5px 0; text-transform: uppercase;">ĐƠN HÀNG ĐÃ ĐƯỢC XÁC NHẬN</h2>
                        <p style="margin: 0; color: #6b7280; font-size: 14px;">Mã đơn: <strong style="color: #000;">#%s</strong></p>
                    </td>
                </tr>
                <tr>
                    <td style="border-top: 1px solid #e5e7eb; padding-top: 20px;">
                        <table width="100%%" cellpadding="0" cellspacing="0">
                            %s
                        </table>
                    </td>
                </tr>
                <tr>
                    <td style="border-top: 1px solid #e5e7eb; padding-top: 20px; padding-bottom: 20px;">
                        <table width="100%%" cellpadding="0" cellspacing="0">
                            <tr>
                                <td style="color: #6b7280; font-size: 14px; padding-bottom: 10px;">Phí ship:</td>
                                <td align="right" style="font-size: 14px; padding-bottom: 10px;">%s</td>
                            </tr>
                            <tr>
                                <td style="color: #6b7280; font-size: 14px;">Thanh toán:</td>
                                <td align="right" style="font-size: 14px;">%s</td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <tr>
                    <td style="padding-bottom: 30px;">
                        <table width="100%%" cellpadding="0" cellspacing="0">
                            <tr>
                                <td style="font-size: 16px; font-weight: bold;">TỔNG CỘNG:</td>
                                <td align="right" style="font-size: 18px; font-weight: bold;">%s</td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <tr>
                    <td style="padding-bottom: 30px;">
                        <div style="background-color: #f9fafb; padding: 24px; border-radius: 8px;">
                            <p style="font-size: 12px; font-weight: bold; color: #9ca3af; margin: 0 0 12px 0; letter-spacing: 1px;">GIAO ĐẾN:</p>
                            <p style="margin: 0 0 6px 0; font-weight: bold; font-size: 15px;">%s</p>
                            <p style="margin: 0 0 6px 0; font-size: 14px;">%s</p>
                            <p style="margin: 0 0 8px 0; font-size: 14px; color: #374151;">%s</p>
                            <p style="margin: 0; color: #6b7280; font-size: 14px;">Ghi chú: %s</p>
                        </div>
                    </td>
                </tr>
                <tr>
                    <td style="border-top: 1px solid #e5e7eb; padding-top: 24px; text-align: center;">
                        <p style="margin: 0 0 8px 0; font-size: 14px; font-weight: 500;">Cảm ơn bạn đã tin tưởng <strong style="font-weight: 900;">MAMA<span style="color: #9ca3af;">IS</span>01</strong>.</p>
                        <p style="margin: 0 0 24px 0; font-size: 14px; color: #6b7280;">Đơn hàng sẽ được xử lý trong 1-2 ngày làm việc.</p>
                        <p style="margin: 0; font-size: 12px; color: #9ca3af; letter-spacing: 0.5px;">&copy; 2026 MAMAIS01. ALL RIGHTS RESERVED.</p>
                    </td>
                </tr>
            </table>
        """, 
        getShortId(order.getId()), 
        itemsHtml.toString(), 
        shippingText, 
        paymentText, 
        formatCurrency(order.getTotalPrice()), 
        fullName, phone, address, note);
    }
}
