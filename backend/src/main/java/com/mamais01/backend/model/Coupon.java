package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Mã giảm giá dạng dữ liệu API (giữ nguyên JSON cũ của trang admin / kiểm tra mã).
 * Dữ liệu thật ở PostgreSQL (module coupon, {@code CouponEntity}); MongoDB coupons chỉ còn là nguồn chuyển dữ liệu.
 */
@Data
public class Coupon {

    @JsonProperty("_id")
    private String id;

    private String code;

    private String description = "";

    private String discountType; // percent, fixed

    private Double discountValue;

    private Double minOrderValue = 0.0;

    private Double maxDiscount;

    private Integer maxUses; // null = unlimited

    private Integer usedCount = 0;

    private List<String> usedBy = new ArrayList<>();

    /** C1: số lượt tối đa mỗi khách; null = không giới hạn (gửi 0 khi sửa để bỏ giới hạn). */
    private Integer perUserLimit;

    private Instant expiresAt;

    @JsonProperty("isActive")
    private boolean isActive = true;

    private Instant createdAt;

    private Instant updatedAt;
}
