package com.mamais01.backend.common.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * Ghi và quản lý sự kiện outbox (B1).
 *
 * <p>{@link #enqueue} BẮT BUỘC chạy trong giao dịch của thay đổi dữ liệu (propagation MANDATORY): dữ liệu và sự kiện
 * cùng commit hoặc cùng rollback. Các hàm còn lại do {@link OutboxPublisher} gọi, mỗi hàm 1 giao dịch ngắn riêng.
 */
@Service
public class OutboxService {

    /** Sự kiện xử lý lỗi bao nhiêu lần thì ngừng tự thử (vẫn giữ trong bảng để người vận hành xem / chạy lại). */
    public static final int MAX_ATTEMPTS = 10;
    private static final Duration MAX_BACKOFF = Duration.ofMinutes(10);
    private static final Duration LEASE = Duration.ofMinutes(5);

    private final OutboxEventRepository events;
    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper json;

    public OutboxService(OutboxEventRepository events, NamedParameterJdbcTemplate jdbc, ObjectMapper json) {
        this.events = events;
        this.jdbc = jdbc;
        this.json = json;
    }

    /**
     * Ghi 1 sự kiện trong giao dịch hiện tại. Nếu đã có sự kiện cùng loại cho cùng đối tượng đang chờ → bỏ qua
     * (ví dụ 3 đơn cùng mua 1 sản phẩm trong 1 giây chỉ cần đồng bộ bản sao 1 lần, vì bộ xử lý đọc dữ liệu MỚI NHẤT).
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(String aggregateType, String aggregateId, String eventType, Map<String, ?> payload) {
        if (events.existsPending(aggregateType, aggregateId, eventType)) return;
        try {
            events.save(new OutboxEventEntity(aggregateType, aggregateId, eventType, json.writeValueAsString(payload)));
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Không ghi được nội dung sự kiện outbox", e);
        }
    }

    /**
     * Nhận tối đa {@code limit} sự kiện đến hạn. FOR UPDATE SKIP LOCKED → nhiều máy chủ chạy cùng lúc không nhận trùng;
     * sự kiện PROCESSING quá hạn thuê (máy chủ chết giữa chừng) được nhận lại.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public List<OutboxEventEntity> claim(int limit) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        List<Long> ids = jdbc.queryForList("""
                UPDATE outbox_events SET status = 'PROCESSING', attempts = attempts + 1, available_at = :now
                WHERE id IN (
                    SELECT id FROM outbox_events
                    WHERE (status IN ('PENDING', 'FAILED') AND available_at <= :now AND attempts < :maxAttempts)
                       OR (status = 'PROCESSING' AND available_at < :staleBefore)
                    ORDER BY id
                    LIMIT :limit
                    FOR UPDATE SKIP LOCKED)
                RETURNING id
                """, new MapSqlParameterSource()
                .addValue("now", Timestamp.from(now))
                .addValue("staleBefore", Timestamp.from(now.minus(LEASE)))
                .addValue("maxAttempts", MAX_ATTEMPTS)
                .addValue("limit", limit), Long.class);
        return ids.isEmpty() ? List.of() : events.findAllById(ids).stream()
                .sorted(java.util.Comparator.comparing(OutboxEventEntity::getId)).toList();
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markDone(Long id) {
        events.findById(id).ifPresent(e -> {
            e.setStatus(OutboxEventEntity.DONE);
            e.setProcessedAt(Instant.now());
            e.setLastError(null);
        });
    }

    /** Lỗi → chờ tăng dần (2, 4, 8... giây, tối đa 10 phút) rồi thử lại; quá {@link #MAX_ATTEMPTS} lần thì dừng. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailed(Long id, String error) {
        events.findById(id).ifPresent(e -> {
            e.setStatus(OutboxEventEntity.FAILED);
            e.setLastError(error == null ? "unknown" : error.length() > 2000 ? error.substring(0, 2000) : error);
            e.setAvailableAt(Instant.now().plus(backoff(e.getAttempts())));
        });
    }

    static Duration backoff(int attempts) {
        long seconds = 1L << Math.min(Math.max(attempts, 1), 20); // 2^attempts giây
        Duration d = Duration.ofSeconds(seconds);
        return d.compareTo(MAX_BACKOFF) > 0 ? MAX_BACKOFF : d;
    }

    @Transactional(readOnly = true)
    public Map<String, Long> stats() {
        return Map.of(
                OutboxEventEntity.PENDING, events.countByStatus(OutboxEventEntity.PENDING),
                OutboxEventEntity.PROCESSING, events.countByStatus(OutboxEventEntity.PROCESSING),
                OutboxEventEntity.FAILED, events.countByStatus(OutboxEventEntity.FAILED),
                OutboxEventEntity.DONE, events.countByStatus(OutboxEventEntity.DONE));
    }

    // ------------------------------------------------------------------ quản trị (7.3)

    /** Sự kiện chưa xong: chờ xử lý, đang xử lý, lỗi (đang tự thử lại hoặc đã hết lượt). Tối đa 200, mới nhất trước. */
    @Transactional(readOnly = true)
    public List<OutboxEventEntity> unfinished() {
        return events.findTop200ByStatusNotOrderByIdDesc(OutboxEventEntity.DONE);
    }

    /** Đã hết lượt tự thử lại → chỉ chạy lại khi admin bấm "Gửi lại". */
    public static boolean gaveUp(OutboxEventEntity e) {
        return OutboxEventEntity.FAILED.equals(e.getStatus()) && e.getAttempts() >= MAX_ATTEMPTS;
    }

    /**
     * Admin gửi lại 1 sự kiện lỗi (sau khi đã sửa nguyên nhân, ví dụ mật khẩu Gmail): về hàng chờ, đếm lượt lại từ 0,
     * xử lý ngay ở lượt chạy kế tiếp (~2 giây). Sự kiện không ở trạng thái lỗi → false (không làm gì).
     */
    @Transactional
    public boolean retry(Long id) {
        return events.findById(id).filter(e -> OutboxEventEntity.FAILED.equals(e.getStatus())).map(e -> {
            e.setStatus(OutboxEventEntity.PENDING);
            e.setAttempts(0);
            e.setAvailableAt(Instant.now());
            return true;
        }).orElse(false);
    }

    /** Gửi lại TẤT CẢ sự kiện lỗi. Trả số sự kiện đã đưa về hàng chờ. */
    @Transactional
    public int retryAllFailed() {
        return events.requeueAllFailed(Instant.now());
    }

    /** Dọn sự kiện đã xong quá 7 ngày. */
    @Transactional
    public int purgeDone() {
        return events.deleteDoneBefore(Instant.now().minus(Duration.ofDays(7)));
    }
}
