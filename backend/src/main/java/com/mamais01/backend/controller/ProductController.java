package com.mamais01.backend.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Review;
import com.mamais01.backend.model.User;
import com.mamais01.backend.service.ProductService;
import com.mamais01.backend.service.SmartProductSearch;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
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

    /** Gợi ý ở giỏ hàng / thanh toán (gắn qua setter: test cũ dựng controller không cần). */
    private com.mamais01.backend.service.CartRecommendationService cartRecs;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setCartRecs(com.mamais01.backend.service.CartRecommendationService cartRecs) {
        this.cartRecs = cartRecs;
    }

    /** Giá chương trình khuyến mãi (gắn qua setter: test cũ dựng controller không cần). */
    private com.mamais01.backend.promotion.service.PromotionPricing promotions;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPromotions(com.mamais01.backend.promotion.service.PromotionPricing promotions) {
        this.promotions = promotions;
    }

    /** Trả phản hồi kèm header X-Cache (HIT / MISS) để theo dõi hiệu quả cache. */
    private static ResponseEntity<Object> cached(com.mamais01.backend.common.cache.CatalogCache.Result r) {
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(r.body());
    }

    /**
     * Như {@link #cached} nhưng áp giá khuyến mãi đang chạy vào sản phẩm (SAU cache: cache luôn giữ giá gốc → chương
     * trình vừa kết thúc là giá trở lại ngay, không chờ cache hết hạn). Chỉ dùng cho API công khai, không cho admin.
     */
    private ResponseEntity<Object> priced(com.mamais01.backend.common.cache.CatalogCache.Result r) {
        Object body = promotions == null ? r.body() : promotions.overlay(r.body());
        return ResponseEntity.ok().header("X-Cache", r.hit() ? "HIT" : "MISS").body(body);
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
            @RequestParam(required = false) String admin,
            @RequestParam(required = false) String collection,
            @RequestParam(required = false) String promotion,
            @AuthenticationPrincipal User viewer) {
        // ?admin=… (hiện cả sản phẩm ẩn, bỏ qua cache) chỉ dành cho admin; khách gửi lên thì bỏ qua
        if (!isAdmin(viewer)) admin = null;
        final String adminParam = admin;

        int p = Pagination.page(page);   // A10: page < 1 → 1
        int l = Pagination.limit(limit); // A10: limit trong khoảng 1..100
        // ?promotion=<slug>: chỉ sản phẩm thuộc chương trình khuyến mãi đang chạy (hết giờ / không có → 0 sản phẩm)
        final List<String> promoIds = promotion == null || promotion.isBlank() ? null
                : promotions == null ? List.of() : promotions.activeProductIds(promotion.trim());
        java.util.function.Supplier<Object> load = () -> listBody(search, category, gender, condition, availability,
                minPrice, maxPrice, sizes, sort, order, p, l, featured, adminParam, collection, promoIds);
        if (adminParam != null) return ResponseEntity.ok(load.get()); // trang quản trị: luôn đọc dữ liệu mới nhất
        Map<String, Object> params = new java.util.HashMap<>();
        params.put("search", search); params.put("category", category); params.put("gender", gender);
        params.put("condition", condition); params.put("availability", availability); params.put("minPrice", minPrice);
        params.put("maxPrice", maxPrice); params.put("sizes", sizes); params.put("sort", sort); params.put("order", order);
        params.put("page", p); params.put("limit", l); params.put("featured", featured);
        params.put("collection", collection);
        // Khóa cache theo DANH SÁCH id (không theo slug): admin đổi sản phẩm / chương trình kết thúc → khóa mới
        params.put("promotionIds", promoIds);
        return priced(cache.get("products", params, load));
    }

    private Map<String, Object> listBody(String search, String category, String gender, String condition, String availability,
                                         String minPrice, String maxPrice, String sizes, String sort, String order,
                                         int page, int limit, String featured, String admin, String collection,
                                         List<String> onlyIds) {
        // Ô tìm kiếm của cửa hàng (có từ khóa, không phải trang quản trị / mục nổi bật): tìm kiếm thông minh (khớp chữ + ý nghĩa)
        boolean smart = search != null && !search.isBlank() && admin == null && featured == null && collection == null
                && onlyIds == null;
        List<String> aiMatchIds = List.of();
        Page<Product> productPage;
        if (smart) {
            SmartProductSearch.Result r = productService.searchProducts(search, category, gender, condition, availability,
                    minPrice, maxPrice, sizes, sort, order, page, limit);
            productPage = r.page();
            aiMatchIds = r.aiMatchIds();
        } else {
            productPage = productService.getProducts(
                    search, category, gender, condition, availability,
                    minPrice, maxPrice, sizes, sort, order, page, limit, featured, admin, collection, onlyIds
            );
        }

        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("success", true);
        body.put("products", productPage.getContent());
        body.put("pagination", Map.of(
                "page", page,
                "limit", limit,
                "total", productPage.getTotalElements(),
                "pages", productPage.getTotalPages()
        ));
        // Chỉ thêm khi có tìm kiếm: id sản phẩm tìm được NHỜ AI (tên / mô tả không chứa từ khóa) để giao diện gắn nhãn
        if (smart) body.put("aiMatchIds", aiMatchIds);
        return body;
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

    /**
     * GET /api/products/popular-searches — mục "Most searched" ở ô tìm kiếm: từ khóa khách tìm nhiều nhất 30 ngày qua
     * (tracking, chỉ khách đã đồng ý cookie). Chưa đủ dữ liệu → bù bằng danh sách mặc định trong cấu hình. Có cache.
     */
    @GetMapping("/popular-searches")
    public ResponseEntity<Object> popularSearches() {
        return cached(cache.get("popular-searches", Map.of(), () -> {
            java.util.LinkedHashSet<String> terms = new java.util.LinkedHashSet<>();
            if (trackingAnalytics != null) {
                try {
                    terms.addAll(trackingAnalytics.popularSearches(30, POPULAR_LIMIT, 2));
                } catch (Exception e) {
                    org.slf4j.LoggerFactory.getLogger(ProductController.class).warn("[popular-searches] {}", e.getMessage());
                }
            }
            for (String f : popularFallback) {
                if (terms.size() >= POPULAR_LIMIT) break;
                if (terms.stream().noneMatch(t -> t.equalsIgnoreCase(f))) terms.add(f);
            }
            return Map.of("success", true, "searches", List.copyOf(terms));
        }));
    }

    private static final int POPULAR_LIMIT = 5;
    private com.mamais01.backend.tracking.TrackingAnalyticsService trackingAnalytics;
    private List<String> popularFallback = List.of();

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setTrackingAnalytics(com.mamais01.backend.tracking.TrackingAnalyticsService trackingAnalytics) {
        this.trackingAnalytics = trackingAnalytics;
    }

    @org.springframework.beans.factory.annotation.Value("${search.popular-fallback:}")
    void setPopularFallback(List<String> fallback) {
        this.popularFallback = fallback == null ? List.of() : fallback.stream().filter(f -> !f.isBlank()).toList();
    }

    // GET /api/products/featured
    @GetMapping("/featured")
    public ResponseEntity<Object> getFeaturedProducts() {
        return priced(cache.get("featured", Map.of(), this::featuredBody));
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
        return priced(cache.get("product-slug", Map.of("slug", slug),
                () -> Map.of("success", true, "product", productService.getProductBySlug(slug))));
    }

    // GET /api/products/{id}
    @GetMapping("/{id}")
    public ResponseEntity<Object> getProductById(@PathVariable String id) {
        return priced(cache.get("product-id", Map.of("id", id),
                () -> Map.of("success", true, "product", productService.getProductById(id))));
    }

    // GET /api/products/recommendations/cart?ids=a,b&sizes=M,L&limit=4
    /**
     * "Hoàn thiện set đồ" ở giỏ hàng và trang thanh toán: món phối được với đồ trong giỏ (xem CartRecommendationService).
     * Cache theo bộ id + size đã sắp xếp (giỏ giống nhau → dùng chung kết quả), giá khuyến mãi áp sau cache như API khác.
     */
    @GetMapping("/recommendations/cart")
    public ResponseEntity<Object> getCartRecommendations(
            @RequestParam(required = false) String ids,
            @RequestParam(required = false) String sizes,
            @RequestParam(defaultValue = "4") int limit,
            // aid: định danh ẩn danh của trình duyệt — giao diện CHỈ gửi khi khách đồng ý cookie phân tích.
            // Có aid → cá nhân hoá theo lịch sử xem / thêm giỏ (+ đơn đã mua nếu đăng nhập); không có → gợi ý chung.
            @RequestParam(required = false) String aid,
            @AuthenticationPrincipal User viewer) {
        List<String> idList = splitSorted(ids);
        List<String> sizeList = splitSorted(sizes);
        int l = Math.max(1, Math.min(limit, 12));
        if (cartRecs == null) return ResponseEntity.ok(Map.of("success", true, "products", List.of(), "strategy", "none"));
        if (aid != null && !aid.isBlank()) {
            var shopper = cartRecs.shopperFor(viewer == null ? null : viewer.getId(), aid);
            if (!shopper.isEmpty()) {
                // Kết quả riêng của từng khách: KHÔNG lưu cache chung (khách khác không được thấy gợi ý theo lịch sử của người này)
                var r = cartRecs.forCart(idList, sizeList, l, shopper);
                return priced(new com.mamais01.backend.common.cache.CatalogCache.Result(
                        Map.of("success", true, "products", r.products(), "strategy", r.strategy()), false));
            }
        }
        return priced(cache.get("cart-recs", Map.of("ids", idList, "sizes", sizeList, "limit", l), () -> {
            var r = cartRecs.forCart(idList, sizeList, l);
            return Map.of("success", true, "products", r.products(), "strategy", r.strategy());
        }));
    }

    /** "b,a,,a" → ["a","b"] (bỏ trống, trùng; tối đa 20) — khóa cache ổn định theo nội dung giỏ. */
    private static List<String> splitSorted(String csv) {
        if (csv == null || csv.isBlank()) return List.of();
        return java.util.Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty() && s.length() <= 40)
                .distinct().sorted().limit(20).toList();
    }

    // GET /api/products/{id}/related
    @GetMapping("/{id}/related")
    public ResponseEntity<Object> getRelatedProducts(@PathVariable String id) {
        return priced(cache.get("related", Map.of("id", id), () -> relatedBody(id)));
    }

    /** Số sản phẩm trong mục "Sản phẩm tương tự". */
    private static final int RELATED_LIMIT = 8;

    private Map<String, Object> relatedBody(String id) {
        Product product = productService.getProductById(id);
        // Giống nhất theo AI (Vector DB, không gọi Gemini); thiếu thì bù cùng danh mục. Cache Redis như cũ.
        return Map.of("success", true, "products", productService.similarProducts(product, RELATED_LIMIT));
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

    private static boolean isAdmin(User user) {
        return user != null && "admin".equalsIgnoreCase(user.getRole());
    }
}
