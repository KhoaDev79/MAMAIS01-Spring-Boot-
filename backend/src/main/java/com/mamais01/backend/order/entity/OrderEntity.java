package com.mamais01.backend.order.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Đơn hàng (bảng {@code orders}, PostgreSQL).
 *
 * <ul>
 *   <li>{@code id}: chuỗi ObjectId 24 ký tự (giữ id đơn cũ từ MongoDB → link đơn / mã tra cứu 8 ký tự cuối không đổi).</li>
 *   <li>{@code orderNumber}: mã đơn dễ đọc cho khách / CSKH (ví dụ DH2611140001), đơn cũ có thể trống.</li>
 *   <li>Địa chỉ giao hàng lưu dạng ẢNH CHỤP tại lúc đặt (ship_*): khách đổi hồ sơ sau này không làm đổi đơn cũ.</li>
 *   <li>Tiền: BigDecimal (numeric(12,2)), không dùng double.</li>
 * </ul>
 */
@Getter
@Setter
@Entity
@Table(name = "orders")
public class OrderEntity {

    @Id
    @Column(length = 24)
    private String id;

    @Column(name = "order_number", length = 30, unique = true)
    private String orderNumber;

    /** Tài khoản đặt đơn; null = khách vãng lai. Không dùng quan hệ JPA: module order chỉ cần id (module user quản lý tài khoản). */
    @Column(name = "user_id", length = 24)
    private String userId;

    @Column(name = "is_guest", nullable = false)
    private boolean guest;

    @Column(name = "ship_full_name", length = 100)
    private String shipFullName;

    @Column(name = "ship_email")
    private String shipEmail;

    @Column(name = "ship_phone", length = 20)
    private String shipPhone;

    @Column(name = "ship_street")
    private String shipStreet;

    @Column(name = "ship_ward", length = 100)
    private String shipWard;

    @Column(name = "ship_district", length = 100)
    private String shipDistrict;

    @Column(name = "ship_province", length = 100)
    private String shipProvince;

    @Column(name = "ship_note")
    private String shipNote;

    @Convert(converter = OrderCodeConverters.PaymentMethodConverter.class)
    @Column(name = "payment_method", nullable = false, length = 20)
    private PaymentMethod paymentMethod = PaymentMethod.COD;

    @Convert(converter = OrderCodeConverters.PaymentStatusConverter.class)
    @Column(name = "payment_status", nullable = false, length = 20)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Convert(converter = OrderCodeConverters.OrderStatusConverter.class)
    @Column(name = "order_status", nullable = false, length = 20)
    private OrderStatus orderStatus = OrderStatus.PENDING;

    @Column(name = "coupon_code", nullable = false, length = 50)
    private String couponCode = "";

    @Column(name = "discount_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    /** Hạng thành viên được áp ưu đãi cho đơn này (9.2); null = không áp ưu đãi thành viên. */
    @Column(name = "member_tier", length = 20)
    private String memberTier;

    /** Tiền giảm do ưu đãi thành viên (9.2) — đã tính trong discountAmount (tổng tiền giảm). */
    @Column(name = "member_discount", nullable = false, precision = 12, scale = 2)
    private BigDecimal memberDiscount = BigDecimal.ZERO;

    @Column(name = "items_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal itemsPrice = BigDecimal.ZERO;

    @Column(name = "shipping_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal shippingPrice = BigDecimal.ZERO;

    @Column(name = "total_price", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalPrice = BigDecimal.ZERO;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancelled_reason")
    private String cancelledReason;

    @Column(name = "delivered_at")
    private Instant deliveredAt;

    /** Hãng vận chuyển (vd "spx"); null = chưa tạo vận đơn. */
    @Column(name = "carrier", length = 20)
    private String carrier;

    /** Mã vận đơn in trên tem (duy nhất). */
    @Column(name = "tracking_number", length = 40)
    private String trackingNumber;

    /** Lúc tạo vận đơn / giao cho hãng vận chuyển. */
    @Column(name = "shipped_at")
    private Instant shippedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Khóa lạc quan: 2 admin cùng đổi trạng thái 1 đơn thì người sau nhận 409 thay vì ghi đè. */
    @Version
    private long version;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @org.hibernate.annotations.BatchSize(size = 100) // trang danh sách đơn: tải món của cả trang trong 1 truy vấn (tránh N+1)
    @OrderBy("lineNo ASC")
    private List<OrderItemEntity> items = new ArrayList<>();

    /** Chỉ dùng khi chuyển dữ liệu: giữ nguyên updatedAt lấy từ nguồn. */
    @Transient
    private boolean preserveTimestamps;

    /** Thêm 1 món, đánh số dòng 1, 2, 3... theo thứ tự khách đặt. */
    public void addItem(OrderItemEntity item) {
        item.setOrder(this);
        item.setLineNo(items.size() + 1);
        items.add(item);
    }

    public boolean isGuestOrder() {
        return userId == null;
    }

    @PrePersist
    void onCreate() {
        Instant now = now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        if (!preserveTimestamps) updatedAt = now();
    }

    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
