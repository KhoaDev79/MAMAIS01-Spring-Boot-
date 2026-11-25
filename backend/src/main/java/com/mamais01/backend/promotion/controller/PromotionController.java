package com.mamais01.backend.promotion.controller;

import com.mamais01.backend.promotion.service.PromotionPricing;
import com.mamais01.backend.promotion.service.PromotionService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * API công khai của chương trình khuyến mãi: chương trình đang chạy (Navbar, thanh thông báo), trang chương trình và
 * giá hiện tại cho giỏ hàng. Không lưu đệm ở trình duyệt / CDN để chương trình kết thúc là biến mất ngay.
 */
@RestController
@RequestMapping("/api/promotions")
public class PromotionController {

    private final PromotionService promotions;
    private final PromotionPricing pricing;

    public PromotionController(PromotionService promotions, PromotionPricing pricing) {
        this.promotions = promotions;
        this.pricing = pricing;
    }

    /** Chương trình đang chạy (ưu tiên cao trước) + {@code nextChangeAt}: lúc giao diện cần hỏi lại. Đọc từ RAM. */
    @GetMapping("/active")
    public ResponseEntity<Map<String, Object>> active() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(pricing.activeView());
    }

    @GetMapping("/{slug}")
    public ResponseEntity<Map<String, Object>> detail(@PathVariable String slug) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(promotions.publicDetail(slug));
    }

    /** Giá hiện tại của sản phẩm trong giỏ: {"ids": [...]} (tối đa 100). */
    @PostMapping("/prices")
    public ResponseEntity<Map<String, Object>> prices(@RequestBody(required = false) PriceQuery q) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(promotions.currentPrices(q == null ? List.of() : q.ids()));
    }

    public record PriceQuery(List<String> ids) {
    }
}
