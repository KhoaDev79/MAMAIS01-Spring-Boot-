package com.mamais01.backend.service;

import com.mamais01.backend.event.ProductChangedEvent;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Review;
import com.mamais01.backend.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final InventoryService inventoryService;

    public ProductService(ProductRepository productRepository, ApplicationEventPublisher eventPublisher) {
        this(productRepository, eventPublisher, null);
    }

    @Autowired
    public ProductService(ProductRepository productRepository,
                          ApplicationEventPublisher eventPublisher,
                          InventoryService inventoryService) {
        this.productRepository = productRepository;
        this.eventPublisher = eventPublisher;
        this.inventoryService = inventoryService;
    }

    public Page<Product> getProducts(
            String search, String category, String gender, String condition,
            String availability, String minPrice, String maxPrice, String sizes,
            String sort, String order, int page, int limit,
            String featured, String admin) {
        return getProducts(search, category, gender, condition, availability, minPrice, maxPrice, sizes, sort, order,
                page, limit, featured, admin, null);
    }

    /** Như trên, thêm {@code collection}: id bộ sưu tập (chỉ lấy sản phẩm thuộc bộ sưu tập đó). */
    public Page<Product> getProducts(
            String search, String category, String gender, String condition,
            String availability, String minPrice, String maxPrice, String sizes,
            String sort, String order, int page, int limit,
            String featured, String admin, String collection) {
        return getProducts(search, category, gender, condition, availability, minPrice, maxPrice, sizes, sort, order,
                page, limit, featured, admin, collection, null);
    }

    /** Như trên, thêm {@code onlyIds}: chỉ lấy sản phẩm có id trong danh sách (null = không lọc). */
    public Page<Product> getProducts(
            String search, String category, String gender, String condition,
            String availability, String minPrice, String maxPrice, String sizes,
            String sort, String order, int page, int limit,
            String featured, String admin, String collection, java.util.Collection<String> onlyIds) {

        List<String> categoryList = category != null ? List.of(category.split(",")) : null;
        List<String> genderList = gender != null ? List.of(gender.split(",")) : null;
        List<String> conditionList = condition != null ? List.of(condition.split(",")) : null;
        Double minP = priceFilter(minPrice, "Giá từ");
        Double maxP = priceFilter(maxPrice, "Giá đến");
        List<String> sizeList = sizes != null ? List.of(sizes.split(",")) : null;
        Boolean isFeatured = "true".equals(featured) ? true : null;
        Boolean isAdmin = "true".equals(admin);

        Sort sortObj = sortOf(sort, order);

        Pageable pageable = PageRequest.of(page - 1, limit, sortObj);

        Page<Product> pageResult = productRepository.findProductsWithFilters(
                search, null, collection, onlyIds, categoryList, genderList, conditionList, availability, minP, maxP, sizeList,
                isFeatured, isAdmin, pageable
        );
        if (inventoryService != null) {
            inventoryService.hydrateVariantsBatch(pageResult.getContent());
        }
        return pageResult;
    }

    private static Sort sortOf(String sort, String order) {
        Sort.Direction direction = "desc".equalsIgnoreCase(order) ? Sort.Direction.DESC : Sort.Direction.ASC;
        if ("position".equals(sort) || sort == null) {
            return Sort.by(direction, "position").and(Sort.by(Sort.Direction.DESC, "createdAt"));
        }
        return Sort.by(direction, sort);
    }

    private SmartProductSearch smartSearch;

    @Autowired(required = false)
    void setSmartSearch(SmartProductSearch smartSearch) {
        this.smartSearch = smartSearch;
    }

    /**
     * Ô tìm kiếm của cửa hàng: tìm kiếm lai (khớp chữ + khớp ý nghĩa bằng Vector DB), xem {@link SmartProductSearch}.
     * Không có từ khóa / không có bộ tìm kiếm thông minh → như {@link #getProducts} (aiMatchIds rỗng).
     */
    public SmartProductSearch.Result searchProducts(
            String search, String category, String gender, String condition,
            String availability, String minPrice, String maxPrice, String sizes,
            String sort, String order, int page, int limit) {
        if (smartSearch == null || search == null || search.isBlank()) {
            return new SmartProductSearch.Result(getProducts(search, category, gender, condition, availability, minPrice,
                    maxPrice, sizes, sort, order, page, limit, null, null), List.of(), false);
        }
        return smartSearch.search(search,
                category != null ? List.of(category.split(",")) : null,
                gender != null ? List.of(gender.split(",")) : null,
                condition != null ? List.of(condition.split(",")) : null,
                availability,
                priceFilter(minPrice, "Giá từ"),
                priceFilter(maxPrice, "Giá đến"),
                sizes != null ? List.of(sizes.split(",")) : null,
                sort, sortOf(sort, order), page, limit);
    }

    /** Mục "Sản phẩm tương tự": giống nhất theo AI nếu có, không thì cùng danh mục (cách cũ). */
    public List<Product> similarProducts(Product product, int limit) {
        if (smartSearch != null) return smartSearch.similar(product, limit);
        return getProducts(null, product.getCategory(), null, null, null, null, null, null, "position", "asc", 1, limit + 1,
                null, null).getContent().stream().filter(p -> !p.getId().equals(product.getId())).limit(limit).toList();
    }

    /**
     * Sản phẩm không chia size → đúng 1 biến thể {@link Product#ONE_SIZE}: giữ tồn kho của biến thể ONE SIZE nếu có,
     * không thì cộng tồn kho các size cũ. Trả về true nếu danh sách biến thể bị đổi.
     */
    static boolean normalizeSizes(Product p) {
        if (p.isHasSizes()) return false;
        List<com.mamais01.backend.model.Variant> vs = p.getVariants() == null ? List.of() : p.getVariants();
        if (vs.size() == 1 && Product.ONE_SIZE.equalsIgnoreCase(String.valueOf(vs.get(0).getSize()))) {
            vs.get(0).setSize(Product.ONE_SIZE);
            return false;
        }
        int stock = vs.stream().filter(v -> Product.ONE_SIZE.equalsIgnoreCase(String.valueOf(v.getSize())))
                .mapToInt(v -> v.getStock() == null ? 0 : Math.max(0, v.getStock())).findFirst()
                .orElseGet(() -> vs.stream().mapToInt(v -> v.getStock() == null ? 0 : Math.max(0, v.getStock())).sum());
        com.mamais01.backend.model.Variant one = new com.mamais01.backend.model.Variant();
        one.setSize(Product.ONE_SIZE);
        one.setStock(stock);
        p.setVariants(new java.util.ArrayList<>(List.of(one)));
        return true;
    }

    /** Id bộ sưu tập: bỏ trống / trùng, tối đa 20. */
    static List<String> cleanIds(List<String> ids) {
        if (ids == null) return new java.util.ArrayList<>();
        return new java.util.ArrayList<>(ids.stream().filter(s -> s != null && !s.isBlank()).map(String::trim)
                .distinct().limit(20).toList());
    }

    /**
     * Đọc giá lọc từ query (?minPrice / ?maxPrice). Trống → không lọc; không phải số / âm / NaN → 400
     * (trước đây Double.parseDouble ném lỗi → 500 khi gõ chữ vào ô "giá từ").
     */
    static Double priceFilter(String raw, String label) {
        if (raw == null || raw.isBlank()) return null;
        double v;
        try {
            v = Double.parseDouble(raw.trim());
        } catch (NumberFormatException e) {
            throw ApiException.badRequest(label + " phải là số");
        }
        if (!Double.isFinite(v)) throw ApiException.badRequest(label + " phải là số");
        if (v < 0) throw ApiException.badRequest(label + " không được âm");
        return v;
    }

    /** Giá bán phải lớn hơn 0, giá gốc (nếu có) không âm — chặn cả khi gọi API trực tiếp, không chỉ ở form admin. */
    static void checkPrices(Double price, Double originalPrice) {
        if (price != null && (!Double.isFinite(price) || price <= 0)) {
            throw ApiException.badRequest("Giá bán phải lớn hơn 0");
        }
        if (originalPrice != null && (!Double.isFinite(originalPrice) || originalPrice < 0)) {
            throw ApiException.badRequest("Giá gốc không được âm");
        }
    }

    public Product createProduct(Product product) {
        if (product.getName() == null || product.getPrice() == null || product.getDescription() == null) {
            throw ApiException.badRequest("Vui lòng cung cấp tên, giá và mô tả sản phẩm");
        }
        checkPrices(product.getPrice(), product.getOriginalPrice());

        String slug = generateSlug(product.getName());
        product.setSlug(slug);

        if (product.getPosition() == null) product.setPosition(9999);
        if (product.getGender() == null) product.setGender("all");
        product.setCollectionIds(cleanIds(product.getCollectionIds()));
        normalizeSizes(product);

        Product saved = productRepository.save(product);
        if (inventoryService != null) {
            if (saved.getVariants() != null && !saved.getVariants().isEmpty()) {
                inventoryService.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
            }
            inventoryService.hydrateVariants(saved);
        }
        eventPublisher.publishEvent(new ProductChangedEvent(saved.getId(), false));
        return saved;
    }

    /** Cập nhật đầy đủ (mọi trường của updateData đều được coi là gửi lên). */
    public Product updateProduct(String id, Product updateData) {
        return updateProduct(id, updateData, null);
    }

    /**
     * Cập nhật sản phẩm: chỉ đổi những trường có trong {@code provided} (tên khóa JSON); {@code null} = mọi trường.
     * Trước đây trường KHÔNG gửi bị coi là gửi rỗng: admin đổi vị trí (chỉ gửi "position") → mất hết size + tồn kho về 0,
     * mất "nổi bật".
     */
    public Product updateProduct(String id, Product updateData, java.util.Set<String> provided) {
        Product existing = findLive(id);
        java.util.function.Predicate<String> has = k -> provided == null || provided.contains(k);

        if (has.test("name") && updateData.getName() != null) {
            existing.setName(updateData.getName());
            existing.setSlug(generateSlug(updateData.getName()));
        }
        if (has.test("description") && updateData.getDescription() != null) existing.setDescription(updateData.getDescription());
        checkPrices(has.test("price") ? updateData.getPrice() : null, has.test("originalPrice") ? updateData.getOriginalPrice() : null);
        if (has.test("price") && updateData.getPrice() != null) existing.setPrice(updateData.getPrice());
        if (has.test("originalPrice") && updateData.getOriginalPrice() != null) existing.setOriginalPrice(updateData.getOriginalPrice());
        if (has.test("images") && updateData.getImages() != null) existing.setImages(updateData.getImages());
        if (has.test("category") && updateData.getCategory() != null) existing.setCategory(updateData.getCategory());
        if (has.test("gender") && updateData.getGender() != null) existing.setGender(updateData.getGender());
        if (has.test("condition") && updateData.getCondition() != null) existing.setCondition(updateData.getCondition());
        if (has.test("position") && updateData.getPosition() != null) existing.setPosition(updateData.getPosition());
        if (has.test("hasSizes")) existing.setHasSizes(updateData.isHasSizes());
        boolean variantsSent = has.test("variants") && updateData.getVariants() != null;
        if (variantsSent) existing.setVariants(updateData.getVariants());
        // Không chia size: chỉ 1 biến thể ONE SIZE (cả khi admin vừa tắt size mà không gửi lại danh sách size)
        boolean normalized = normalizeSizes(existing);
        if ((variantsSent || normalized) && inventoryService != null) {
            inventoryService.syncVariantsFromAdmin(existing.getId(), existing.getVariants(), "admin");
        }
        if (has.test("collectionIds") && updateData.getCollectionIds() != null) {
            existing.setCollectionIds(cleanIds(updateData.getCollectionIds()));
        }
        if (has.test("tags") && updateData.getTags() != null) existing.setTags(updateData.getTags());
        if (has.test("sizeGuide") && updateData.getSizeGuide() != null) existing.setSizeGuide(updateData.getSizeGuide());
        if (has.test("isFeatured")) existing.setFeatured(updateData.isFeatured());
        if (has.test("isActive")) existing.setActive(updateData.isActive());

        Product saved = productRepository.save(existing);
        if (inventoryService != null) {
            inventoryService.hydrateVariants(saved);
        }
        eventPublisher.publishEvent(new ProductChangedEvent(saved.getId(), false));
        return saved;
    }

    /**
     * Xóa MỀM (B5): đánh dấu đã xóa + ngừng bán; sản phẩm biến mất khỏi cửa hàng, trang quản trị, chatbot, nhưng vẫn còn
     * trong CSDL (đơn cũ, tồn kho, sổ kho, báo cáo vẫn đúng; khôi phục được). Trước đây xóa hẳn → tồn kho PostgreSQL mồ côi.
     */
    public void deleteProduct(String id) {
        Product existing = findLive(id);
        existing.setDeletedAt(java.time.Instant.now());
        existing.setActive(false);
        productRepository.save(existing);
        eventPublisher.publishEvent(new ProductChangedEvent(id, true));
    }

    /** Khôi phục sản phẩm đã xóa mềm — trở lại ở trạng thái ẨN, admin bật bán lại khi sẵn sàng. */
    public Product restoreProduct(String id) {
        Product p = productRepository.findById(id).filter(x -> x.getDeletedAt() != null)
                .orElseThrow(() -> ApiException.notFound("Không có sản phẩm đã xóa với mã này"));
        p.setDeletedAt(null);
        Product saved = productRepository.save(p);
        eventPublisher.publishEvent(new ProductChangedEvent(id, false));
        if (inventoryService != null) inventoryService.hydrateVariants(saved);
        return saved;
    }

    /** Sản phẩm chưa bị xóa mềm; đã xóa → 404 như không tồn tại. */
    private Product findLive(String id) {
        return productRepository.findById(id).filter(p -> p.getDeletedAt() == null)
                .orElseThrow(() -> ApiException.notFound("Product not found"));
    }

    public Product getProductById(String id) {
        Product product = findLive(id);
        if (inventoryService != null) {
            inventoryService.hydrateVariants(product);
        }
        return product;
    }

    /**
     * Nhiều sản phẩm theo id, GIỮ thứ tự của {@code ids}; bỏ qua id không tồn tại / đã xóa mềm. Kèm tồn kho (PostgreSQL).
     * Dùng cho chương trình khuyến mãi (danh sách sản phẩm của chương trình, đồng bộ giá giỏ hàng).
     */
    public List<Product> findLiveByIds(java.util.Collection<String> ids) {
        if (ids == null || ids.isEmpty()) return List.of();
        java.util.Map<String, Product> byId = new java.util.HashMap<>();
        productRepository.findAllById(ids).forEach(p -> { if (p.getDeletedAt() == null) byId.put(p.getId(), p); });
        List<Product> out = new java.util.ArrayList<>();
        for (String id : new java.util.LinkedHashSet<>(ids)) {
            Product p = byId.get(id);
            if (p != null) out.add(p);
        }
        if (inventoryService != null && !out.isEmpty()) inventoryService.hydrateVariantsBatch(out);
        return out;
    }

    public Product getProductBySlug(String slug) {
        Product product = productRepository.findBySlug(slug).filter(p -> p.getDeletedAt() == null)
                .orElseThrow(() -> ApiException.notFound("Product not found"));
        if (inventoryService != null) {
            inventoryService.hydrateVariants(product);
        }
        return product;
    }

    public Product addReview(String productId, Review review) {
        // A10: điểm 1–5 (trước đây thiếu điểm → lỗi 500, điểm 1000 làm lệch điểm trung bình); bình luận có giới hạn
        if (review.getRating() == null || review.getRating() < 1 || review.getRating() > 5) {
            throw ApiException.badRequest("Điểm đánh giá phải từ 1 đến 5");
        }
        if (review.getComment() != null && review.getComment().length() > 1000) {
            throw ApiException.badRequest("Nội dung đánh giá quá dài (tối đa 1000 ký tự)");
        }
        Product product = getProductById(productId);

        boolean alreadyReviewed = product.getReviews().stream()
                .anyMatch(r -> java.util.Objects.equals(r.getUser(), review.getUser()));

        if (alreadyReviewed) {
            throw ApiException.badRequest("You have already reviewed this product");
        }

        review.setCreatedAt(Instant.now());
        review.setUpdatedAt(Instant.now());

        product.getReviews().add(review);
        product.setNumReviews(product.getReviews().size());

        double avg = product.getReviews().stream().mapToInt(Review::getRating).average().orElse(0.0);
        product.setRating(avg);

        Product saved = productRepository.save(product);
        eventPublisher.publishEvent(new com.mamais01.backend.event.CatalogChangedEvent("đánh giá " + productId)); // điểm đánh giá hiển thị → bỏ cache
        return saved;
    }

    private String generateSlug(String name) {
        String base = name.toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-");
        return base + "-" + System.currentTimeMillis();
    }
}
