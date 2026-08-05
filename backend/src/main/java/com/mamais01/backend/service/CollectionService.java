package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Collection;
import com.mamais01.backend.repository.CollectionRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CollectionService {

    private final CollectionRepository collectionRepository;

    public CollectionService(CollectionRepository collectionRepository) {
        this.collectionRepository = collectionRepository;
    }

    public List<Collection> getAllCollections(boolean isAdmin) {
        if (isAdmin) {
            return collectionRepository.findAllByOrderByPositionAsc();
        } else {
            return collectionRepository.findByIsActiveTrueOrderByPositionAsc();
        }
    }

    public Collection createCollection(Collection collection) {
        if (collection.getTitle() == null || collection.getImageUrl() == null) {
            throw ApiException.badRequest("Vui lòng cung cấp tiêu đề và ảnh collection");
        }
        return collectionRepository.save(collection);
    }

    public Collection updateCollection(String id, Collection updateData) {
        Collection existing = collectionRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Collection not found"));

        if (updateData.getTitle() != null) existing.setTitle(updateData.getTitle());
        if (updateData.getImageUrl() != null) existing.setImageUrl(updateData.getImageUrl());
        if (updateData.getLink() != null) existing.setLink(updateData.getLink());
        if (updateData.getPosition() != null) existing.setPosition(updateData.getPosition());

        existing.setActive(updateData.isActive());

        return collectionRepository.save(existing);
    }

    public void deleteCollection(String id) {
        Collection existing = collectionRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Collection not found"));
        collectionRepository.delete(existing);
    }
}
