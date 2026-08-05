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
}
