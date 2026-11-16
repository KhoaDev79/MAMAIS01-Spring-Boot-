package com.mamais01.backend.catalog.controller;

import com.mamais01.backend.catalog.document.SiteImage;
import com.mamais01.backend.catalog.service.SiteImageService;
import com.mamais01.backend.common.cache.CatalogCache;
import com.mamais01.backend.model.User;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Ảnh các vị trí trên website (trang chủ, banner Shop, menu, trang đăng nhập).
 * GET công khai (có cache Redis); đổi / khôi phục chỉ admin.
 */
@RestController
public class SiteImageController {

    private final SiteImageService service;
    private final CatalogCache cache;

    public SiteImageController(SiteImageService service, CatalogCache cache) {
        this.service = service;
        this.cache = cache;
    }

    // GET /api/site-images → { images: { "home.hero": "https://…" } } (chỉ các vị trí đã thay)
    @GetMapping("/api/site-images")
    public ResponseEntity<Object> list() {
        CatalogCache.Result r = cache.get("site-images", Map.of(), () -> Map.of("success", true, "images", service.overrides()));
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    // PUT /api/admin/site-images/{key}  body: { url, publicId }
    @PutMapping("/api/admin/site-images/{key}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> replace(@PathVariable String key, @RequestBody Map<String, String> body,
                                                       @AuthenticationPrincipal User admin) {
        SiteImage saved = service.replace(key, body.get("url"), body.get("publicId"), admin == null ? null : admin.getId());
        return ResponseEntity.ok(Map.of("success", true, "key", saved.getKey(), "url", saved.getUrl()));
    }

    // DELETE /api/admin/site-images/{key} → khôi phục ảnh mặc định
    @DeleteMapping("/api/admin/site-images/{key}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> reset(@PathVariable String key) {
        service.reset(key);
        return ResponseEntity.ok(Map.of("success", true));
    }
}
