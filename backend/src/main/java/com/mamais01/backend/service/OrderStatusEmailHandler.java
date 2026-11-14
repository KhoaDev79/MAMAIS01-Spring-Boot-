package com.mamais01.backend.service;

import com.mamais01.backend.common.outbox.OutboxEventEntity;
import com.mamais01.backend.common.outbox.OutboxHandler;
import org.springframework.stereotype.Component;

/** Job nền outbox: {@link OrderNotifier#sendStatusUpdate} cho sự kiện "{@value OrderNotifier#STATUS_UPDATE}". */
@Component
class OrderStatusEmailHandler implements OutboxHandler {

    private final OrderNotifier notifier;

    OrderStatusEmailHandler(OrderNotifier notifier) {
        this.notifier = notifier;
    }

    @Override
    public String eventType() {
        return OrderNotifier.STATUS_UPDATE;
    }

    @Override
    public void handle(OutboxEventEntity event) throws Exception {
        notifier.sendStatusUpdate(event.getAggregateId());
    }
}
