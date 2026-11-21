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
        email.send(to.get(), "[MAMAIS01] Xác nhận đơn hàng " + displayCode(order), confirmationHtml(order, siteUrl));
    }

    /** Gửi email cập nhật trạng thái theo trạng thái HIỆN TẠI; đơn đã sang trạng thái khác (hủy / hoàn tất) → không gửi. */
    void sendStatusUpdate(String orderId) throws Exception {
        Optional<Order> found = orders.findById(orderId);
        if (found.isEmpty()) return;
        Order order = found.get();
        String status = order.getOrderStatus();
        if (!"confirmed".equals(status) && !"shipping".equals(status)) {
            log.info("Đơn #{} đã chuyển sang \"{}\", bỏ qua email cập nhật cũ", shortId(orderId), status);
            return;
        }
        Optional<String> to = recipient(order);
        if (to.isEmpty()) {
            log.info("Đơn #{}: không có email người nhận, bỏ qua email cập nhật trạng thái", shortId(orderId));
            return;
        }
        String code = displayCode(order);
        String statusText = "confirmed".equals(status) ? "Đã xác nhận" : "Đang giao hàng";
        String html = "<h2>Cập nhật đơn hàng MAMAIS01</h2>"
                + "<p>Đơn hàng <strong>" + code + "</strong> của bạn đã được chuyển sang trạng thái: <strong>" + statusText + "</strong></p>"
                + trackButton(siteUrl, code);
        email.send(to.get(), "[MAMAIS01] Cập nhật đơn hàng " + code, html);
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

    /** 8 ký tự cuối của id, viết hoa (mã cũ, vẫn tra cứu được). */
    static String shortId(String id) {
        if (id == null || id.length() < 8) return id;
        return id.substring(id.length() - 8).toUpperCase();
    }

    /**
     * Nút "Tra cứu đơn hàng" → {siteUrl}/track-order?code=DH… (khách vãng lai không có trang tài khoản: tra bằng mã đơn
     * + SĐT đặt hàng). Không cấu hình SITE_URL → không có nút.
     */
    static String trackButton(String siteUrl, String code) {
        if (siteUrl == null || siteUrl.isBlank() || code == null) return "";
        String href = esc(siteUrl + "/track-order?code=" + java.net.URLEncoder.encode(code, java.nio.charset.StandardCharsets.UTF_8));
        return "<p style=\"margin: 20px 0;\"><a href=\"" + href + "\" style=\"display: inline-block; background: #111; color: #fff; "
                + "text-decoration: none; padding: 12px 24px; font-size: 13px; font-weight: bold; letter-spacing: 1px;\">TRA CỨU ĐƠN HÀNG</a></p>"
                + "<p style=\"margin: 0 0 20px; font-size: 12px; color: #6b7280;\">Nhập mã đơn <strong>" + esc(code)
                + "</strong> và số điện thoại đặt hàng để xem trạng thái đơn bất cứ lúc nào.</p>";
    }

    static String confirmationHtml(Order order) {
        return confirmationHtml(order, "");
    }

    static String confirmationHtml(Order order, String siteUrl) {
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
                """, esc(item.getName()), esc(item.getSize()), item.getQty(), OrderService.formatCurrency(item.getPrice())));
            }
        }
        
        ShippingInfo ship = order.getShippingInfo();
        // Mọi chữ khách nhập đều được escape: không để khách chèn HTML / link lạ vào email gửi từ tên miền của shop
        String fullName = esc(ship != null && ship.getFullName() != null ? ship.getFullName() : "");
        String phone = esc(ship != null && ship.getPhone() != null ? ship.getPhone() : "");
        String address = ship == null ? "" : esc(java.util.stream.Stream.of(ship.getStreet(), ship.getWard(), ship.getDistrict(), ship.getProvince())
                .filter(x -> x != null && !x.isBlank()).collect(java.util.stream.Collectors.joining(", ")));
        String note = esc(ship != null && ship.getNote() != null && !ship.getNote().isEmpty() ? ship.getNote() : "Không có");
        
        String shippingText = order.getShippingPrice() == null || order.getShippingPrice() == 0 ? "Liên hệ" : OrderService.formatCurrency(order.getShippingPrice());
        String paymentText = "cod".equals(order.getPaymentMethod()) ? "Thanh toán khi nhận hàng" : 
                             ("momo".equals(order.getPaymentMethod()) ? "Thanh toán qua MoMo" : "Chuyển khoản ngân hàng");

        String html = String.format("""
            <table width="100%%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; font-family: 'Inter', Arial, sans-serif; color: #000; line-height: 1.5;">
                <tr>
                    <td align="center" style="padding-bottom: 20px;">
                        <h1 style="margin: 0; font-size: 28px; font-weight: 900; letter-spacing: -1px;">MAMA<span style="color: #9ca3af;">IS</span>01</h1>
                    </td>
                </tr>
                <tr>
                    <td style="border-top: 1px solid #e5e7eb; padding-top: 20px; padding-bottom: 20px;">
                        <h2 style="font-size: 16px; margin: 0 0 5px 0; text-transform: uppercase;">ĐƠN HÀNG ĐÃ ĐƯỢC XÁC NHẬN</h2>
                        <p style="margin: 0; color: #6b7280; font-size: 14px;">Mã đơn: <strong style="color: #000;">%s</strong></p>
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
        displayCode(order), 
        itemsHtml.toString(), 
        shippingText, 
        paymentText, 
        OrderService.formatCurrency(order.getTotalPrice()), 
        fullName, phone, address, note);
        // Nút tra cứu đơn đặt ngay trên lời cảm ơn cuối email
        String track = trackButton(siteUrl, displayCode(order));
        if (track.isEmpty()) return html;
        int thanks = html.indexOf("Cảm ơn bạn đã tin tưởng");
        int row = thanks < 0 ? -1 : html.lastIndexOf("<tr>", thanks);
        String trackRow = "<tr><td style=\"text-align: center; padding-bottom: 8px;\">" + track + "</td></tr>\n";
        return row < 0 ? html : html.substring(0, row) + trackRow + html.substring(row);
    }

    private static String esc(String s) {
        return s == null ? "" : org.springframework.web.util.HtmlUtils.htmlEscape(s, "UTF-8");
    }
}
