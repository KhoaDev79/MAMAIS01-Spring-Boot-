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
import java.util.Optional;
import java.util.UUID;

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

        List<String> categoryList = category != null ? List.of(category.split(",")) : null;
        List<String> genderList = gender != null ? List.of(gender.split(",")) : null;
        List<String> conditionList = condition != null ? List.of(condition.split(",")) : null;
        Double minP = minPrice != null ? Double.parseDouble(minPrice) : null;
        Double maxP = maxPrice != null ? Double.parseDouble(maxPrice) : null;
        List<String> sizeList = sizes != null ? List.of(sizes.split(",")) : null;
        Boolean isFeatured = "true".equals(featured) ? true : null;
        Boolean isAdmin = "true".equals(admin);

        Sort.Direction direction = "desc".equalsIgnoreCase(order) ? Sort.Direction.DESC : Sort.Direction.ASC;
        Sort sortObj;
        if ("position".equals(sort) || sort == null) {
            sortObj = Sort.by(direction, "position").and(Sort.by(Sort.Direction.DESC, "createdAt"));
        } else {
            sortObj = Sort.by(direction, sort);
        }

        Pageable pageable = PageRequest.of(page - 1, limit, sortObj);

        Page<Product> pageResult = productRepository.findProductsWithFilters(
                search, categoryList, genderList, conditionList, availability, minP, maxP, sizeList, isFeatured, isAdmin, pageable
        );
        if (inventoryService != null) {
            inventoryService.hydrateVariantsBatch(pageResult.getContent());
        }
        return pageResult;
    }

    public Product createProduct(Product product) {
        if (product.getName() == null || product.getPrice() == null || product.getDescription() == null) {
            throw ApiException.badRequest("Vui lòng cung cấp tên, giá và mô tả sản phẩm");
        }

        String slug = generateSlug(product.getName());
        product.setSlug(slug);

        if (product.getPosition() == null) product.setPosition(9999);
        if (product.getGender() == null) product.setGender("all");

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

    public Product updateProduct(String id, Product updateData) {
        Product existing = productRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Product not found"));

        if (updateData.getName() != null) {
            existing.setName(updateData.getName());
            existing.setSlug(generateSlug(updateData.getName()));
        }
        if (updateData.getDescription() != null) existing.setDescription(updateData.getDescription());
        if (updateData.getPrice() != null) existing.setPrice(updateData.getPrice());
        if (updateData.getOriginalPrice() != null) existing.setOriginalPrice(updateData.getOriginalPrice());
        if (updateData.getImages() != null) existing.setImages(updateData.getImages());
        if (updateData.getCategory() != null) existing.setCategory(updateData.getCategory());
        if (updateData.getGender() != null) existing.setGender(updateData.getGender());
        if (updateData.getCondition() != null) existing.setCondition(updateData.getCondition());
        if (updateData.getPosition() != null) existing.setPosition(updateData.getPosition());
        if (updateData.getVariants() != null) {
            existing.setVariants(updateData.getVariants());
            if (inventoryService != null) {
                inventoryService.syncVariantsFromAdmin(existing.getId(), updateData.getVariants(), "admin");
            }
        }
        if (updateData.getTags() != null) existing.setTags(updateData.getTags());
        if (updateData.getSizeGuide() != null) existing.setSizeGuide(updateData.getSizeGuide());

        // Handle booleans (they might be passed in, so we update them)
        // Since we map directly, we just overwrite
        existing.setFeatured(updateData.isFeatured());
        existing.setActive(updateData.isActive());

        Product saved = productRepository.save(existing);
        if (inventoryService != null) {
            inventoryService.hydrateVariants(saved);
        }
        eventPublisher.publishEvent(new ProductChangedEvent(saved.getId(), false));
        return saved;
    }

    public void deleteProduct(String id) {
        Product existing = productRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Product not found"));
        productRepository.delete(existing);
        eventPublisher.publishEvent(new ProductChangedEvent(id, true));
    }

    public Product getProductById(String id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Product not found"));
        if (inventoryService != null) {
            inventoryService.hydrateVariants(product);
        }
        return product;
    }

    public Product getProductBySlug(String slug) {
        Product product = productRepository.findBySlug(slug)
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

        return productRepository.save(product);
    }

    private String generateSlug(String name) {
        String base = name.toLowerCase()
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-");
        return base + "-" + System.currentTimeMillis();
    }
}
