package com.mamais01.backend.coupon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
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

/**
 * Mã giảm giá (bảng {@code coupons}, PostgreSQL). Id là chuỗi ObjectId 24 ký tự (giữ id cũ từ MongoDB).
 * Tiền dùng {@link BigDecimal} (numeric(12,2)) để không sai số như double.
 * Không trả thẳng entity ra API: chuyển sang dữ liệu API để giữ nguyên JSON cũ.
 */
@Getter
@Setter
@Entity
@Table(name = "coupons")
public class CouponEntity {

    public static final String TYPE_PERCENT = "percent";
    public static final String TYPE_FIXED = "fixed";

    @Id
    @Column(length = 24)
    private String id;

    /** Mã luôn lưu chữ in hoa; không trùng (không phân biệt hoa thường, chỉ mục ux_coupons_code_upper). */
    @Column(nullable = false, length = 50)
    private String code;

    @Column(nullable = false)
    private String description = "";

    @Column(name = "discount_type", nullable = false, length = 10)
    private String discountType;

    @Column(name = "discount_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal discountValue;

    @Column(name = "min_order_value", nullable = false, precision = 12, scale = 2)
    private BigDecimal minOrderValue = BigDecimal.ZERO;

    /** Trần số tiền giảm cho mã phần trăm; null = không giới hạn. */
    @Column(name = "max_discount", precision = 12, scale = 2)
    private BigDecimal maxDiscount;

    /** Tổng số lượt dùng tối đa; null = không giới hạn. */
    @Column(name = "max_uses")
    private Integer maxUses;

    /** Số lượt đang được dùng (đã trừ lượt được hoàn). Chỉ đổi bằng câu lệnh cập nhật nguyên tử ở repository. */
    @Column(name = "used_count", nullable = false)
    private int usedCount;

    /** Số lượt tối đa mỗi khách (C1); null = không giới hạn. */
    @Column(name = "per_user_limit")
    private Integer perUserLimit;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Khóa lạc quan (A5): 2 admin cùng sửa một mã thì người sau nhận 409 thay vì ghi đè âm thầm. */
    @Version
    private long version;

    /** Chỉ dùng khi chuyển dữ liệu: giữ nguyên updatedAt lấy từ nguồn. */
    @Transient
    private boolean preserveTimestamps;

    public boolean isPercent() {
        return TYPE_PERCENT.equals(discountType);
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

    /** Tới mili giây như dữ liệu cũ (MongoDB). */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
