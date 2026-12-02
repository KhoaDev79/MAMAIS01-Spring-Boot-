package com.mamais01.backend.repository;

import com.mamais01.backend.model.Product;
import org.bson.Document;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.aggregation.AggregationOperation;
import org.springframework.data.mongodb.core.aggregation.TypedAggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

import java.util.ArrayList;
import java.util.List;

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
        return findProductsWithFilters(search, semanticIds, collectionId, null, categories, genders, conditions, availability,
                minPrice, maxPrice, sizes, isFeatured, isAdmin, pageable);
    }

    @Override
    public Page<Product> findProductsWithFilters(
            String search,
            List<String> semanticIds,
            String collectionId,
            java.util.Collection<String> onlyIds,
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
        if (onlyIds != null) {
            query.addCriteria(Criteria.where("id").in(onlyIds)); // vd sản phẩm thuộc 1 chương trình khuyến mãi
        }

        if (isAdmin == null || !isAdmin) {
            query.addCriteria(Criteria.where("isActive").is(true));
        }

        if (search != null && !search.trim().isEmpty()) {
            // Chữ khách gõ được coi là chữ thường, không phải biểu thức regex (gõ "(" hay "*" không còn lỗi 500);
            // không phân biệt dấu: "ao thun" khớp "Áo thun", "dam" khớp "Đầm"
            String literal = com.mamais01.backend.common.text.VietnameseText.accentInsensitiveRegex(search);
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

        // Trang quản trị: giữ đúng thứ tự admin sắp (vị trí hiển thị), kể cả món hết hàng
        if (Boolean.TRUE.equals(isAdmin)) {
            query.with(pageable);
            return new PageImpl<>(mongoTemplate.find(query, Product.class), pageable, count);
        }

        // Cửa hàng: món còn hàng lên trước, món hết hàng (mọi size đều 0) dồn về cuối; trong mỗi nhóm giữ cách sắp khách chọn
        List<Product> products = mongoTemplate.aggregate(inStockFirst(query, pageable), Product.class).getMappedResults();
        return new PageImpl<>(products, pageable, count);
    }

    /** Trường tạm (true = còn ít nhất 1 biến thể có tồn kho > 0) — chỉ dùng để sắp xếp, bỏ đi trước khi trả về. */
    private static final String IN_STOCK = "_inStock";

    /**
     * Pipeline: lọc như {@code query} → tính {@value #IN_STOCK} từ bản sao tồn kho {@code variants.stock} → sắp xếp
     * (còn hàng trước, rồi theo {@code pageable}) → phân trang. Tên trường được ánh xạ theo {@link Product}
     * (vd {@code id} → {@code _id}) như khi dùng {@code mongoTemplate.find}.
     */
    static TypedAggregation<Product> inStockFirst(Query query, Pageable pageable) {
        Document inStock = new Document("$anyElementTrue", List.of(new Document("$map", new Document()
                .append("input", new Document("$ifNull", List.of("$variants", List.of())))
                .append("as", "v")
                .append("in", new Document("$gt", List.of("$$v.stock", 0))))));

        Document sort = new Document(IN_STOCK, -1);
        for (Sort.Order o : pageable.getSort()) sort.append(o.getProperty(), o.isAscending() ? 1 : -1);
        sort.putIfAbsent("_id", 1); // thứ tự ổn định giữa các trang

        List<AggregationOperation> ops = new ArrayList<>();
        ops.add(ctx -> new Document("$match", ctx.getMappedObject(query.getQueryObject())));
        ops.add(ctx -> new Document("$addFields", new Document(IN_STOCK, inStock)));
        ops.add(ctx -> new Document("$sort", ctx.getMappedObject(sort)));
        if (pageable.isPaged()) {
            ops.add(Aggregation.skip(pageable.getOffset()));
            ops.add(Aggregation.limit(pageable.getPageSize()));
        }
        ops.add(ctx -> new Document("$project", new Document(IN_STOCK, 0)));
        return Aggregation.newAggregation(Product.class, ops);
    }
}
