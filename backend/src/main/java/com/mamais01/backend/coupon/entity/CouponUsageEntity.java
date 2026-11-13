package com.mamais01.backend.coupon.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Một lượt dùng mã (bảng {@code coupon_usages}): ai dùng (tài khoản hoặc SĐT khách vãng lai), cho đơn nào, lúc nào,
 * và đã được hoàn chưa ({@code releasedAt}, E3). Lượt chưa hoàn mới được tính vào giới hạn.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "coupon_usages")
public class CouponUsageEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "coupon_id", nullable = false, length = 24)
    private String couponId;

    @Column(name = "user_id", length = 24)
    private String userId;

    /** Khách vãng lai: SĐT đã chuẩn hóa dạng 0xxxxxxxxx (C1). */
    @Column(name = "guest_phone", length = 20)
    private String guestPhone;

    /** Id đơn hàng (hiện ở MongoDB; giai đoạn 5 chuyển sang PostgreSQL). */
    @Column(name = "order_id", length = 24)
    private String orderId;

    @Column(name = "used_at", nullable = false, updatable = false)
    private Instant usedAt;

    @Column(name = "released_at")
    private Instant releasedAt;

    public CouponUsageEntity(String couponId, String userId, String guestPhone, String orderId) {
        this.couponId = couponId;
        this.userId = userId;
        this.guestPhone = guestPhone;
        this.orderId = orderId;
    }

    public boolean isActive() {
        return releasedAt == null;
    }

    @PrePersist
    void onCreate() {
        if (usedAt == null) usedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
