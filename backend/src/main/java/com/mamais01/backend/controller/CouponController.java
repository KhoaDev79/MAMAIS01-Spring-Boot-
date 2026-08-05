package com.mamais01.backend.controller;

import com.mamais01.backend.model.Coupon;
import com.mamais01.backend.service.CouponService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
public class CouponController {

    private final CouponService couponService;

    public CouponController(CouponService couponService) {
        this.couponService = couponService;
    }

    // POST /api/coupons/validate (Public)
    @PostMapping("/api/coupons/validate")
    public ResponseEntity<Map<String, Object>> validateCoupon(@RequestBody Map<String, Object> request) {
        String code = (String) request.get("code");
        Number orderTotalNum = (Number) request.get("orderTotal");
        double orderTotal = orderTotalNum != null ? orderTotalNum.doubleValue() : 0.0;

        Coupon coupon = couponService.validateCoupon(code, orderTotal);

        double discountAmount = 0.0;
        if ("percent".equals(coupon.getDiscountType())) {
            discountAmount = (orderTotal * coupon.getDiscountValue()) / 100.0;
            if (coupon.getMaxDiscount() != null) {
                discountAmount = Math.min(discountAmount, coupon.getMaxDiscount());
            }
        } else {
            discountAmount = coupon.getDiscountValue();
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "coupon", Map.of(
                        "code", coupon.getCode(),
                        "discountType", coupon.getDiscountType(),
                        "discountValue", coupon.getDiscountValue(),
                        "description", coupon.getDescription()
                ),
                "discountAmount", Math.round(discountAmount)
        ));
    }

    // GET /api/admin/coupons
    @GetMapping("/api/admin/coupons")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> getAdminCoupons() {
        List<Coupon> coupons = couponService.getAllCoupons();
        return ResponseEntity.ok(Map.of("success", true, "coupons", coupons));
    }

    // POST /api/admin/coupons
    @PostMapping("/api/admin/coupons")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createCoupon(@RequestBody Coupon coupon) {
        Coupon created = couponService.createCoupon(coupon);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("success", true, "coupon", created));
    }

    // PUT /api/admin/coupons/{id}
    @PutMapping("/api/admin/coupons/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateCoupon(
            @PathVariable String id,
            @RequestBody Coupon coupon) {
        Coupon updated = couponService.updateCoupon(id, coupon);
        return ResponseEntity.ok(Map.of("success", true, "coupon", updated));
    }

    // DELETE /api/admin/coupons/{id}
    @DeleteMapping("/api/admin/coupons/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteCoupon(@PathVariable String id) {
        couponService.deleteCoupon(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Coupon deleted"));
    }

    // PUT /api/admin/coupons/{id}/toggle
    @PutMapping("/api/admin/coupons/{id}/toggle")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> toggleCoupon(@PathVariable String id) {
        Coupon updated = couponService.toggleCoupon(id);
        return ResponseEntity.ok(Map.of("success", true, "isActive", updated.isActive()));
    }
}
