package com.mamais01.backend.config;

import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.TimeUnit;

/**
 * Giới hạn thời gian chờ khi làm việc với MongoDB Atlas, để request không bị treo vô hạn khi mạng / Atlas gặp sự cố.
 * (PostgreSQL cấu hình trong application.yml mục spring.datasource.hikari; Redis mục spring.data.redis.)
 */
@Configuration
public class MongoTimeoutConfig {

    @Bean
    MongoClientSettingsBuilderCustomizer mongoTimeouts() {
        return settings -> settings
                .applyToClusterSettings(c -> c.serverSelectionTimeout(5, TimeUnit.SECONDS))
                .applyToSocketSettings(s -> s.connectTimeout(5, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS))
                .applyToConnectionPoolSettings(p -> p.maxWaitTime(5, TimeUnit.SECONDS));
    }
}
