package com.mamais01.backend.user.service;

import com.mamais01.backend.user.dto.UserImportRecord;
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

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Nhập tài khoản vào PostgreSQL: tạo mới, chạy lại không đổi, cập nhật giữ đúng thời gian gốc. */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(UserImportService.class)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED) // mỗi lần upsert là 1 giao dịch thật, như khi chạy chuyển dữ liệu
class UserImportServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired UserImportService importer;

    private static final Instant CREATED = Instant.parse("2025-08-01T10:00:00.123Z");
    private static final Instant UPDATED = Instant.parse("2025-09-15T08:30:00.456Z");

    private static UserImportRecord record(String id, String phone, List<UserImportRecord.Address> addresses, List<String> wishlist) {
        return new UserImportRecord(id, "Khách", id + "@mail.com", "$2a$12$hash", "user", "", phone, true, null, "local",
                null, null, addresses, wishlist, CREATED, UPDATED);
    }

    @Test
    void sauKhiWebsiteDungPostgres_chayLaiKhongGhiDeDuLieuMoi() {
        String id = "64b7f0c2a1b2c3d4e5f6a002";
        UserImportRecord original = record(id, "0901", List.of(addr("1 Lê Lợi", true)), List.of("p1"));
        assertThat(importer.upsert(original, false)).as("tài khoản chưa có thì vẫn tạo").isEqualTo(UserImportService.Result.CREATED);

        // Bản MongoDB cũ khác bản PostgreSQL (khách đã sửa hồ sơ trên website mới) → giữ PostgreSQL
        UserImportRecord staleMongo = record(id, "0999", List.of(), List.of());
        assertThat(importer.upsert(staleMongo, false)).isEqualTo(UserImportService.Result.KEPT_TARGET);
        assertThat(UserImportService.sameData(original, importer.export(id).orElseThrow())).isTrue();

        assertThat(importer.upsert(staleMongo, true)).as("chỉ ghi đè khi bật cờ").isEqualTo(UserImportService.Result.UPDATED);
    }

    /** Dữ liệu như sau khi qua UserDocumentMapper: có địa chỉ thì đúng 1 địa chỉ mặc định. */
    private static UserImportRecord.Address addr(String street, boolean isDefault) {
        return new UserImportRecord.Address("A", "0901", street, "Phường 1", null, "HCM", isDefault);
    }

    @Test
    void taoMoi_chayLaiKhongDoi_suaThiCapNhat() {
        String id = "64b7f0c2a1b2c3d4e5f6a001";
        UserImportRecord original = record(id, "0901", List.of(addr("1 Lê Lợi", true), addr("2 Lê Lợi", false)), List.of("p1", "p2"));

        assertThat(importer.upsert(original)).isEqualTo(UserImportService.Result.CREATED);
        assertThat(importer.upsert(original)).as("chạy lại").isEqualTo(UserImportService.Result.UNCHANGED);
        assertThat(UserImportService.sameData(original, importer.export(id).orElseThrow())).isTrue();

        UserImportRecord changed = record(id, "0999", List.of(addr("3 Lê Lợi", true)), List.of("p2"));
        assertThat(importer.upsert(changed)).isEqualTo(UserImportService.Result.UPDATED);

        UserImportRecord stored = importer.export(id).orElseThrow();
        assertThat(UserImportService.sameData(changed, stored)).isTrue();
        assertThat(stored.updatedAt()).as("giữ nguyên thời gian gốc, không tự đặt thời điểm hiện tại").isEqualTo(UPDATED);
        assertThat(stored.createdAt()).isEqualTo(CREATED);
        assertThat(stored.addresses()).extracting(UserImportRecord.Address::street).containsExactly("3 Lê Lợi");
        assertThat(stored.wishlist()).containsExactly("p2");
        assertThat(importer.upsert(changed)).isEqualTo(UserImportService.Result.UNCHANGED);
    }
}
