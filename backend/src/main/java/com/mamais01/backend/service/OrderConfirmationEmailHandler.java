package com.mamais01.backend.service;

import com.mamais01.backend.common.outbox.OutboxEventEntity;
import com.mamais01.backend.common.outbox.OutboxHandler;
import org.springframework.stereotype.Component;

/** Job nền outbox: {@link OrderNotifier#sendConfirmation} cho sự kiện "{@value OrderNotifier#CONFIRMATION}". */
@Component
class OrderConfirmationEmailHandler implements OutboxHandler {

    private final OrderNotifier notifier;

    OrderConfirmationEmailHandler(OrderNotifier notifier) {
        this.notifier = notifier;
    }

    @Override
    public String eventType() {
        return OrderNotifier.CONFIRMATION;
    }

    @Override
    public void handle(OutboxEventEntity event) throws Exception {
        notifier.sendConfirmation(event.getAggregateId());
    }
}
