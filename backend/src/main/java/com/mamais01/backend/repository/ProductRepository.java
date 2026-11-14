package com.mamais01.backend.repository;

import com.mamais01.backend.model.Product;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface ProductRepository extends MongoRepository<Product, String>, ProductRepositoryCustom {
    Optional<Product> findBySlug(String slug);

    /** Số sản phẩm chưa bị xóa mềm (thẻ "Products" trên Dashboard). */
    long countByDeletedAtIsNull();
}
