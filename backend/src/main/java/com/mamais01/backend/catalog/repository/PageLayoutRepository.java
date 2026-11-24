package com.mamais01.backend.catalog.repository;

import com.mamais01.backend.catalog.document.PageLayout;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface PageLayoutRepository extends MongoRepository<PageLayout, String> {
}
