package com.mamais01.backend.common.outbox;

/**
 * Bộ xử lý 1 loại sự kiện outbox (module nghiệp vụ cài đặt, ví dụ inventory đồng bộ bản sao MongoDB).
 * Phải chạy lại nhiều lần vẫn an toàn (idempotent): sự kiện có thể được giao hơn 1 lần khi thử lại.
 * Ném lỗi → sự kiện được thử lại sau (chờ tăng dần).
 */
public interface OutboxHandler {

    /** Loại sự kiện xử lý, ví dụ "StockChanged". */
    String eventType();

    void handle(OutboxEventEntity event) throws Exception;
}
