package com.mamais01.backend.coupon.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Một mã giảm giá ở dạng trung lập (dùng khi chuyển dữ liệu MongoDB → PostgreSQL và để đối chiếu hai bên).
 *
 * @param usedByUserIds  tài khoản đã dùng mã (theo thứ tự), mỗi phần tử là 1 lượt
 * @param anonymousUses  số lượt không rõ ai dùng (usedCount cũ lớn hơn số phần tử usedBy, ví dụ khách vãng lai)
 */
public record CouponImportRecord(
        String id,
        String code,
        String description,
        String discountType,
        BigDecimal discountValue,
        BigDecimal minOrderValue,
        BigDecimal maxDiscount,
        Integer maxUses,
        int usedCount,
        Integer perUserLimit,
        Instant expiresAt,
        boolean active,
        List<String> usedByUserIds,
        int anonymousUses,
        Instant createdAt,
        Instant updatedAt) {
}
