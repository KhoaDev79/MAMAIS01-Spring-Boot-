package com.mamais01.backend.tracking;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mamais01.backend.model.User;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * POST /api/events — nhận sự kiện tracking từ giao diện (không bắt buộc đăng nhập).
 *
 * Nhận cả "text/plain" vì khi khách đóng tab, trình duyệt gửi bằng navigator.sendBeacon
 * (dạng text/plain để không cần preflight CORS). Body: {"events":[{...}, ...]}
 */
@RestController
@RequestMapping("/api/events")
public class TrackingController {

    private static final int MAX_BODY_CHARS = 64_000;
    private static final int MAX_REQUESTS_PER_MINUTE = 60;

    private final TrackingService trackingService;
    private final ObjectMapper objectMapper;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    public TrackingController(TrackingService trackingService, ObjectMapper objectMapper) {
        this.trackingService = trackingService;
        this.objectMapper = objectMapper;
    }

    @PostMapping(consumes = {MediaType.APPLICATION_JSON_VALUE, MediaType.TEXT_PLAIN_VALUE})
    public ResponseEntity<Void> collect(@RequestBody String body,
                                        @AuthenticationPrincipal User currentUser,
                                        HttpServletRequest request) {
        if (body == null || body.length() > MAX_BODY_CHARS) return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).build();
        if (isRateLimited(clientKey(request))) return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).build();
        try {
            JsonNode root = objectMapper.readTree(body);
            trackingService.saveClientEvents(root.path("events"), currentUser == null ? null : currentUser.getId());
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.accepted().build();
    }

    private boolean isRateLimited(String key) {
        long now = System.currentTimeMillis();
        Deque<Long> times = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && now - times.peekFirst() > 60_000) times.pollFirst();
            if (times.size() >= MAX_REQUESTS_PER_MINUTE) return true;
            times.addLast(now);
        }
        if (hits.size() > 10_000) hits.entrySet().removeIf(e -> e.getValue().isEmpty()); // tránh phình bộ nhớ
        return false;
    }

    private static String clientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) return forwarded.split(",")[0].trim();
        return request.getRemoteAddr();
    }
}
