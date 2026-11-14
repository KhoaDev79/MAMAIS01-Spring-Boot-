package com.mamais01.backend.chatbot.service;

import com.mamais01.backend.chatbot.config.ChatbotProperties;
import com.mamais01.backend.common.ratelimit.RateLimiter;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Giới hạn số tin nhắn chatbot mỗi khách (theo IP) để chống spam và tiết kiệm quota AI: mặc định 10 tin / phút,
 * 150 tin / ngày (giờ VN). Từ task 6.2 đếm trên Redis (dùng chung mọi máy chủ, không mất khi khởi động lại);
 * Redis lỗi → tạm đếm trong bộ nhớ.
 */
@Component
public class ChatRateLimiter {

    private final ChatbotProperties props;
    private final RateLimiter limiter;

    public ChatRateLimiter(ChatbotProperties props, RateLimiter limiter) {
        this.props = props;
        this.limiter = limiter;
    }

    /** Trả về thông báo lỗi nếu vượt giới hạn, rỗng nếu được phép (lần bị từ chối không bị trừ lượt). */
    public Optional<String> check(String clientKey) {
        RateLimiter.Decision d = limiter.check("chat", clientKey, List.of(
                new RateLimiter.Limit("minute", Duration.ofMinutes(1), props.rateLimitPerMinute()),
                new RateLimiter.Limit("day", Duration.ofDays(1), props.rateLimitPerDay())));
        if (d.allowed()) return Optional.empty();
        return Optional.of("minute".equals(d.exceeded())
                ? "Bạn đang nhắn hơi nhanh, vui lòng đợi 1 phút rồi thử lại nhé!"
                : "Bạn đã dùng hết lượt chat hôm nay. Vui lòng liên hệ shop qua hotline/Messenger nhé!");
    }
}
