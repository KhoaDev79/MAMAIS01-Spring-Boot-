package com.mamais01.backend.common.outbox;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

/** Truy cập bảng outbox_events. Chỉ {@link OutboxService} dùng. */
public interface OutboxEventRepository extends JpaRepository<OutboxEventEntity, Long> {

    /** Đã có sự kiện CHƯA xử lý cho cùng đối tượng + loại → không ghi trùng (gộp nhiều lần thay đổi thành 1 lần đồng bộ). */
    @Query("select count(e) > 0 from OutboxEventEntity e where e.aggregateType = :type and e.aggregateId = :id "
            + "and e.eventType = :eventType and e.status = 'PENDING'")
    boolean existsPending(@Param("type") String aggregateType, @Param("id") String aggregateId,
                          @Param("eventType") String eventType);

    long countByStatus(String status);

    /** Dọn sự kiện đã xử lý xong quá lâu (giữ bảng gọn). */
    @Modifying
    @Query("delete from OutboxEventEntity e where e.status = 'DONE' and e.processedAt < :before")
    int deleteDoneBefore(@Param("before") Instant before);
}
