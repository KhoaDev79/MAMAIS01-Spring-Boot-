package com.mamais01.backend.common.outbox;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Giao sự kiện cho đúng bộ xử lý; lỗi ở 1 sự kiện không làm hỏng các sự kiện khác trong lô. */
class OutboxPublisherTest {

    private static OutboxEventEntity event(long id, String type) {
        OutboxEventEntity e = new OutboxEventEntity("PRODUCT", "p" + id, type, "{}");
        e.setId(id);
        return e;
    }

    @Test
    void thanhCongThiDone_loiThiFailed_khongCoBoXuLyThiFailed() throws Exception {
        OutboxService outbox = mock(OutboxService.class);
        OutboxHandler handler = mock(OutboxHandler.class);
        when(handler.eventType()).thenReturn("StockChanged");
        OutboxEventEntity ok = event(1, "StockChanged");
        OutboxEventEntity bad = event(2, "StockChanged");
        OutboxEventEntity unknown = event(3, "Khac");
        when(outbox.claim(anyInt())).thenReturn(List.of(ok, bad, unknown));
        doThrow(new IllegalStateException("MongoDB không phản hồi")).when(handler).handle(bad);

        new OutboxPublisher(outbox, List.of(handler)).publishBatch();

        verify(outbox).markDone(1L);
        verify(outbox).markFailed(eq(2L), contains("MongoDB không phản hồi"));
        verify(outbox).markFailed(eq(3L), contains("Không có bộ xử lý"));
        verify(outbox, never()).markDone(2L);
    }
}
