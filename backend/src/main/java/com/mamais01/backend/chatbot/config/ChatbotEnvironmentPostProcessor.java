package com.mamais01.backend.chatbot.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.Map;

/**
 * Chưa cấu hình GEMINI_API_KEY → tắt model chat của Spring AI.
 *
 * Nếu không tắt, Spring AI sẽ báo lỗi khi tạo client Gemini và làm CẢ backend không khởi động được.
 * Khi tắt, shop vẫn chạy bình thường, chỉ riêng /api/chat trả về "chatbot chưa được cấu hình".
 *
 * Đăng ký trong META-INF/spring.factories. Chạy sau khi Spring đã đọc application.yml và file .env.
 */
public class ChatbotEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String apiKey = environment.getProperty("spring.ai.google.genai.api-key");
        if (apiKey == null || apiKey.isBlank()) {
            environment.getPropertySources().addFirst(new MapPropertySource("chatbotDisabled", Map.of(
                    "spring.ai.model.chat", "none",           // không tạo client Gemini
                    "spring.ai.model.embedding.text", "none", // không tạo model embedding
                    "spring.ai.chat.client.enabled", "false"  // không tạo ChatClient.Builder (cần ChatModel)
            )));
        }
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE; // sau ConfigDataEnvironmentPostProcessor (đọc application.yml, .env)
    }
}
