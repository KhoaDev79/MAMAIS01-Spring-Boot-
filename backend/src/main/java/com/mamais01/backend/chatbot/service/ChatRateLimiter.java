package com.mamais01.backend.chatbot.service;

import com.mamais01.backend.chatbot.config.ChatbotProperties;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Giới hạn số tin nhắn mỗi người (theo IP) để chống spam và tiết kiệm quota AI.
 *
 * Lưu trong bộ nhớ: đủ cho 1 server. Khi chạy nhiều server nên chuyển sang Redis (ví dụ Bucket4j + Redis).
 */
@Component
public class ChatRateLimiter {

    private static final long MINUTE_MS = 60_000L;
    private static final long DAY_MS = 24 * 60 * MINUTE_MS;

    private final ChatbotProperties props;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public ChatRateLimiter(ChatbotProperties props) {
        this.props = props;
    }

    /** Trả về thông báo lỗi nếu vượt giới hạn, rỗng nếu được phép. */
    public Optional<String> check(String clientKey) {
        long now = System.currentTimeMillis();
        Deque<Long> times = hits.computeIfAbsent(clientKey, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > DAY_MS) times.pollFirst();

            long lastMinute = times.stream().filter(t -> now - t < MINUTE_MS).count();
            if (lastMinute >= props.rateLimitPerMinute()) {
                return Optional.of("Bạn đang nhắn hơi nhanh, vui lòng đợi 1 phút rồi thử lại nhé!");
            }
            if (times.size() >= props.rateLimitPerDay()) {
                return Optional.of("Bạn đã dùng hết lượt chat hôm nay. Vui lòng liên hệ shop qua hotline/Messenger nhé!");
            }
            times.addLast(now);
            return Optional.empty();
        }
    }

    /** Dọn các IP không còn hoạt động để bộ nhớ không phình to. */
    @Scheduled(fixedDelay = 10 * MINUTE_MS)
    public void cleanup() {
        long now = System.currentTimeMillis();
        hits.entrySet().removeIf(e -> {
            synchronized (e.getValue()) {
                Long last = e.getValue().peekLast();
                return last == null || now - last > DAY_MS;
            }
        });
    }
}
