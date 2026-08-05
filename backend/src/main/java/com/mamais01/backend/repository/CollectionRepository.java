package com.mamais01.backend.repository;

import com.mamais01.backend.model.Collection;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface CollectionRepository extends MongoRepository<Collection, String> {
    List<Collection> findByIsActiveTrueOrderByPositionAsc();
    List<Collection> findAllByOrderByPositionAsc();
}
