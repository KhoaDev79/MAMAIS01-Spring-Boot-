package com.mamais01.backend.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Review;
import com.mamais01.backend.model.User;
import com.mamais01.backend.service.ProductService;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;
    private final com.fasterxml.jackson.databind.ObjectMapper json;
    private final com.mamais01.backend.common.cache.CatalogCache cache;

    public ProductController(ProductService productService, com.fasterxml.jackson.databind.ObjectMapper json,
                             com.mamais01.backend.common.cache.CatalogCache cache) {
        this.productService = productService;
        this.json = json;
        this.cache = cache;
    }

    /** Trả phản hồi kèm header X-Cache (HIT / MISS) để theo dõi hiệu quả cache. */
    private static ResponseEntity<Object> cached(com.mamais01.backend.common.cache.CatalogCache.Result r) {
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    // GET /api/products
    @GetMapping
    public ResponseEntity<Object> getProducts(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String gender,
            @RequestParam(required = false) String condition,
            @RequestParam(required = false) String availability,
            @RequestParam(required = false) String minPrice,
            @RequestParam(required = false) String maxPrice,
            @RequestParam(required = false) String sizes,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "asc") String order,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int limit,
            @RequestParam(required = false) String featured,
            @RequestParam(required = false) String admin) {

        int p = Pagination.page(page);   // A10: page < 1 → 1
        int l = Pagination.limit(limit); // A10: limit trong khoảng 1..100
        java.util.function.Supplier<Object> load = () -> listBody(search, category, gender, condition, availability,
                minPrice, maxPrice, sizes, sort, order, p, l, featured, admin);
        if (admin != null) return ResponseEntity.ok(load.get()); // trang quản trị: luôn đọc dữ liệu mới nhất
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("search", search); params.put("category", category); params.put("gender", gender);
        params.put("condition", condition); params.put("availability", availability); params.put("minPrice", minPrice);
        params.put("maxPrice", maxPrice); params.put("sizes", sizes); params.put("sort", sort); params.put("order", order);
        params.put("page", p); params.put("limit", l); params.put("featured", featured);
        return cached(cache.get("products", params, load));
    }

    private Map<String, Object> listBody(String search, String category, String gender, String condition, String availability,
                                         String minPrice, String maxPrice, String sizes, String sort, String order,
                                         int page, int limit, String featured, String admin) {
        Page<Product> productPage = productService.getProducts(
                search, category, gender, condition, availability,
                minPrice, maxPrice, sizes, sort, order, page, limit, featured, admin
        );

        return Map.of(
                "success", true,
                "products", productPage.getContent(),
                "pagination", Map.of(
                        "page", page,
                        "limit", limit,
                        "total", productPage.getTotalElements(),
                        "pages", productPage.getTotalPages()
                )
        );
    }

    // POST /api/products (Admin only)
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> createProduct(@RequestBody Product product) {
        Product created = productService.createProduct(product);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "product", created
        ));
    }

    // GET /api/products/featured
    @GetMapping("/featured")
    public ResponseEntity<Object> getFeaturedProducts() {
        return cached(cache.get("featured", Map.of(), this::featuredBody));
    }

    private Map<String, Object> featuredBody() {
        // We reuse the standard getProducts with limit 10, featured=true
        Page<Product> productPage = productService.getProducts(
                null, null, null, null, null, null, null, null,
                "position", "asc", 1, 10, "true", null
        );
        
        // Fallback: If no featured, get latest
        if (productPage.getTotalElements() == 0) {
            productPage = productService.getProducts(
                    null, null, null, null, null, null, null, null,
                    "createdAt", "desc", 1, 10, null, null
            );
        }

        return Map.of(
                "success", true,
                "products", productPage.getContent()
        );
    }

    // GET /api/products/slug/{slug}
    @GetMapping("/slug/{slug}")
    public ResponseEntity<Object> getProductBySlug(@PathVariable String slug) {
        return cached(cache.get("product-slug", Map.of("slug", slug),
                () -> Map.of("success", true, "product", productService.getProductBySlug(slug))));
    }

    // GET /api/products/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Object> getProductById(@PathVariable String id) {
        return cached(cache.get("product-id", Map.of("id", id),
                () -> Map.of("success", true, "product", productService.getProductById(id))));
    }

    // GET /api/products/{id}/related
    @GetMapping("/{id}/related")
    public ResponseEntity<Object> getRelatedProducts(@PathVariable String id) {
        return cached(cache.get("related", Map.of("id", id), () -> relatedBody(id)));
    }

    private Map<String, Object> relatedBody(String id) {
        Product product = productService.getProductById(id);
        
        // Find by same category, exclude self
        Page<Product> related = productService.getProducts(
                null, product.getCategory(), null, null, null, null, null, null,
                "position", "asc", 1, 4, null, null
        );

        var content = related.getContent().stream()
                .filter(p -> !p.getId().equals(id))
                .limit(4)
                .toList();

        return Map.of("success", true, "products", content);
    }

    // PUT /api/products/{id} (Admin only)
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateProduct(
            @PathVariable String id,
            @RequestBody com.fasterxml.jackson.databind.JsonNode body) throws java.io.IOException {
        if (body == null || !body.isObject()) throw com.mamais01.backend.exception.ApiException.badRequest("Dữ liệu sản phẩm không hợp lệ");
        // Chỉ cập nhật các trường admin GỬI LÊN (vd. đổi vị trí chỉ gửi {"position": 3}); trường không gửi giữ nguyên
        Product updateData = json.treeToValue(body, Product.class);
        java.util.Set<String> provided = new java.util.HashSet<>();
        body.fieldNames().forEachRemaining(provided::add);
        Product updated = productService.updateProduct(id, updateData, provided);
        return ResponseEntity.ok(Map.of("success", true, "product", updated));
    }

    // DELETE /api/products/{id} (Admin only)
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> deleteProduct(@PathVariable String id) {
        productService.deleteProduct(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Product deleted"));
    }

    // POST /api/products/{id}/restore (Admin only) — khôi phục sản phẩm đã xóa mềm (trở lại ở trạng thái ẩn)
    @PostMapping("/{id}/restore")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> restoreProduct(@PathVariable String id) {
        return ResponseEntity.ok(Map.of("success", true, "product", productService.restoreProduct(id)));
    }

    // POST /api/products/{id}/reviews (Protected)
    @PostMapping("/{id}/reviews")
    public ResponseEntity<Map<String, Object>> addReview(
            @PathVariable String id,
            @RequestBody Review review,
            @AuthenticationPrincipal User currentUser) {
        
        review.setUser(currentUser.getId());
        review.setName(currentUser.getName());
        
        Product updated = productService.addReview(id, review);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "success", true,
                "product", updated
        ));
    }
}
