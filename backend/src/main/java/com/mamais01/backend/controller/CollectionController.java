package com.mamais01.backend.controller;

import com.mamais01.backend.model.Collection;
import com.mamais01.backend.service.CollectionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/collections")
public class CollectionController {

    private final CollectionService collectionService;
    private final com.mamais01.backend.common.cache.CatalogCache cache;
    private final com.fasterxml.jackson.databind.ObjectMapper json;

    public CollectionController(CollectionService collectionService, com.mamais01.backend.common.cache.CatalogCache cache,
                                com.fasterxml.jackson.databind.ObjectMapper json) {
        this.collectionService = collectionService;
        this.cache = cache;
        this.json = json;
    }

    // GET /api/collections
    @GetMapping
    public ResponseEntity<Object> getCollections(
            @RequestParam(required = false) String admin,
            @org.springframework.security.core.annotation.AuthenticationPrincipal com.mamais01.backend.model.User viewer) {

        // ?admin=true (hiện cả bộ sưu tập ẩn) chỉ dành cho admin
        boolean isAdmin = "true".equals(admin) && viewer != null && "admin".equalsIgnoreCase(viewer.getRole());
        java.util.function.Supplier<Object> load = () -> Map.of(
                "success", true,
                "collections", collectionService.getAllCollections(isAdmin));
        if (isAdmin) return ResponseEntity.ok(load.get()); // trang quản trị: luôn đọc dữ liệu mới nhất
        var r = cache.get("collections", Map.of(), load);
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    // POST /api/collections (Admin only)
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createCollection(@RequestBody Collection collection) {
        Collection created = collectionService.createCollection(collection);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "collection", created
        ));
    }

    // PUT /api/collections/{id} (Admin only)
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateCollection(
            @PathVariable String id,
            @RequestBody com.fasterxml.jackson.databind.JsonNode body) throws java.io.IOException {
        if (body == null || !body.isObject()) throw com.mamais01.backend.exception.ApiException.badRequest("Dữ liệu bộ sưu tập không hợp lệ");
        // Chỉ đổi các trường admin GỬI LÊN: form sửa không gửi trạng thái ẩn / hiện → giữ nguyên (trước đây bị bật lại)
        Collection collection = json.treeToValue(body, Collection.class);
        java.util.Set<String> provided = new java.util.HashSet<>();
        body.fieldNames().forEachRemaining(provided::add);
        // Nhận cả "isActive" (cách viết của sản phẩm) lẫn "active"; JSON trả về giữ nguyên
        String activeKey = body.has("isActive") ? "isActive" : body.has("active") ? "active" : null;
        if (activeKey != null) {
            if (!body.get(activeKey).isBoolean()) throw com.mamais01.backend.exception.ApiException.badRequest("Trạng thái hiển thị phải là true / false");
            collection.setActive(body.get(activeKey).asBoolean());
        }
        Collection updated = collectionService.updateCollection(id, collection, provided);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "collection", updated
        ));
    }

    // DELETE /api/collections/{id} (Admin only)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteCollection(@PathVariable String id) {
        collectionService.deleteCollection(id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Collection deleted"
        ));
    }
}
