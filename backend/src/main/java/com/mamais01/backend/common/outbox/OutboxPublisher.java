package com.mamais01.backend.common.outbox;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Chạy nền: định kỳ nhận sự kiện outbox và giao cho {@link OutboxHandler} đúng loại.
 * Thành công → DONE; lỗi → FAILED + thử lại sau (chờ tăng dần). Tắt được bằng {@code outbox.publisher.enabled=false}.
 */
@Component
@ConditionalOnProperty(name = "outbox.publisher.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxPublisher {

    private static final Logger log = LoggerFactory.getLogger(OutboxPublisher.class);
    private static final int BATCH = 50;

    private final OutboxService outbox;
    private final Map<String, OutboxHandler> handlers;

    public OutboxPublisher(OutboxService outbox, List<OutboxHandler> handlers) {
        this.outbox = outbox;
        this.handlers = handlers.stream().collect(Collectors.toMap(OutboxHandler::eventType, Function.identity()));
    }

    @Scheduled(fixedDelayString = "${outbox.publisher.interval-ms:2000}", initialDelayString = "${outbox.publisher.initial-delay-ms:5000}")
    public void publishPending() {
        try {
            int processed;
            do {
                processed = publishBatch();
            } while (processed == BATCH); // còn nhiều thì xử lý tiếp ngay
        } catch (Exception e) {
            // Lỗi hạ tầng (mất kết nối PostgreSQL...): lần chạy sau thử lại, không làm chết luồng lập lịch
            log.warn("Outbox: không nhận được sự kiện ({})", e.getMessage());
        }
    }

    /** Xử lý 1 lô; trả về số sự kiện đã nhận. Dùng trực tiếp trong test. */
    public int publishBatch() {
        List<OutboxEventEntity> batch = outbox.claim(BATCH);
        for (OutboxEventEntity e : batch) {
            OutboxHandler handler = handlers.get(e.getEventType());
            if (handler == null) {
                outbox.markFailed(e.getId(), "Không có bộ xử lý cho loại sự kiện " + e.getEventType());
                continue;
            }
            try {
                handler.handle(e);
                outbox.markDone(e.getId());
            } catch (Exception ex) {
                log.warn("Outbox: xử lý sự kiện #{} ({} {}) lỗi lần {}: {}", e.getId(), e.getEventType(), e.getAggregateId(),
                        e.getAttempts(), ex.getMessage());
                outbox.markFailed(e.getId(), ex.getClass().getSimpleName() + ": " + ex.getMessage());
            }
        }
        return batch.size();
    }

    /** Dọn sự kiện cũ đã xong mỗi ngày lúc 3 giờ sáng (giờ Việt Nam). */
    @Scheduled(cron = "0 0 3 * * *", zone = "Asia/Ho_Chi_Minh")
    public void purge() {
        int removed = outbox.purgeDone();
        if (removed > 0) log.info("Outbox: dọn {} sự kiện đã xử lý quá 7 ngày", removed);
    }
}
