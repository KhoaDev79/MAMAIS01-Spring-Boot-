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

    public ProductController(ProductService productService, com.fasterxml.jackson.databind.ObjectMapper json) {
        this.productService = productService;
        this.json = json;
    }

    // GET /api/products
    @GetMapping
    public ResponseEntity<Map<String, Object>> getProducts(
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

        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100

        Page<Product> productPage = productService.getProducts(
                search, category, gender, condition, availability,
                minPrice, maxPrice, sizes, sort, order, page, limit, featured, admin
        );

        return ResponseEntity.ok(Map.of(
                "success", true,
                "products", productPage.getContent(),
                "pagination", Map.of(
                        "page", page,
                        "limit", limit,
                        "total", productPage.getTotalElements(),
                        "pages", productPage.getTotalPages()
                )
        ));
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
    public ResponseEntity<Map<String, Object>> getFeaturedProducts() {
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

        return ResponseEntity.ok(Map.of(
                "success", true,
                "products", productPage.getContent()
        ));
    }

    // GET /api/products/slug/{slug}
    @GetMapping("/slug/{slug}")
    public ResponseEntity<Map<String, Object>> getProductBySlug(@PathVariable String slug) {
        Product product = productService.getProductBySlug(slug);
        return ResponseEntity.ok(Map.of("success", true, "product", product));
    }

    // GET /api/products/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getProductById(@PathVariable String id) {
        Product product = productService.getProductById(id);
        return ResponseEntity.ok(Map.of("success", true, "product", product));
    }

    // GET /api/products/{id}/related
    @GetMapping("/{id}/related")
    public ResponseEntity<Map<String, Object>> getRelatedProducts(@PathVariable String id) {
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

        return ResponseEntity.ok(Map.of("success", true, "products", content));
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
