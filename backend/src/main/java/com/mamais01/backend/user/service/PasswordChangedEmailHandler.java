package com.mamais01.backend.user.service;

import com.mamais01.backend.common.outbox.OutboxEventEntity;
import com.mamais01.backend.common.outbox.OutboxHandler;
import com.mamais01.backend.user.repository.UserJpaRepository;
import org.springframework.stereotype.Component;

/** Job nền outbox: email "mật khẩu vừa được thay đổi" (có thử lại khi máy chủ mail lỗi). */
@Component
class PasswordChangedEmailHandler implements OutboxHandler {

    private final UserJpaRepository users;
    private final PasswordResetMailer mailer;

    PasswordChangedEmailHandler(UserJpaRepository users, PasswordResetMailer mailer) {
        this.users = users;
        this.mailer = mailer;
    }

    @Override
    public String eventType() {
        return PasswordResetService.CHANGED_EVENT;
    }

    @Override
    public void handle(OutboxEventEntity event) throws Exception {
        var user = users.findById(event.getAggregateId()).orElse(null);
        if (user == null) return; // tài khoản đã bị xóa
        mailer.sendChanged(user.getEmail(), user.getName());
    }
}
