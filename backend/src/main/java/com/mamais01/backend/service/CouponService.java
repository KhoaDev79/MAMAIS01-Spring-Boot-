package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Coupon;
import com.mamais01.backend.repository.CouponRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class CouponService {

    private final CouponRepository couponRepository;

    public CouponService(CouponRepository couponRepository) {
        this.couponRepository = couponRepository;
    }

    public List<Coupon> getAllCoupons() {
        return couponRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    public Coupon createCoupon(Coupon coupon) {
        if (coupon.getCode() == null) throw ApiException.badRequest("Coupon code is required");
        if (coupon.getDiscountType() == null) throw ApiException.badRequest("Discount type is required");
        if (coupon.getDiscountValue() == null) throw ApiException.badRequest("Discount value is required");

        coupon.setCode(coupon.getCode().toUpperCase().trim());
        return couponRepository.save(coupon);
    }

    public Coupon updateCoupon(String id, Coupon updateData) {
        Coupon existing = couponRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Coupon not found"));

        if (updateData.getCode() != null) existing.setCode(updateData.getCode().toUpperCase().trim());
        if (updateData.getDescription() != null) existing.setDescription(updateData.getDescription());
        if (updateData.getDiscountType() != null) existing.setDiscountType(updateData.getDiscountType());
        if (updateData.getDiscountValue() != null) existing.setDiscountValue(updateData.getDiscountValue());
        if (updateData.getMinOrderValue() != null) existing.setMinOrderValue(updateData.getMinOrderValue());
        
        existing.setMaxDiscount(updateData.getMaxDiscount());
        existing.setMaxUses(updateData.getMaxUses());
        existing.setExpiresAt(updateData.getExpiresAt());

        return couponRepository.save(existing);
    }

    public void deleteCoupon(String id) {
        Coupon existing = couponRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Coupon not found"));
        couponRepository.delete(existing);
    }

    public Coupon toggleCoupon(String id) {
        Coupon existing = couponRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Coupon not found"));
        existing.setActive(!existing.isActive());
        return couponRepository.save(existing);
    }

    public Coupon validateCoupon(String code, double orderTotal) {
        if (code == null || code.trim().isEmpty()) {
            throw ApiException.badRequest("Coupon code is required");
        }

        Coupon coupon = couponRepository.findByCodeIgnoreCaseAndIsActiveTrue(code.trim())
                .orElseThrow(() -> ApiException.notFound("Invalid or expired coupon code"));

        if (coupon.getExpiresAt() != null && coupon.getExpiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("Coupon has expired");
        }
        
        if (coupon.getMaxUses() != null && coupon.getUsedCount() >= coupon.getMaxUses()) {
            throw ApiException.badRequest("Coupon usage limit reached");
        }

        if (orderTotal < coupon.getMinOrderValue()) {
            throw ApiException.badRequest("Minimum order value is " + coupon.getMinOrderValue());
        }

        return coupon;
    }

    /** Số tiền được giảm (đã làm tròn) khi áp dụng coupon cho đơn có tổng tiền orderTotal. */
    public long calculateDiscount(Coupon coupon, double orderTotal) {
        double discountAmount;
        if ("percent".equals(coupon.getDiscountType())) {
            discountAmount = (orderTotal * coupon.getDiscountValue()) / 100.0;
            if (coupon.getMaxDiscount() != null) {
                discountAmount = Math.min(discountAmount, coupon.getMaxDiscount());
            }
        } else {
            discountAmount = coupon.getDiscountValue();
        }
        return Math.round(discountAmount);
    }
}
