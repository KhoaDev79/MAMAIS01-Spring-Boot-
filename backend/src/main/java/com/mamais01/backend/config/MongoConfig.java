package com.mamais01.backend.config;

import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

import java.util.concurrent.TimeUnit;

/**
 * Cấu hình MongoDB.
 *
 * <ul>
 *   <li>Auditing: tự điền @CreatedDate / @LastModifiedDate cho document MongoDB.
 *       Đặt ở đây (không đặt trên class main) để các test chỉ nạp JPA (@DataJpaTest) không cần MongoDB.</li>
 *   <li>Timeout: request không bị treo vô hạn khi mạng / Atlas gặp sự cố.
 *       (PostgreSQL cấu hình ở spring.datasource.hikari; Redis ở spring.data.redis.)</li>
 * </ul>
 */
@Configuration
@EnableMongoAuditing
public class MongoConfig {

    @Bean
    MongoClientSettingsBuilderCustomizer mongoTimeouts() {
        return settings -> settings
                .applyToClusterSettings(c -> c.serverSelectionTimeout(5, TimeUnit.SECONDS))
                .applyToSocketSettings(s -> s.connectTimeout(5, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS))
                .applyToConnectionPoolSettings(p -> p.maxWaitTime(5, TimeUnit.SECONDS));
    }
}
