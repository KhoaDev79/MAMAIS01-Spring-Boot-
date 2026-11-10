package com.mamais01.backend.chatbot.controller;

import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Quản trị kho tri thức chatbot (chỉ ADMIN — /api/admin/** đã được bảo vệ trong SecurityConfig).
 */
@RestController
@RequestMapping("/api/admin/chatbot/knowledge")
public class AdminChatbotController {

    private final KnowledgeBaseService knowledgeBase;

    public AdminChatbotController(KnowledgeBaseService knowledgeBase) {
        this.knowledgeBase = knowledgeBase;
    }

    /** Trạng thái Vector Database: READY / INITIALIZING / ERROR / DISABLED, số document, lần đồng bộ gần nhất. */
    @GetMapping
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(knowledgeBase.statusInfo());
    }

    /** Đồng bộ lại ngay (chỉ tạo embedding cho nội dung đã thay đổi). */
    @PostMapping("/sync")
    public ResponseEntity<Map<String, Object>> sync() {
        if (!knowledgeBase.isEnabled()) {
            return ResponseEntity.ok(knowledgeBase.statusInfo());
        }
        return ResponseEntity.ok(Map.of("result", knowledgeBase.syncAll(), "status", knowledgeBase.statusInfo()));
    }
}
