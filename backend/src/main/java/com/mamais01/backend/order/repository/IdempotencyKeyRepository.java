package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.IdempotencyKeyEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

/** Khóa chống tạo đơn trùng. Nội bộ module order. */
public interface IdempotencyKeyRepository extends JpaRepository<IdempotencyKeyEntity, String> {

    /** Dọn khóa đã hết hạn (chỉ mục ix_idempotency_keys_expires). */
    @Modifying
    @Query("delete from IdempotencyKeyEntity k where k.expiresAt < :now")
    int deleteExpired(@Param("now") Instant now);
}
