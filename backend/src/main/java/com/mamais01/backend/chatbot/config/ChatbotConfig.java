package com.mamais01.backend.chatbot.config;

import com.mamais01.backend.chatbot.knowledge.KnowledgeProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

@Configuration
@EnableAsync      // đồng bộ Vector Database chạy nền, không chặn khởi động / thao tác admin
@EnableScheduling // dọn dữ liệu chống spam, đồng bộ Vector Database định kỳ
@EnableConfigurationProperties({ChatbotProperties.class, KnowledgeProperties.class})
public class ChatbotConfig {
}
