package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Đơn hàng dạng JSON của API (giữ nguyên cấu trúc từ thời MongoDB để frontend không đổi).
 * Từ task 5.3 dữ liệu lưu ở PostgreSQL (OrderEntity, chuyển đổi trong OrderStore); collection MongoDB "orders" đã lưu
 * trữ thành orders_archived_20261115 ở task 8.5 — model này KHÔNG còn gắn với MongoDB.
 */
@Data
public class Order {

    @JsonProperty("_id")
    private String id;

    /** Mã đơn dễ đọc cho khách / CSKH, vd DH2611140001 (9.3); đơn rất cũ có thể null → hiển thị #8 ký tự cuối của id. */
    private String orderNumber;

    /** Id tài khoản đặt đơn; null = khách vãng lai. Thông tin tài khoản (tên, email) trả kèm ở userObj khi cần. */
    private String user;

    private boolean isGuest = false;

    private List<OrderItem> items = new ArrayList<>();

    private ShippingInfo shippingInfo;

    private String paymentMethod = "cod"; // cod, bank_transfer, momo

    private String paymentStatus = "pending"; // pending, paid, failed, refunded

    private String orderStatus = "pending"; // pending, confirmed, shipping, completed, cancelled

    private String couponCode = "";

    private Double discountAmount = 0.0;

    /** Hạng thành viên được áp ưu đãi cho đơn này (9.2), vd "SILVER"; null = không áp. */
    private String memberTier;

    /** Tiền giảm do ưu đãi thành viên (9.2), đã nằm trong discountAmount. Không cộng dồn với mã giảm giá. */
    private Double memberDiscount = 0.0;

    private Double itemsPrice;

    private Double shippingPrice = 0.0;

    private Double totalPrice;

    private Instant cancelledAt;

    private String cancelledReason;

    private Instant deliveredAt;

    /** Link tra cứu vận chuyển của SPX (admin nhập); null = chưa có. */
    private String trackingUrl;

    /** Mã vận đơn SPX (tùy chọn). */
    private String trackingNumber;

    private Instant createdAt;

    private Instant updatedAt;
    
    // Virtual field for populated user (optional, can be populated in service layer)
    private UserDto userObj;

    @Data
    public static class UserDto {
        @JsonProperty("_id")
        private String id;
        private String name;
        private String email;

        /** Tên + email của chủ đơn (hiện ở trang admin); {@code null} khi không có tài khoản (khách vãng lai / đã xóa). */
        public static UserDto of(User u) {
            if (u == null) return null;
            UserDto dto = new UserDto();
            dto.setId(u.getId());
            dto.setName(u.getName());
            dto.setEmail(u.getEmail());
            return dto;
        }
    }
}
