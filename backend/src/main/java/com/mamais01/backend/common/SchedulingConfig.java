package com.mamais01.backend.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Bật tác vụ nền định kỳ cho toàn ứng dụng (outbox, đối soát kho...).
 * Đặt riêng ở đây để không phụ thuộc cấu hình chatbot (trước đây chỉ ChatbotConfig bật).
 */
@Configuration
@EnableScheduling
public class SchedulingConfig {
}
