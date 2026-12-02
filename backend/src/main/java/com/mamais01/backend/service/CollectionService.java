package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Collection;
import com.mamais01.backend.repository.CollectionRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CollectionService {

    private final CollectionRepository collectionRepository;

    private final org.springframework.context.ApplicationEventPublisher events;

    @org.springframework.beans.factory.annotation.Autowired
    public CollectionService(CollectionRepository collectionRepository,
                             org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
        this.collectionRepository = collectionRepository;
    }

    public List<Collection> getAllCollections(boolean isAdmin) {
        if (isAdmin) {
            return collectionRepository.findByDeletedAtIsNullOrderByPositionAsc();
        } else {
            return collectionRepository.findByIsActiveTrueAndDeletedAtIsNullOrderByPositionAsc();
        }
    }

    public Collection createCollection(Collection collection) {
        if (collection.getTitle() == null || collection.getImageUrl() == null) {
            throw ApiException.badRequest("Vui lòng cung cấp tiêu đề và ảnh collection");
        }
        Collection saved = collectionRepository.save(collection);
        changed("tạo bộ sưu tập");
        return saved;
    }

    /** Cập nhật đầy đủ (mọi trường của updateData đều được coi là gửi lên). */
    public Collection updateCollection(String id, Collection updateData) {
        return updateCollection(id, updateData, null);
    }

    /**
     * Chỉ đổi trạng thái ẩn / hiện khi request có gửi ({@code isActive} hoặc {@code active}); {@code provided} = null → mọi
     * trường. Trước đây form sửa (không gửi trường này) làm bộ sưu tập đang ẩn tự hiện lại.
     */
    public Collection updateCollection(String id, Collection updateData, java.util.Set<String> provided) {
        Collection existing = collectionRepository.findById(id).filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> ApiException.notFound("Collection not found"));

        if (updateData.getTitle() != null) existing.setTitle(updateData.getTitle());
        if (updateData.getImageUrl() != null) existing.setImageUrl(updateData.getImageUrl());
        if (updateData.getLink() != null) existing.setLink(updateData.getLink());
        if (updateData.getPosition() != null) existing.setPosition(updateData.getPosition());

        if (provided == null || provided.contains("isActive") || provided.contains("active")) {
            existing.setActive(updateData.isActive());
        }

        Collection saved = collectionRepository.save(existing);
        changed("sửa bộ sưu tập");
        return saved;
    }

    /** Xóa MỀM (B5): ẩn khỏi trang chủ và trang quản trị, vẫn còn trong CSDL để khôi phục. */
    public void deleteCollection(String id) {
        Collection existing = collectionRepository.findById(id).filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> ApiException.notFound("Collection not found"));
        existing.setDeletedAt(java.time.Instant.now());
        existing.setActive(false);
        collectionRepository.save(existing);
        changed("xóa bộ sưu tập");
    }

    /** Bộ sưu tập hiển thị trên trang chủ → bỏ cache cửa hàng (6.1). */
    private void changed(String reason) {
        events.publishEvent(new com.mamais01.backend.event.CatalogChangedEvent(reason));
    }
}
