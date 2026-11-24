package com.mamais01.backend.catalog.controller;

import com.mamais01.backend.catalog.document.PageLayout;
import com.mamais01.backend.catalog.service.PageLayoutService;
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
 * Bố cục trang The New / Trang chủ do admin xếp. GET công khai (có cache); lưu / bỏ chỉ admin.
 * Trả {@code layout: null} khi chưa xếp → trang dùng bố cục mặc định.
 */
@RestController
public class PageLayoutController {

    private final PageLayoutService service;
    private final CatalogCache cache;

    public PageLayoutController(PageLayoutService service, CatalogCache cache) {
        this.service = service;
        this.cache = cache;
    }

    // GET /api/page-layouts/{page} → { layout: { blocks: [...], updatedAt } | null }
    @GetMapping("/api/page-layouts/{page}")
    public ResponseEntity<Object> get(@PathVariable String page) {
        PageLayoutService.requirePage(page);
        CatalogCache.Result r = cache.get("page-layout", Map.of("page", page), () -> {
            Map<String, Object> body = new HashMap<>();
            body.put("success", true);
            body.put("layout", service.get(page).map(PageLayoutController::view).orElse(null));
            return body;
        });
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    // PUT /api/admin/page-layouts/{page}  body: { blocks: [...] }
    @PutMapping("/api/admin/page-layouts/{page}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> save(@PathVariable String page, @RequestBody PageLayout body,
                                                    @AuthenticationPrincipal User admin) {
        PageLayout saved = service.save(page, body == null ? null : body.getBlocks(), admin == null ? null : admin.getId());
        return ResponseEntity.ok(Map.of("success", true, "layout", view(saved)));
    }

    // DELETE /api/admin/page-layouts/{page} → về bố cục mặc định
    @DeleteMapping("/api/admin/page-layouts/{page}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> clear(@PathVariable String page) {
        service.clear(page);
        return ResponseEntity.ok(Map.of("success", true));
    }

    private static Map<String, Object> media(PageLayout.Media m) {
        Map<String, Object> v = new HashMap<>();
        v.put("url", m.getUrl());
        v.put("caption", m.getCaption());
        if (m.getProduct() != null) v.put("product", m.getProduct()); // ô sản phẩm admin chọn (khối productsGrid)
        return v;
    }

    private static Map<String, Object> block(PageLayout.Block b) {
        Map<String, Object> v = new HashMap<>();
        v.put("type", b.getType());
        v.put("hidden", b.isHidden());
        v.put("kicker", b.getKicker());
        v.put("title", b.getTitle());
        v.put("tagline", b.getTagline());
        v.put("notes", b.getNotes() == null ? List.of() : b.getNotes());
        v.put("items", b.getItems() == null ? List.of() : b.getItems());
        v.put("media", b.getMedia() == null ? List.of() : b.getMedia().stream().map(PageLayoutController::media).toList());
        v.put("count", b.getCount());
        return v;
    }

    private static Map<String, Object> view(PageLayout l) {
        Map<String, Object> v = new HashMap<>();
        v.put("blocks", l.getBlocks().stream().map(PageLayoutController::block).toList());
        v.put("updatedAt", l.getUpdatedAt());
        return v;
    }
}
