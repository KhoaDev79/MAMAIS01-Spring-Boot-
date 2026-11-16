package com.mamais01.backend.catalog.repository;

import com.mamais01.backend.catalog.document.SiteImage;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface SiteImageRepository extends MongoRepository<SiteImage, String> {
}
