package com.mamais01.backend.common.outbox;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

/** Truy cập bảng outbox_events. Chỉ {@link OutboxService} dùng. */
public interface OutboxEventRepository extends JpaRepository<OutboxEventEntity, Long> {

    /** Đã có sự kiện CHƯA xử lý cho cùng đối tượng + loại → không ghi trùng (gộp nhiều lần thay đổi thành 1 lần đồng bộ). */
    @Query("select count(e) > 0 from OutboxEventEntity e where e.aggregateType = :type and e.aggregateId = :id "
            + "and e.eventType = :eventType and e.status = 'PENDING'")
    boolean existsPending(@Param("type") String aggregateType, @Param("id") String aggregateId,
                          @Param("eventType") String eventType);

    long countByStatus(String status);

    /** Sự kiện chưa xong (chờ / đang xử lý / lỗi), mới nhất trước — trang quản trị (7.3). */
    List<OutboxEventEntity> findTop200ByStatusNotOrderByIdDesc(String status);

    /** Đưa MỌI sự kiện lỗi (kể cả đã hết lượt thử) về hàng chờ, xử lý ngay. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update OutboxEventEntity e set e.status = 'PENDING', e.attempts = 0, e.availableAt = :now where e.status = 'FAILED'")
    int requeueAllFailed(@Param("now") Instant now);

    /** Dọn sự kiện đã xử lý xong quá lâu (giữ bảng gọn). */
    @Modifying
    @Query("delete from OutboxEventEntity e where e.status = 'DONE' and e.processedAt < :before")
    int deleteDoneBefore(@Param("before") Instant before);
}
