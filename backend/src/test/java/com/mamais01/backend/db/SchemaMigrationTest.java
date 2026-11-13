package com.mamais01.backend.db;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm tra schema PostgreSQL do Flyway tạo: migration chạy được, và các ràng buộc nghiệp vụ có hiệu lực
 * ngay trong database (không phụ thuộc code ứng dụng). Chạy trên PostgreSQL riêng do Testcontainers tạo (cần Docker).
 */
@Testcontainers
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class SchemaMigrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    /** Tài khoản ứng dụng thử (giống mamais01_app): chỉ được đọc / ghi dữ liệu. */
    private static final String APP_ROLE = "app_test";
    private static final String APP_PASSWORD = "app_test_pw";

    private MigrateResult firstMigration;

    @BeforeAll
    void migrate() throws SQLException {
        exec("CREATE ROLE " + APP_ROLE + " LOGIN PASSWORD '" + APP_PASSWORD + "'");
        firstMigration = flyway().migrate();
    }

    @BeforeEach
    void cleanData() throws SQLException {
        exec("TRUNCATE users, coupons, product_variants, product_sales, orders, outbox_events, idempotency_keys RESTART IDENTITY CASCADE");
    }

    private Flyway flyway() {
        return Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .placeholders(java.util.Map.of("appDbUser", APP_ROLE))
                .load();
    }

    @Test
    void migrationChayThanhCong_vaChayLaiKhongAnhHuong() throws SQLException {
        assertThat(firstMigration.success).isTrue();
        assertThat(firstMigration.migrationsExecuted).isGreaterThanOrEqualTo(1);
        assertThat(flyway().migrate().migrationsExecuted).isZero();   // chạy lại: không có gì mới
        flyway().validate();                                            // checksum khớp

        assertThat(tables()).contains("users", "user_addresses", "user_wishlist", "coupons", "coupon_usages",
                "product_variants", "product_sales", "inventory_movements", "orders", "order_items",
                "order_status_history", "payments", "idempotency_keys", "outbox_events");
    }

    @Test
    void emailKhongTrung_khongPhanBietHoaThuong() throws SQLException {
        exec(user("u1", "Khach@Mail.com"));
        assertThatThrownBy(() -> exec(user("u2", "khach@mail.com"))).isInstanceOf(SQLException.class)
                .hasMessageContaining("ux_users_email_lower");
    }

    @Test
    void maGiamGiaKhongTrung_khongPhanBietHoaThuong() throws SQLException {
        exec(coupon("c1", "SALE10"));
        assertThatThrownBy(() -> exec(coupon("c2", "sale10"))).isInstanceOf(SQLException.class)
                .hasMessageContaining("ux_coupons_code_upper");
    }

    @Test
    void tonKhoKhongDuocAm() throws SQLException {
        exec("INSERT INTO product_variants (product_id, sku, size, stock) VALUES ('p1', 'p1-M', 'M', 1)");
        // Trừ kho có điều kiện: còn 1 mà trừ 2 → không dòng nào bị cập nhật
        assertThat(update("UPDATE product_variants SET stock = stock - 2 WHERE sku = 'p1-M' AND stock >= 2")).isZero();
        // Kể cả khi code quên điều kiện, database vẫn chặn
        assertThatThrownBy(() -> exec("UPDATE product_variants SET stock = stock - 2 WHERE sku = 'p1-M'"))
                .isInstanceOf(SQLException.class).hasMessageContaining("stock_check");
    }

    @Test
    void variantKhongTrung_kemCaMauRong() throws SQLException {
        exec("INSERT INTO product_variants (product_id, sku, size) VALUES ('p1', 'p1-M', 'M')");
        // cùng sản phẩm + size, màu đều rỗng → trùng (NULLS NOT DISTINCT)
        assertThatThrownBy(() -> exec("INSERT INTO product_variants (product_id, sku, size) VALUES ('p1', 'p1-M-2', 'M')"))
                .isInstanceOf(SQLException.class).hasMessageContaining("ux_product_variants_option");
        // khác màu → hợp lệ (chuẩn bị bán theo size + màu)
        exec("INSERT INTO product_variants (product_id, sku, size, color) VALUES ('p1', 'p1-M-RED', 'M', 'RED')");
    }

    @Test
    void trangThaiDonChiNhanGiaTriHopLe() throws SQLException {
        assertThatThrownBy(() -> exec(order("o1", null, "dang_giao")))
                .isInstanceOf(SQLException.class).hasMessageContaining("order_status_check");
    }

    @Test
    void soKhoKhongGhiDelta0() throws SQLException {
        exec("INSERT INTO product_variants (product_id, sku, size, stock) VALUES ('p1', 'p1-M', 'M', 5)");
        assertThatThrownBy(() -> exec("INSERT INTO inventory_movements (variant_id, product_id, size, delta, stock_after, reason, actor) "
                + "VALUES (1, 'p1', 'M', 0, 5, 'ADMIN_ADJUST', 'system')"))
                .isInstanceOf(SQLException.class).hasMessageContaining("delta_check");
    }

    @Test
    void xoaDon_xoaLuonChiTietVaLichSu_xoaKhach_donVanCon() throws SQLException {
        exec(user("u1", "a@b.c"));
        exec(order("o1", "u1", "pending"));
        exec("INSERT INTO order_items (order_id, line_no, product_id, name, price, size, qty) VALUES ('o1', 1, 'p1', 'Áo', 100000, 'M', 1)");
        exec("INSERT INTO order_status_history (order_id, to_status, changed_by) VALUES ('o1', 'pending', 'customer')");

        exec("DELETE FROM users WHERE id = 'u1'");
        assertThat(single("SELECT count(*) FROM orders WHERE id = 'o1' AND user_id IS NULL")).isEqualTo(1);

        exec("DELETE FROM orders WHERE id = 'o1'");
        assertThat(single("SELECT count(*) FROM order_items")).isZero();
        assertThat(single("SELECT count(*) FROM order_status_history")).isZero();
    }

    @Test
    void taiKhoanUngDung_chiDocGhiDuLieu_khongSuaDuocCauTruc() throws SQLException {
        try (Connection app = DriverManager.getConnection(POSTGRES.getJdbcUrl(), APP_ROLE, APP_PASSWORD);
             Statement st = app.createStatement()) {
            // Được phép: đọc / thêm / sửa / xóa dữ liệu, dùng sequence
            st.execute(user("u1", "app@test.vn"));
            st.execute("UPDATE users SET name = 'Đã sửa' WHERE id = 'u1'");
            st.execute("SELECT count(*) FROM users");
            st.execute("SELECT nextval('order_number_seq')");
            st.execute("INSERT INTO product_variants (product_id, sku, size) VALUES ('p1', 'p1-M', 'M')"); // cột identity
            st.execute("DELETE FROM users WHERE id = 'u1'");

            // Bị chặn: sửa cấu trúc, xóa toàn bộ bảng, động vào lịch sử migration
            assertThatThrownBy(() -> st.execute("DROP TABLE orders")).isInstanceOf(SQLException.class)
                    .hasMessageContaining("must be owner");
            assertThatThrownBy(() -> st.execute("ALTER TABLE users ADD COLUMN hack text")).isInstanceOf(SQLException.class)
                    .hasMessageContaining("must be owner");
            assertThatThrownBy(() -> st.execute("CREATE TABLE hack (id int)")).isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.execute("TRUNCATE users")).isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
            assertThatThrownBy(() -> st.execute("SELECT * FROM flyway_schema_history")).isInstanceOf(SQLException.class)
                    .hasMessageContaining("permission denied");
        }
    }

    @Test
    void moiKhachToiDa1DiaChiMacDinh_kiemTraLucCommit() throws SQLException {
        exec(user("ua1", "dia.chi@mail.com"));
        String addr = "INSERT INTO user_addresses (user_id, position, street, is_default) VALUES ('ua1', %d, 'x', %s)";
        exec(addr.formatted(0, "true"));
        exec(addr.formatted(1, "false"));
        assertThatThrownBy(() -> exec(addr.formatted(2, "true"))).isInstanceOf(SQLException.class)
                .hasMessageContaining("ex_user_addresses_one_default");

        // Trong 1 giao dịch: thêm mặc định mới trước, bỏ mặc định cũ sau (như Hibernate) → commit được
        try (Connection c = connect(); Statement st = c.createStatement()) {
            c.setAutoCommit(false);
            st.execute(addr.formatted(5, "true"));
            st.execute("DELETE FROM user_addresses WHERE user_id = 'ua1' AND position = 0");
            c.commit();
        }
        assertThat(single("SELECT count(*) FROM user_addresses WHERE user_id = 'ua1' AND is_default")).isEqualTo(1);
    }

    @Test
    void maDonDeDocTangDan() throws SQLException {
        long a = single("SELECT nextval('order_number_seq')");
        long b = single("SELECT nextval('order_number_seq')");
        assertThat(b).isEqualTo(a + 1);
    }

    // ---------------------------------------------------------------- helpers

    private static String user(String id, String email) {
        return "INSERT INTO users (id, name, email, password_hash) VALUES ('" + id + "', 'Test', '" + email + "', 'x')";
    }

    private static String coupon(String id, String code) {
        return "INSERT INTO coupons (id, code, discount_type, discount_value) VALUES ('" + id + "', '" + code + "', 'percent', 10)";
    }

    private static String order(String id, String userId, String status) {
        return "INSERT INTO orders (id, user_id, is_guest, order_status, items_price, total_price) VALUES ('" + id + "', "
                + (userId == null ? "NULL" : "'" + userId + "'") + ", " + (userId == null) + ", '" + status + "', 100000, 130000)";
    }

    private Connection connect() throws SQLException {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private void exec(String sql) throws SQLException {
        try (Connection c = connect(); Statement st = c.createStatement()) {
            st.execute(sql);
        }
    }

    private int update(String sql) throws SQLException {
        try (Connection c = connect(); Statement st = c.createStatement()) {
            return st.executeUpdate(sql);
        }
    }

    private long single(String sql) throws SQLException {
        try (Connection c = connect(); Statement st = c.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            rs.next();
            return rs.getLong(1);
        }
    }

    private List<String> tables() throws SQLException {
        List<String> names = new ArrayList<>();
        try (Connection c = connect(); ResultSet rs = c.getMetaData().getTables(null, "public", "%", new String[]{"TABLE"})) {
            while (rs.next()) names.add(rs.getString("TABLE_NAME"));
        }
        return names;
    }
}
