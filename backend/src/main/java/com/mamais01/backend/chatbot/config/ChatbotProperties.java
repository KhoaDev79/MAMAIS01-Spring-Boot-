package com.mamais01.backend.chatbot.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Cấu hình chatbot (prefix "chatbot" trong application.yml).
 *
 * @param models            danh sách model theo thứ tự ưu tiên: model chính, rồi các model dự phòng
 * @param timeoutSeconds    thời gian chờ tối đa giữa 2 phần dữ liệu từ AI trước khi coi là treo
 * @param maxHistory        số tin nhắn gần nhất gửi cho AI
 * @param maxMessageLength  độ dài tối đa mỗi tin nhắn
 * @param rateLimitPerMinute số tin tối đa mỗi phút / mỗi IP
 * @param rateLimitPerDay   số tin tối đa mỗi ngày / mỗi IP
 */
@ConfigurationProperties(prefix = "chatbot")
public record ChatbotProperties(
        List<String> models,
        int timeoutSeconds,
        int maxHistory,
        int maxMessageLength,
        int rateLimitPerMinute,
        int rateLimitPerDay) {

    public ChatbotProperties {
        if (models == null || models.isEmpty()) models = List.of("gemini-flash-latest", "gemini-flash-lite-latest");
        if (timeoutSeconds <= 0) timeoutSeconds = 30;
        if (maxHistory <= 0) maxHistory = 20;
        if (maxMessageLength <= 0) maxMessageLength = 2000;
        if (rateLimitPerMinute <= 0) rateLimitPerMinute = 10;
        if (rateLimitPerDay <= 0) rateLimitPerDay = 150;
    }
}
