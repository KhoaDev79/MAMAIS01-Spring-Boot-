package com.mamais01.backend.repository;

import com.mamais01.backend.model.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

public class ProductRepositoryCustomImpl implements ProductRepositoryCustom {

    private final MongoTemplate mongoTemplate;

    public ProductRepositoryCustomImpl(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public Page<Product> findProductsWithFilters(
            String search,
            List<String> categories,
            List<String> genders,
            List<String> conditions,
            String availability,
            Double minPrice,
            Double maxPrice,
            List<String> sizes,
            Boolean isFeatured,
            Boolean isAdmin,
            Pageable pageable) {
        return findProductsWithFilters(search, null, categories, genders, conditions, availability, minPrice, maxPrice,
                sizes, isFeatured, isAdmin, pageable);
    }

    @Override
    public Page<Product> findProductsWithFilters(
            String search,
            List<String> semanticIds,
            List<String> categories,
            List<String> genders,
            List<String> conditions,
            String availability,
            Double minPrice,
            Double maxPrice,
            List<String> sizes,
            Boolean isFeatured,
            Boolean isAdmin,
            Pageable pageable) {
        return findProductsWithFilters(search, semanticIds, null, categories, genders, conditions, availability, minPrice,
                maxPrice, sizes, isFeatured, isAdmin, pageable);
    }

    @Override
    public Page<Product> findProductsWithFilters(
            String search,
            List<String> semanticIds,
            String collectionId,
            List<String> categories,
            List<String> genders,
            List<String> conditions,
            String availability,
            Double minPrice,
            Double maxPrice,
            List<String> sizes,
            Boolean isFeatured,
            Boolean isAdmin,
            Pageable pageable) {

        Query query = new Query();
        query.addCriteria(Criteria.where("deletedAt").is(null)); // xóa mềm (7.2): không hiện ở đâu, kể cả trang quản trị
        if (collectionId != null && !collectionId.isBlank()) {
            query.addCriteria(Criteria.where("collectionIds").is(collectionId.trim())); // sản phẩm thuộc bộ sưu tập
        }

        if (isAdmin == null || !isAdmin) {
            query.addCriteria(Criteria.where("isActive").is(true));
        }

        if (search != null && !search.trim().isEmpty()) {
            // Chữ khách gõ được coi là chữ thường, không phải biểu thức regex (gõ "(" hay "*" không còn lỗi 500)
            String literal = Pattern.quote(search.trim());
            List<Criteria> any = new ArrayList<>(List.of(
                    Criteria.where("name").regex(literal, "i"),
                    Criteria.where("description").regex(literal, "i"),
                    Criteria.where("tags").regex(literal, "i")));
            if (semanticIds != null && !semanticIds.isEmpty()) any.add(Criteria.where("id").in(semanticIds));
            query.addCriteria(new Criteria().orOperator(any.toArray(Criteria[]::new)));
        }

        if (categories != null && !categories.isEmpty()) {
            query.addCriteria(Criteria.where("category").in(categories));
        }

        if (genders != null && !genders.isEmpty()) {
            // Include 'all' alongside specific genders to match the Node.js logic
            List<String> genderQuery = new java.util.ArrayList<>(genders);
            if (!genderQuery.contains("all")) {
                genderQuery.add("all");
            }
            query.addCriteria(Criteria.where("gender").in(genderQuery));
        }

        if (conditions != null && !conditions.isEmpty()) {
            query.addCriteria(Criteria.where("condition").in(conditions));
        }

        boolean hasSizes = sizes != null && !sizes.isEmpty();
        boolean inStockOnly = false;
        if (availability != null && !availability.isEmpty()) {
            boolean inStock = availability.contains("in-stock");
            boolean outOfStock = availability.contains("out-of-stock");

            if (inStock && !outOfStock) {
                inStockOnly = true;
                if (hasSizes) {
                    // "Size M + còn hàng" phải đúng trên CÙNG 1 size: size M còn hàng.
                    // (Trước đây 2 điều kiện tách rời → sản phẩm hết size M nhưng còn size S vẫn hiện.)
                    query.addCriteria(Criteria.where("variants").elemMatch(
                            Criteria.where("size").in(sizes).and("stock").gt(0)));
                } else {
                    query.addCriteria(Criteria.where("variants.stock").gt(0));
                }
            } else if (outOfStock && !inStock) {
                query.addCriteria(Criteria.where("variants.stock").not().gt(0));
            }
        }

        if (isFeatured != null && isFeatured) {
            query.addCriteria(Criteria.where("isFeatured").is(true));
        }

        if (minPrice != null || maxPrice != null) {
            Criteria priceCriteria = Criteria.where("price");
            if (minPrice != null) priceCriteria.gte(minPrice);
            if (maxPrice != null) priceCriteria.lte(maxPrice);
            query.addCriteria(priceCriteria);
        }

        if (hasSizes && !inStockOnly) {
            query.addCriteria(Criteria.where("variants.size").in(sizes));
        }

        long count = mongoTemplate.count(query, Product.class);

        query.with(pageable);
        List<Product> products = mongoTemplate.find(query, Product.class);

        return new PageImpl<>(products, pageable, count);
    }
}
