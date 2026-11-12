package com.mamais01.backend.config;

import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.config.EnableMongoRepositories;

/**
 * Hệ thống dùng 3 kho dữ liệu:
 *  - PostgreSQL (JPA): nguồn dữ liệu gốc cho tiền và hàng (người dùng, mã giảm giá, tồn kho, đơn hàng).
 *  - MongoDB: nội dung sản phẩm, bộ sưu tập, Vector DB chatbot, tracking.
 *  - Redis: cache và dữ liệu tạm (không dùng Redis repository).
 *
 * Repository được phân về đúng kho theo KIỂU interface, không theo tên package:
 *  - interface kế thừa {@link JpaRepository}   → PostgreSQL
 *  - interface kế thừa {@link MongoRepository} → MongoDB
 * Nhờ vậy có thể tổ chức package theo module nghiệp vụ (user, order, inventory...) mà không phải sửa cấu hình này.
 *
 * Giao dịch: transaction manager mặc định ("transactionManager") là của JPA. {@code @Transactional} chỉ có hiệu lực
 * với PostgreSQL; MongoDB không tham gia giao dịch (đồng bộ dữ liệu sang MongoDB làm qua outbox).
 */
@Configuration
@EnableJpaRepositories(
        basePackages = "com.mamais01.backend",
        includeFilters = @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = JpaRepository.class))
@EnableMongoRepositories(
        basePackages = "com.mamais01.backend",
        includeFilters = @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = MongoRepository.class))
public class PersistenceConfig {
}
