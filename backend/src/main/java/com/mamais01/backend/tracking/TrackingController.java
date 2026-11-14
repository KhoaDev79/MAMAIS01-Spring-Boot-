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
    private final com.mamais01.backend.common.ratelimit.RateLimiter limiter;
    private final com.mamais01.backend.common.web.ClientIp clientIp;

    public TrackingController(TrackingService trackingService, ObjectMapper objectMapper,
                              com.mamais01.backend.common.ratelimit.RateLimiter limiter,
                              com.mamais01.backend.common.web.ClientIp clientIp) {
        this.trackingService = trackingService;
        this.objectMapper = objectMapper;
        this.limiter = limiter;
        this.clientIp = clientIp;
    }

    @PostMapping(consumes = {MediaType.APPLICATION_JSON_VALUE, MediaType.TEXT_PLAIN_VALUE})
    public ResponseEntity<Void> collect(@RequestBody String body,
                                        @AuthenticationPrincipal User currentUser,
                                        HttpServletRequest request) {
        if (body == null || body.length() > MAX_BODY_CHARS) return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).build();
        if (isRateLimited(clientIp.of(request))) return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).build();
        try {
            JsonNode root = objectMapper.readTree(body);
            trackingService.saveClientEvents(root.path("events"), currentUser == null ? null : currentUser.getId());
        } catch (Exception e) {
            return ResponseEntity.badRequest().build();
        }
        return ResponseEntity.accepted().build();
    }

    /** Tối đa 60 lần gửi / phút / IP, đếm trên Redis (6.2; Redis lỗi → tạm đếm trong bộ nhớ). */
    private boolean isRateLimited(String key) {
        return !limiter.check("events", key, java.util.List.of(
                new com.mamais01.backend.common.ratelimit.RateLimiter.Limit("minute", java.time.Duration.ofMinutes(1),
                        MAX_REQUESTS_PER_MINUTE))).allowed();
    }
}
