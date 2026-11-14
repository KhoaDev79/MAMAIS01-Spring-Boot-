package com.mamais01.backend.coupon.service;

import com.mamais01.backend.coupon.dto.CouponImportRecord;
import com.mamais01.backend.coupon.entity.CouponUsageEntity;
import com.mamais01.backend.coupon.repository.CouponUsageRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserAccountService;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Nhập mã giảm giá vào PostgreSQL thật: tạo, chạy lại không đổi, không ghi đè, lượt dùng khớp tổng. */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({CouponImportService.class, UserAccountService.class, UserImportService.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class CouponImportServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired CouponImportService importer;
    @Autowired UserImportService users;
    @Autowired CouponUsageRepository usages;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    /** Đơn thật trong PostgreSQL: từ V5 lượt dùng mã phải trỏ tới đơn có thật (khóa ngoại kiểm tra lúc commit). */
    private String newOrder() {
        String id = new ObjectId().toHexString();
        jdbc.update("INSERT INTO orders (id, items_price, total_price, created_at, updated_at) VALUES (?, 0, 0, now(), now())", id);
        return id;
    }

    private static final Instant T = Instant.parse("2026-06-30T11:03:23.000Z");

    private String existingUser() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Khách", id + "@mail.com", "$2a$12$hash", "user", "", "", true, null, "local",
                null, null, List.of(), List.of(), T, T));
        return id;
    }

    private static CouponImportRecord coupon(String id, String desc, int usedCount, List<String> usedBy, int anonymous) {
        return new CouponImportRecord(id, "M" + id.substring(18).toUpperCase(), desc, "percent", new BigDecimal("20.00"),
                new BigDecimal("200000.00"), new BigDecimal("100000.00"), 1000, usedCount, 1, null, true, usedBy, anonymous, T,
                Instant.parse("2026-08-05T17:03:03.123Z"));
    }

    @Test
    void tao_chayLaiKhongDoi_khongGhiDe_batCoMoiGhiDe() {
        String uid = existingUser();
        String id = new ObjectId().toHexString();
        CouponImportRecord src = coupon(id, "Giảm 20%", 1, List.of(uid), 0);

        assertThat(importer.upsert(src, false)).isEqualTo(CouponImportService.Result.CREATED);
        assertThat(importer.upsert(src, false)).isEqualTo(CouponImportService.Result.UNCHANGED);
        assertThat(importer.export(id).orElseThrow()).isEqualTo(CouponImportService.normalize(src));
        assertThat(usages.countActiveByUser(id, uid)).as("C1: khách này đã dùng 1 lượt").isEqualTo(1);

        CouponImportRecord staleMongo = coupon(id, "Mô tả cũ", 1, List.of(uid), 0);
        assertThat(importer.upsert(staleMongo, false)).isEqualTo(CouponImportService.Result.KEPT_TARGET);
        assertThat(importer.export(id).orElseThrow().description()).isEqualTo("Giảm 20%");
        assertThat(importer.upsert(staleMongo, true)).isEqualTo(CouponImportService.Result.UPDATED);
        assertThat(importer.export(id).orElseThrow().description()).isEqualTo("Mô tả cũ");
    }

    @Test
    void taiKhoanKhongConTonTai_thanhLuotAnDanh_tongLuotVanKhop() {
        String id = new ObjectId().toHexString();
        String ghost = new ObjectId().toHexString();
        importer.upsert(coupon(id, "x", 3, List.of(ghost), 2), false);

        CouponImportRecord stored = importer.export(id).orElseThrow();
        assertThat(stored.usedByUserIds()).isEmpty();
        assertThat(stored.anonymousUses()).isEqualTo(3);
        assertThat(usages.findByCouponIdOrderByUsedAtAsc(id)).hasSize(stored.usedCount());
    }

    @Test
    void ghiDe_khongXoaLuotThatCoMaDon() {
        String uid = existingUser();
        String id = new ObjectId().toHexString();
        importer.upsert(coupon(id, "x", 1, List.of(uid), 0), false);
        usages.saveAndFlush(new CouponUsageEntity(id, uid, null, newOrder())); // lượt thật trên website mới

        importer.upsert(coupon(id, "y", 0, List.of(), 0), true);
        assertThat(usages.findByCouponIdOrderByUsedAtAsc(id)).extracting(CouponUsageEntity::getOrderId).doesNotContainNull()
                .hasSize(1);
    }
}
