package com.mamais01.backend.order.service;

import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Thống kê bằng SQL (task 5.8): giờ Việt Nam (lỗi #7), tách thực thu / dự kiến (E5), đơn hủy đã thu = cần hoàn tiền,
 * doanh số đủ ngày, bán chạy theo giá lúc bán, và bổ sung C3 cho dữ liệu cũ (V7).
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class OrderStatsServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    /** "Bây giờ" = 15/07/2026 10:00 giờ VN. */
    static final Clock NOW = Clock.fixed(Instant.parse("2026-07-15T03:00:00Z"), ZoneId.of("Asia/Ho_Chi_Minh"));

    @Autowired JdbcTemplate jdbc;
    @Autowired NamedParameterJdbcTemplate named;
    @Autowired DataSource dataSource;
    @Autowired PlatformTransactionManager txm;
    OrderStatsService stats;

    @BeforeEach
    void clean() {
        jdbc.update("DELETE FROM orders");
        stats = new OrderStatsService(named, NOW);
    }

    private String order(String status, String payStatus, String method, long total, String createdUtc, String productId, int qty) {
        String id = new ObjectId().toHexString();
        Instant created = Instant.parse(createdUtc);
        jdbc.update("INSERT INTO orders (id, is_guest, payment_method, payment_status, order_status, items_price, total_price, "
                        + "created_at, updated_at, delivered_at) VALUES (?, true, ?, ?, ?, ?, ?, ?, ?, ?)",
                id, method, payStatus, status, total, total, Timestamp.from(created), Timestamp.from(created),
                "completed".equals(status) ? Timestamp.from(created.plusSeconds(86400)) : null);
        jdbc.update("INSERT INTO order_items (order_id, line_no, product_id, name, image, price, size, qty) VALUES (?, 1, ?, ?, ?, ?, 'M', ?)",
                id, productId, "Tên " + productId, "img-" + productId, BigDecimal.valueOf(total).divide(BigDecimal.valueOf(qty)), qty);
        String paymentStatus = "cancelled".equals(status) && "pending".equals(payStatus) ? "cancelled" : payStatus;
        jdbc.update("INSERT INTO payments (order_id, method, amount, status, paid_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                id, method, total, paymentStatus, "paid".equals(payStatus) ? Timestamp.from(created.plusSeconds(3600)) : null,
                Timestamp.from(created), Timestamp.from(created));
        return id;
    }

    @Test
    void E5_thucThu_duKien_canHoanTien_tangTruongCungKy() {
        order("completed", "paid", "cod", 300_000, "2026-07-10T03:00:00Z", "p1", 1);       // thu tháng này
        order("shipping", "paid", "bank_transfer", 200_000, "2026-07-14T03:00:00Z", "p2", 1); // chuyển khoản đã thu
        order("pending", "pending", "cod", 500_000, "2026-07-15T01:00:00Z", "p1", 2);      // dự kiến
        order("confirmed", "failed", "momo", 100_000, "2026-07-12T01:00:00Z", "p3", 1);    // dự kiến (thanh toán lỗi, chờ lại)
        order("cancelled", "paid", "bank_transfer", 999_000, "2026-07-11T01:00:00Z", "p4", 1); // hủy nhưng đã thu → cần hoàn
        order("cancelled", "pending", "cod", 777_000, "2026-07-11T02:00:00Z", "p4", 1);    // hủy chưa thu → không tính
        order("completed", "paid", "cod", 400_000, "2026-06-05T03:00:00Z", "p1", 1);       // tháng trước, trong cùng kỳ 1–15
        order("completed", "paid", "cod", 900_000, "2026-06-25T03:00:00Z", "p2", 1);       // tháng trước, NGOÀI cùng kỳ

        Map<String, Object> o = stats.overview();
        assertThat(o.get("totalRevenue")).as("thực thu: 300k + 200k + 400k + 900k").isEqualTo(1_800_000.0);
        assertThat(o.get("expectedRevenue")).as("dự kiến: 500k + 100k").isEqualTo(600_000.0);
        assertThat(o.get("monthRevenue")).isEqualTo(500_000.0);
        assertThat(o.get("revenueGrowth")).as("500k so với 400k cùng kỳ tháng trước").isEqualTo(25.0);
        assertThat(o.get("totalOrders")).isEqualTo(8L);
        assertThat(o.get("pendingOrders")).isEqualTo(1L);
        assertThat(o.get("refundPendingOrders")).isEqualTo(1L);
    }

    @Test
    void loi7_ngayTheoGioVietNam_duNgay_khongTinhDonHuy() {
        order("pending", "pending", "cod", 100_000, "2026-07-13T17:30:00Z", "p1", 1); // 14/07 00:30 giờ VN (UTC vẫn là 13/07)
        order("pending", "pending", "cod", 50_000, "2026-07-14T16:59:00Z", "p1", 1);  // 14/07 23:59 giờ VN
        order("pending", "pending", "cod", 70_000, "2026-07-14T17:00:00Z", "p2", 1);  // 15/07 00:00 giờ VN
        order("cancelled", "pending", "cod", 999_000, "2026-07-14T03:00:00Z", "p3", 1);
        order("pending", "pending", "cod", 1, "2026-07-12T16:59:59Z", "p3", 1);       // 12/07 23:59 giờ VN → ngoài 3 ngày

        List<Map<String, Object>> days = stats.revenueByDay(3);
        assertThat(days).extracting(d -> d.get("_id")).containsExactly("2026-07-13", "2026-07-14", "2026-07-15");
        assertThat(days.get(0)).containsEntry("revenue", 0.0).containsEntry("orders", 0L);
        assertThat(days.get(1)).containsEntry("revenue", 150_000.0).containsEntry("orders", 2L);
        assertThat(days.get(2)).containsEntry("revenue", 70_000.0).containsEntry("orders", 1L);
        assertThat(stats.revenueByDay(30)).hasSize(30);
    }

    @Test
    void banChay_theoAnhChupMon_giaLucBan_boDonHuy_trangThai() {
        order("completed", "paid", "cod", 400_000, "2026-07-01T03:00:00Z", "p1", 2); // giá lúc bán 200k
        order("pending", "pending", "cod", 250_000, "2026-07-02T03:00:00Z", "p1", 1); // giá mới 250k
        order("pending", "pending", "cod", 300_000, "2026-07-02T03:00:00Z", "p2", 1);
        order("cancelled", "pending", "cod", 9_000_000, "2026-07-02T03:00:00Z", "p9", 90);

        List<Map<String, Object>> top = stats.topProducts(5);
        assertThat(top).extracting(t -> t.get("name")).containsExactly("Tên p1", "Tên p2");
        assertThat(top.get(0)).containsEntry("totalSold", 3L).containsEntry("totalRevenue", 650_000.0).containsEntry("image", "img-p1");
        assertThat(stats.ordersByStatus()).extracting(m -> m.get("_id") + "=" + m.get("count"))
                .containsExactly("cancelled=1", "completed=1", "pending=2");
    }

    @Test
    void tangTruong_kyTruocBang0() {
        assertThat(OrderStatsService.growth(BigDecimal.ZERO, BigDecimal.ZERO)).isZero();
        assertThat(OrderStatsService.growth(BigDecimal.TEN, BigDecimal.ZERO)).isEqualTo(100.0);
        assertThat(OrderStatsService.growth(new BigDecimal("50"), new BigDecimal("200"))).isEqualTo(-75.0);
    }

    @Test
    void V7_boSungC3_choDonCodCuDaGiao_chiDungDonDuDieuKien() {
        String cod = order("completed", "pending", "cod", 300_000, "2026-06-01T03:00:00Z", "p1", 1);
        String bank = order("completed", "pending", "bank_transfer", 300_000, "2026-06-01T03:00:00Z", "p1", 1);
        String shipping = order("shipping", "pending", "cod", 300_000, "2026-06-01T03:00:00Z", "p1", 1);

        for (int run = 0; run < 2; run++) { // chạy lại an toàn
            new TransactionTemplate(txm).executeWithoutResult(s -> ScriptUtils.executeSqlScript(
                    DataSourceUtils.getConnection(dataSource), new ClassPathResource("db/migration/V7__backfill_cod_completed_paid.sql")));
        }

        assertThat(jdbc.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, cod)).isEqualTo("paid");
        assertThat(jdbc.queryForMap("SELECT status, paid_at FROM payments WHERE order_id = ?", cod))
                .containsEntry("status", "paid").extractingByKey("paid_at").isNotNull();
        assertThat(jdbc.queryForList("SELECT changed_by, note FROM order_status_history WHERE order_id = ?", cod))
                .singleElement().satisfies(h -> {
                    assertThat(h.get("changed_by")).isEqualTo("system");
                    assertThat((String) h.get("note")).startsWith("C3:");
                });
        assertThat(jdbc.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, bank))
                .as("chuyển khoản: tiền xác nhận riêng").isEqualTo("pending");
        assertThat(jdbc.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, shipping)).isEqualTo("pending");
    }
}
