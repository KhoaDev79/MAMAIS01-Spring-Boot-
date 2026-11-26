package com.mamais01.backend.repository;

import com.mamais01.backend.model.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

public interface ProductRepositoryCustom {
    Page<Product> findProductsWithFilters(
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
            Pageable pageable
    );

    /**
     * Như trên, thêm {@code semanticIds}: id sản phẩm khớp THEO Ý NGHĨA (Vector DB). Khi có từ khóa, sản phẩm được lấy nếu
     * khớp chữ (tên / mô tả / tags) HOẶC nằm trong danh sách này; các bộ lọc khác vẫn áp như thường.
     */
    Page<Product> findProductsWithFilters(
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
            Pageable pageable
    );

    /** Như trên, thêm {@code collectionId}: chỉ lấy sản phẩm thuộc bộ sưu tập này (null = không lọc). */
    Page<Product> findProductsWithFilters(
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
            Pageable pageable
    );

    /** Như trên, thêm {@code onlyIds}: chỉ lấy sản phẩm có id trong danh sách (vd thuộc 1 chương trình khuyến mãi); null = không lọc. */
    Page<Product> findProductsWithFilters(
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
            Pageable pageable
    );
}
