package com.mamais01.backend.catalog.repository;

import com.mamais01.backend.catalog.document.ShopLayout;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface ShopLayoutRepository extends MongoRepository<ShopLayout, String> {
}
