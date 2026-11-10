package com.mamais01.backend.chatbot.controller;

import com.mamais01.backend.chatbot.dto.ChatEvent;
import com.mamais01.backend.chatbot.dto.ChatRequest;
import com.mamais01.backend.chatbot.service.ChatRateLimiter;
import com.mamais01.backend.chatbot.service.ChatbotService;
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
import reactor.core.publisher.Flux;

import java.util.Map;
import java.util.Optional;

/**
 * POST /api/chat — chatbot AI.
 *
 * Không bắt buộc đăng nhập. Nếu request có JWT hợp lệ, JwtAuthFilter đã gắn User
 * và chatbot có thể tra "đơn hàng của tôi".
 *
 * Trả về stream NDJSON (mỗi dòng 1 JSON, xem ChatEvent):
 *   {"type":"text","text":"..."} | {"type":"products",...} | {"type":"orders",...} | {"type":"contact"} | {"type":"error",...}
 */
@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private static final MediaType NDJSON = MediaType.parseMediaType("application/x-ndjson;charset=UTF-8");

    private final ChatbotService chatbotService;
    private final ChatRateLimiter rateLimiter;

    public ChatController(ChatbotService chatbotService, ChatRateLimiter rateLimiter) {
        this.chatbotService = chatbotService;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping
    public ResponseEntity<?> chat(@RequestBody ChatRequest request,
                                  @AuthenticationPrincipal User currentUser,
                                  HttpServletRequest httpRequest) {
        if (!chatbotService.isEnabled()) {
            return error(HttpStatus.SERVICE_UNAVAILABLE, "Chatbot chưa được cấu hình. Vui lòng liên hệ shop qua hotline/Messenger.");
        }

        Optional<String> limited = rateLimiter.check(clientKey(httpRequest));
        if (limited.isPresent()) {
            return error(HttpStatus.TOO_MANY_REQUESTS, limited.get());
        }

        String invalid = chatbotService.validate(request);
        if (invalid != null) {
            return error(HttpStatus.BAD_REQUEST, invalid);
        }

        Flux<ChatEvent> events = chatbotService.chat(request, currentUser);
        return ResponseEntity.ok()
                .contentType(NDJSON)
                .header("Cache-Control", "no-cache")
                .header("X-Accel-Buffering", "no") // tắt buffer của Nginx (nếu có) để stream chạy mượt
                .body(events);
    }

    private static ResponseEntity<Map<String, String>> error(HttpStatus status, String message) {
        // Frontend đọc field "error"
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON).body(Map.of("error", message));
    }

    private static String clientKey(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) return forwarded.split(",")[0].trim();
        return request.getRemoteAddr();
    }
}
