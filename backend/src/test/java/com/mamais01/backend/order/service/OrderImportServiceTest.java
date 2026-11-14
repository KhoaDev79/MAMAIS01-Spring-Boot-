package com.mamais01.backend.order.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.order.dto.OrderImportRecord;
import com.mamais01.backend.order.entity.OrderStatus;
import com.mamais01.backend.order.entity.OrderStatusHistoryEntity;
import com.mamais01.backend.order.entity.PaymentStatus;
import com.mamais01.backend.order.repository.OrderStatusHistoryRepository;
import com.mamais01.backend.order.repository.PaymentRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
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
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Nhập đơn vào PostgreSQL thật: tạo (mã đơn theo ngày đặt, lịch sử, thanh toán, SKU), chạy lại không đổi, không ghi đè. */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({OrderImportService.class, OrderNumberGenerator.class, UserAccountService.class, InventoryService.class,
        OutboxService.class, JacksonAutoConfiguration.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class OrderImportServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired OrderImportService importer;
    @Autowired OrderStatusHistoryRepository history;
    @Autowired PaymentRepository payments;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;

    private static final Instant CREATED = Instant.parse("2026-07-01T17:30:00.123Z"); // 02/07 00:30 giờ VN

    private String user() {
        String id = new ObjectId().toHexString();
        jdbc.update("INSERT INTO users (id, name, email, password_hash) VALUES (?, 'Khách', ?, 'x')", id, id + "@mail.com");
        return id;
    }

    private static OrderImportRecord order(String id, String userId, String status, String payStatus, String note, String productId) {
        return new OrderImportRecord(id, userId, userId == null, "Nguyễn A", null, "0901234567", "1 Lê Lợi", "P1", null, "HCM",
                note, "cod", payStatus, status, "", BigDecimal.ZERO, new BigDecimal("398001.00"), new BigDecimal("30000"),
                new BigDecimal("428001.00"), null, null, "completed".equals(status) ? CREATED.plusSeconds(86400) : null,
                CREATED, CREATED.plusSeconds(90000),
                List.of(new OrderImportRecord.Item(productId, "Áo", "https://img", "TEES", new BigDecimal("199000.50"), "M",
                        null, null, 2)));
    }

    @Test
    void tao_maDonTheoNgayDatGioVN_lichSu_thanhToan_gắnSku_chayLaiKhongDoi_khongGhiDe() {
        String productId = new ObjectId().toHexString();
        Variant m = new Variant();
        m.setSize("M");
        m.setStock(5);
        inventory.syncVariantsFromAdmin(productId, List.of(m), "admin");
        String id = new ObjectId().toHexString();
        OrderImportRecord src = order(id, user(), "completed", "paid", "Giao giờ hành chính", productId);

        assertThat(importer.upsert(src, false)).isEqualTo(OrderImportService.Result.CREATED);
        assertThat(importer.upsert(src, false)).as("chạy lại").isEqualTo(OrderImportService.Result.UNCHANGED);
        assertThat(importer.export(id).orElseThrow()).isEqualTo(OrderImportService.normalize(src));
        assertThat(importer.orderNumberOf(id).orElseThrow()).as("ngày đặt theo giờ Việt Nam (02/07/2026)").startsWith("DH260702");

        Map<String, Object> item = jdbc.queryForMap("SELECT sku, variant_id FROM order_items WHERE order_id = ?", id);
        assertThat(item.get("sku")).isEqualTo(productId + "-M");
        assertThat(item.get("variant_id")).isNotNull();

        List<OrderStatusHistoryEntity> h = history.findByOrderIdOrderByChangedAtAscIdAsc(id);
        assertThat(h).extracting(OrderStatusHistoryEntity::getToStatus).containsExactly(OrderStatus.PENDING, OrderStatus.COMPLETED);
        assertThat(h).allSatisfy(x -> assertThat(x.getChangedBy()).isEqualTo("migration"));
        assertThat(h.get(0).getChangedAt()).isEqualTo(CREATED);
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(id)).singleElement().satisfies(p -> {
            assertThat(p.getStatus()).isEqualTo(PaymentStatus.PAID);
            assertThat(p.getAmount()).isEqualByComparingTo("428001");
            assertThat(p.getPaidAt()).isNotNull();
        });

        OrderImportRecord stale = order(id, null, "pending", "pending", "Ghi chú cũ", productId);
        assertThat(importer.upsert(stale, false)).isEqualTo(OrderImportService.Result.KEPT_TARGET);
        assertThat(importer.export(id).orElseThrow().shipNote()).isEqualTo("Giao giờ hành chính");
        assertThat(importer.upsert(stale, true)).as("chỉ ghi đè khi bật cờ").isEqualTo(OrderImportService.Result.UPDATED);
        assertThat(importer.export(id).orElseThrow()).isEqualTo(OrderImportService.normalize(stale));
    }

    @Test
    void taiKhoanKhongConTonTai_boLienKet_donHuyChuaThuTien_thanhToanBiHuy() {
        String id = new ObjectId().toHexString();
        String ghostUser = new ObjectId().toHexString();
        importer.upsert(order(id, ghostUser, "cancelled", "pending", null, new ObjectId().toHexString()), false);

        OrderImportRecord stored = importer.export(id).orElseThrow();
        assertThat(stored.userId()).isNull();
        assertThat(stored.guest()).as("vẫn là đơn của thành viên (tài khoản đã xóa)").isFalse();
        assertThat(jdbc.queryForObject("SELECT sku FROM order_items WHERE order_id = ?", String.class, id))
                .as("sản phẩm không có tồn kho → không gắn SKU, giữ ảnh chụp").isNull();
        assertThat(payments.findByOrderIdOrderByCreatedAtAsc(id)).singleElement()
                .satisfies(p -> assertThat(p.getStatus()).isEqualTo(PaymentStatus.CANCELLED));
    }

    @Test
    void kiemTraCongThucTien_chiBaoCao() {
        OrderImportRecord ok = order(new ObjectId().toHexString(), null, "pending", "pending", null, "p");
        assertThat(OrderImportService.totalConsistent(ok)).isTrue();
        assertThat(OrderImportService.itemsConsistent(ok)).isTrue();
    }
}
