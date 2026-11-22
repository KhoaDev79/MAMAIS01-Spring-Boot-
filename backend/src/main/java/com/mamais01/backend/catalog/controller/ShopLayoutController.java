package com.mamais01.backend.catalog.controller;

import com.mamais01.backend.catalog.document.ShopLayout;
import com.mamais01.backend.catalog.service.ShopLayoutService;
import com.mamais01.backend.common.cache.CatalogCache;
import com.mamais01.backend.model.User;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Bố cục trang Shop do admin xếp. GET công khai (có cache); lưu / bỏ chỉ admin.
 * Trả {@code layout: null} khi chưa xếp → trang Shop dùng bố cục tự động.
 */
@RestController
public class ShopLayoutController {

    private final ShopLayoutService service;
    private final CatalogCache cache;

    public ShopLayoutController(ShopLayoutService service, CatalogCache cache) {
        this.service = service;
        this.cache = cache;
    }

    // GET /api/shop-layout → { layout: { blocks: [{ type, productIds }], updatedAt } | null }
    @GetMapping("/api/shop-layout")
    public ResponseEntity<Object> get() {
        CatalogCache.Result r = cache.get("shop-layout", Map.of(), () -> {
            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("layout", service.get().map(ShopLayoutController::view).orElse(null));
            return body;
        });
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    // PUT /api/admin/shop-layout  body: { blocks: [{ type, productIds }] }
    @PutMapping("/api/admin/shop-layout")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> save(@RequestBody ShopLayout body, @AuthenticationPrincipal User admin) {
        ShopLayout saved = service.save(body == null ? null : body.getBlocks(), admin == null ? null : admin.getId());
        return ResponseEntity.ok(Map.of("success", true, "layout", view(saved)));
    }

    // DELETE /api/admin/shop-layout → về bố cục tự động
    @DeleteMapping("/api/admin/shop-layout")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> clear() {
        service.clear();
        return ResponseEntity.ok(Map.of("success", true));
    }

    private static Map<String, Object> image(ShopLayout.Image im) {
        Map<String, Object> m = new HashMap<>();
        m.put("url", im.getUrl());
        m.put("link", im.getLink());
        m.put("caption", im.getCaption());
        return m;
    }

    private static Map<String, Object> view(ShopLayout l) {
        List<Map<String, Object>> blocks = l.getBlocks().stream()
                .map(b -> Map.<String, Object>of("type", b.getType(), "productIds", b.getProductIds(),
                        "images", b.getImages() == null ? List.of() : b.getImages().stream().map(ShopLayoutController::image).toList()))
                .toList();
        Map<String, Object> v = new HashMap<>();
        v.put("blocks", blocks);
        v.put("updatedAt", l.getUpdatedAt());
        return v;
    }
}
