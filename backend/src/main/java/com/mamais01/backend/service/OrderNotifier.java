package com.mamais01.backend.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.user.service.UserAccountService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Email đơn hàng qua outbox (task 5.7, B1).
 *
 * <p>Phía nghiệp vụ chỉ GHI sự kiện ({@link #orderPlaced}, {@link #statusChanged}) trong cùng giao dịch với đơn; job nền
 * ({@code OutboxPublisher}) gửi email SAU KHI giao dịch đã commit. Nhờ vậy:</p>
 * <ul>
 *   <li>Đơn bị hoàn lại (hết hàng ở bước cuối, trùng khóa chống tạo trùng...) → không có email cho đơn không tồn tại.</li>
 *   <li>Máy chủ mail lỗi / mạng chập chờn → tự thử lại (chờ tăng dần, tối đa 10 lần), không mất email; trước đây chỉ ghi log.</li>
 *   <li>Đặt hàng không phải chờ gửi mail.</li>
 * </ul>
 * Email dựng từ dữ liệu MỚI NHẤT của đơn lúc gửi. Có thể gửi trùng trong trường hợp hiếm (gửi xong nhưng máy chủ tắt trước
 * khi kịp đánh dấu xong) — chấp nhận "ít nhất 1 lần" thay vì có thể mất email.
 */
@Service
public class OrderNotifier {

    static final String AGGREGATE = "order";
    static final String CONFIRMATION = "OrderConfirmationEmail";
    static final String STATUS_UPDATE = "OrderStatusEmail";

    private static final Logger log = LoggerFactory.getLogger(OrderNotifier.class);
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final OutboxService outbox;
    private final OrderStore orders;
    private final UserAccountService accounts;
    private final EmailService email;

    /** Địa chỉ website (SITE_URL) để email có nút "Tra cứu đơn hàng"; trống → email không có nút. */
    private String siteUrl = "";

    public OrderNotifier(OutboxService outbox, OrderStore orders, UserAccountService accounts, EmailService email) {
        this.outbox = outbox;
        this.orders = orders;
        this.accounts = accounts;
        this.email = email;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void siteUrl(@org.springframework.beans.factory.annotation.Value("${app.site-url:}") String siteUrl) {
        this.siteUrl = siteUrl == null ? "" : siteUrl.trim().replaceAll("/+$", "");
    }

    // ------------------------------------------------------------------ ghi sự kiện (trong giao dịch nghiệp vụ)

    public void orderPlaced(String orderId) {
        outbox.enqueue(AGGREGATE, orderId, CONFIRMATION, Map.of());
    }

    /**
     * Đơn vừa được xác nhận / chuyển sang đang giao. Nhiều lần đổi liên tiếp khi email trước chưa gửi → gộp thành 1 email
     * theo trạng thái MỚI NHẤT (khách không nhận chuỗi email đã lỗi thời).
     */
    public void statusChanged(String orderId) {
        outbox.enqueue(AGGREGATE, orderId, STATUS_UPDATE, Map.of());
    }

    // ------------------------------------------------------------------ gửi (job nền, sau commit)

    /** Gửi email xác nhận đơn. Lỗi gửi → ném ra để outbox thử lại. */
    void sendConfirmation(String orderId) throws Exception {
        Optional<Order> found = orders.findById(orderId);
        if (found.isEmpty()) {
            log.info("Đơn {} không còn tồn tại, bỏ qua email xác nhận", orderId);
            return;
        }
        Order order = found.get();
        Optional<String> to = recipient(order);
        if (to.isEmpty()) {
            log.info("Đơn #{}: không có email người nhận, bỏ qua email xác nhận", shortId(orderId));
            return;
        }
        email.send(to.get(), "[MAMAÉ Atelier] Xác nhận đơn hàng " + displayCode(order), confirmationHtml(order, siteUrl));
    }

    /** Trạng thái có email báo khách (đơn chờ xác nhận thì không). */
    static final java.util.Set<String> NOTIFIED_STATUSES = java.util.Set.of("confirmed", "shipping", "completed", "cancelled");

    /**
     * Gửi email cập nhật trạng thái theo trạng thái HIỆN TẠI của đơn (nhiều lần đổi liên tiếp khi email trước chưa gửi →
     * khách chỉ nhận 1 email theo trạng thái mới nhất).
     */
    void sendStatusUpdate(String orderId) throws Exception {
        Optional<Order> found = orders.findById(orderId);
        if (found.isEmpty()) return;
        Order order = found.get();
        String status = order.getOrderStatus();
        if (!NOTIFIED_STATUSES.contains(status)) {
            log.info("Đơn #{} đang \"{}\", không có email cập nhật", shortId(orderId), status);
            return;
        }
        Optional<String> to = recipient(order);
        if (to.isEmpty()) {
            log.info("Đơn #{}: không có email người nhận, bỏ qua email cập nhật trạng thái", shortId(orderId));
            return;
        }
        String subject = "[MAMAÉ Atelier] " + STATUS_SUBJECT.get(status) + " " + displayCode(order);
        email.send(to.get(), subject, statusHtml(order, siteUrl, subject));
    }

    private Optional<String> recipient(Order order) {
        String accountEmail = order.getUser() == null ? null : accounts.findEmailById(order.getUser()).orElse(null);
        return resolveRecipient(order, accountEmail);
    }

    /**
     * Người nhận email của đơn: ưu tiên email khách nhập khi đặt đơn (thông tin giao hàng),
     * không có thì dùng email tài khoản. Khách vãng lai không nhập email → không gửi.
     */
    static Optional<String> resolveRecipient(Order order, String accountEmail) {
        String shippingEmail = order.getShippingInfo() != null ? order.getShippingInfo().getEmail() : null;
        return Stream.of(shippingEmail, accountEmail)
                .filter(e -> e != null && EMAIL.matcher(e.trim()).matches())
                .map(String::trim)
                .findFirst();
    }

    /**
     * Mã đơn hiển thị cho khách và admin — thống nhất với website: mã {@code DH…}; đơn cũ chưa có thì {@code #} + 8 ký tự
     * cuối của id.
     */
    public static String displayCode(Order order) {
        if (order.getOrderNumber() != null && !order.getOrderNumber().isBlank()) return order.getOrderNumber();
        return "#" + shortId(order.getId());
    }

    /** Tiền hiển thị kiểu Việt Nam: 390.000đ. */
    static String formatCurrency(Double amount) {
        if (amount == null) return "0đ";
        java.text.NumberFormat format = java.text.NumberFormat.getInstance(Locale.forLanguageTag("vi-VN"));
        return format.format(amount) + "đ";
    }

    /** 8 ký tự cuối của id, viết hoa (mã cũ, vẫn tra cứu được). */
    static String shortId(String id) {
        if (id == null || id.length() < 8) return id;
        return id.substring(id.length() - 8).toUpperCase();
    }

    // ------------------------------------------------------------------ dựng email (templates/email/*.html)

    private static final Map<String, String> STATUS_SUBJECT = Map.of(
            "confirmed", "Đơn hàng đã được xác nhận", "shipping", "Đơn hàng đang được giao",
            "completed", "Giao hàng thành công", "cancelled", "Đơn hàng đã bị hủy");
    private static final Map<String, String> STATUS_MESSAGE = Map.of(
            "confirmed", "shop đã xác nhận đơn hàng của bạn và đang chuẩn bị hàng. Bạn sẽ nhận email khi đơn được giao đi.",
            "shipping", "đơn hàng của bạn đã được giao cho đơn vị vận chuyển và đang trên đường đến bạn. Vui lòng để ý điện thoại để nhận hàng.",
            "completed", "đơn hàng đã được giao thành công. Cảm ơn bạn đã mua sắm tại MAMAÉ Atelier! Nếu cần đổi / trả hàng, xem chính sách tại trang Trợ giúp hoặc liên hệ shop.",
            "cancelled", "đơn hàng của bạn đã bị hủy.");
    private static final java.util.List<String[]> STEPS = java.util.List.of(
            new String[]{"pending", "Đặt hàng"}, new String[]{"confirmed", "Xác nhận"},
            new String[]{"shipping", "Đang giao"}, new String[]{"completed", "Hoàn tất"});
    private static final java.time.format.DateTimeFormatter DATE =
            java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(EmailTemplates.zone());

    static String confirmationHtml(Order order) {
        return confirmationHtml(order, "");
    }

    /** Email xác nhận đặt hàng (templates/email/order-confirmation.html). */
    static String confirmationHtml(Order order, String siteUrl) {
        String code = displayCode(order);
        Map<String, Object> vars = new java.util.HashMap<>();
        vars.put("order", orderView(order));
        vars.put("trackUrl", trackUrl(siteUrl, code));
        vars.put("bankTransfer", "bank_transfer".equals(order.getPaymentMethod()) && !"paid".equals(order.getPaymentStatus()));
        return EmailTemplates.render("order-confirmation", "[MAMAÉ Atelier] Xác nhận đơn hàng " + code,
                "Cảm ơn bạn! MAMAÉ Atelier đã nhận đơn " + code + " — tổng " + formatCurrency(order.getTotalPrice()) + ".",
                siteUrl, vars);
    }

    /** Email cập nhật trạng thái (templates/email/order-status.html). */
    static String statusHtml(Order order, String siteUrl, String subject) {
        String status = order.getOrderStatus();
        String code = displayCode(order);
        boolean cancelled = "cancelled".equals(status);
        int current = java.util.stream.IntStream.range(0, STEPS.size())
                .filter(i -> STEPS.get(i)[0].equals(status)).findFirst().orElse(0);
        java.util.List<Map<String, Object>> steps = new java.util.ArrayList<>();
        for (int i = 0; i < STEPS.size(); i++) steps.add(Map.of("label", STEPS.get(i)[1], "done", i <= current));

        Map<String, Object> vars = new java.util.HashMap<>();
        vars.put("order", orderView(order));
        vars.put("trackUrl", trackUrl(siteUrl, code));
        vars.put("heading", STATUS_SUBJECT.get(status));
        vars.put("message", STATUS_MESSAGE.get(status));
        vars.put("steps", steps);
        vars.put("cancelled", cancelled);
        vars.put("cancelReason", cancelled ? blankToNull(order.getCancelledReason()) : null);
        // Link tra cứu của SPX (admin gắn vào đơn): nút "Theo dõi vận chuyển" mở thẳng trang tra cứu của SPX
        vars.put("carrierUrl", cancelled ? null : blankToNull(order.getTrackingUrl()));
        vars.put("carrierNumber", cancelled ? null : blankToNull(order.getTrackingNumber()));
        vars.put("refundNote", "refunded".equals(order.getPaymentStatus())
                ? "Shop đã hoàn tiền cho đơn này theo phương thức bạn đã thanh toán."
                : "Nếu bạn đã thanh toán, shop sẽ liên hệ để hoàn tiền. Mọi thắc mắc vui lòng liên hệ shop.");
        return EmailTemplates.render("order-status", subject, STATUS_SUBJECT.get(status) + " — đơn " + code + ".", siteUrl, vars);
    }

    /** Dữ liệu đơn cho template: tiền đã định dạng; chữ khách nhập được Thymeleaf escape khi hiển thị. */
    static Map<String, Object> orderView(Order order) {
        Map<String, Object> v = new java.util.HashMap<>();
        v.put("code", displayCode(order));
        v.put("date", order.getCreatedAt() == null ? null : DATE.format(order.getCreatedAt()));
        v.put("payment", "cod".equals(order.getPaymentMethod()) ? "Khi nhận hàng (COD)"
                : "momo".equals(order.getPaymentMethod()) ? "MoMo" : "Chuyển khoản");
        java.util.List<Map<String, Object>> items = new java.util.ArrayList<>();
        boolean hasImages = false;
        if (order.getItems() != null) {
            for (OrderItem it : order.getItems()) {
                Map<String, Object> m = new java.util.HashMap<>();
                m.put("name", it.getName());
                m.put("size", it.getSize() == null || "ONE SIZE".equalsIgnoreCase(it.getSize()) ? null : it.getSize());
                m.put("qty", it.getQty() == null ? 0 : it.getQty());
                m.put("lineTotal", formatCurrency((it.getPrice() == null ? 0 : it.getPrice()) * (it.getQty() == null ? 0 : it.getQty())));
                String img = it.getImage() != null && it.getImage().startsWith("https://") ? it.getImage() : null;
                m.put("image", img);
                hasImages |= img != null;
                items.add(m);
            }
        }
        v.put("items", items);
        v.put("hasImages", hasImages);
        double items$ = order.getItemsPrice() == null ? 0 : order.getItemsPrice();
        double discount = order.getDiscountAmount() == null ? 0 : order.getDiscountAmount();
        v.put("itemsPrice", formatCurrency(items$));
        v.put("discount", discount > 0 ? formatCurrency(discount) : null);
        v.put("discountLabel", order.getCouponCode() != null && !order.getCouponCode().isBlank()
                ? "Mã giảm giá (" + order.getCouponCode() + ")" : order.getMemberTier() != null ? "Ưu đãi thành viên" : "Giảm giá");
        v.put("shipping", order.getShippingPrice() == null || order.getShippingPrice() == 0 ? "Shop liên hệ báo phí"
                : formatCurrency(order.getShippingPrice()));
        v.put("total", formatCurrency(order.getTotalPrice()));
        ShippingInfo ship = order.getShippingInfo();
        v.put("shipName", ship == null || ship.getFullName() == null || ship.getFullName().isBlank() ? "bạn" : ship.getFullName());
        v.put("shipPhone", ship == null ? null : blankToNull(ship.getPhone()));
        v.put("shipAddress", ship == null ? "" : java.util.stream.Stream.of(ship.getStreet(), ship.getWard(), ship.getDistrict(), ship.getProvince())
                .filter(x -> x != null && !x.isBlank()).collect(java.util.stream.Collectors.joining(", ")));
        v.put("note", ship == null ? null : blankToNull(ship.getNote()));
        return v;
    }

    /** {siteUrl}/track-order?code=DH… — không cấu hình SITE_URL → null (email không có nút tra cứu). */
    static String trackUrl(String siteUrl, String code) {
        if (siteUrl == null || siteUrl.isBlank() || code == null) return null;
        return siteUrl.trim().replaceAll("/+$", "") + "/track-order?code="
                + java.net.URLEncoder.encode(code, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }
}
