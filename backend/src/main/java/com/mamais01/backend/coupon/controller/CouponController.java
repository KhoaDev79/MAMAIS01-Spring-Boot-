package com.mamais01.backend.coupon.controller;

import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Coupon;
import com.mamais01.backend.model.User;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** API mã giảm giá (đường dẫn và JSON giữ nguyên như trước). */
@RestController
public class CouponController {

    private final CouponService couponService;
    private final com.mamais01.backend.common.ratelimit.PublicApiLimits limits;

    public CouponController(CouponService couponService, com.mamais01.backend.common.ratelimit.PublicApiLimits limits) {
        this.couponService = couponService;
        this.limits = limits;
    }

    // POST /api/coupons/validate (Public) — đã đăng nhập thì kiểm tra luôn "mỗi khách 1 lần" (C1)
    @PostMapping("/api/coupons/validate")
    public ResponseEntity<Map<String, Object>> validateCoupon(@RequestBody Map<String, Object> request,
                                                              @AuthenticationPrincipal User currentUser,
                                                              jakarta.servlet.http.HttpServletRequest http) {
        limits.couponValidate(http); // chống dò mã giảm giá
        String code = request.get("code") instanceof String s ? s : null;
        double orderTotal = parseAmount(request.get("orderTotal"));

        Coupon coupon = couponService.validateCoupon(code, orderTotal, currentUser == null ? null : currentUser.getId());
        long discountAmount = couponService.calculateDiscount(coupon, orderTotal);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "coupon", Map.of(
                        "code", coupon.getCode(),
                        "discountType", coupon.getDiscountType(),
                        "discountValue", coupon.getDiscountValue(),
                        "description", coupon.getDescription()
                ),
                "discountAmount", discountAmount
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
    public ResponseEntity<Map<String, Object>> updateCoupon(@PathVariable String id, @RequestBody Coupon coupon) {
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

    /** orderTotal là số (hoặc chuỗi số); sai kiểu / âm → 400 thay vì lỗi 500 như trước. */
    private static double parseAmount(Object value) {
        if (value == null) return 0;
        try {
            double v = value instanceof Number n ? n.doubleValue() : Double.parseDouble(value.toString().trim());
            if (v < 0 || Double.isNaN(v) || Double.isInfinite(v)) throw new NumberFormatException();
            return v;
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("Tổng tiền đơn hàng không hợp lệ");
        }
    }
}
