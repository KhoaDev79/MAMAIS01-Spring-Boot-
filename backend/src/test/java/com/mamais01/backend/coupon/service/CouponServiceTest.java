package com.mamais01.backend.coupon.service;

import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Coupon;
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
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Quy tắc mã giảm giá trên PostgreSQL thật (mỗi lời gọi = 1 giao dịch thật, như khi chạy web). */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(CouponService.class)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class CouponServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired CouponService service;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    // ------------------------------------------------------------------ hàm phụ

    private static String code() {
        return "T" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase();
    }

    private Coupon create(String type, double value, double minOrder, Double maxDiscount, Integer maxUses, Integer perUser) {
        Coupon in = new Coupon();
        in.setCode(code());
        in.setDiscountType(type);
        in.setDiscountValue(value);
        in.setMinOrderValue(minOrder);
        in.setMaxDiscount(maxDiscount);
        in.setMaxUses(maxUses);
        if (perUser != null) in.setPerUserLimit(perUser);
        return service.createCoupon(in);
    }

    /** Đơn thật trong PostgreSQL: từ V5 lượt dùng mã phải trỏ tới đơn có thật (khóa ngoại kiểm tra lúc commit). */
    private String newOrder() {
        String id = new ObjectId().toHexString();
        jdbc.update("INSERT INTO orders (id, items_price, total_price, created_at, updated_at) VALUES (?, 0, 0, now(), now())", id);
        return id;
    }

    private static String oid() {
        return new ObjectId().toHexString();
    }

    /** Tài khoản có thật (coupon_usages.user_id có khóa ngoại tới users). */
    private String user() {
        String id = oid();
        jdbc.update("INSERT INTO users (id, name, email, password_hash) VALUES (?, 'Khách', ?, 'x')", id, id + "@mail.com");
        return id;
    }

    private static void assert400(Runnable r, String message) {
        assertThatThrownBy(r::run).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(400))
                .hasMessageContaining(message);
    }

    // ------------------------------------------------------------------ kiểm tra mã

    @Test
    void kiemTraMa_cacTruongHopTuChoi_thongBaoTiengViet() {
        assertThatThrownBy(() -> service.validateCoupon("KHONGCO", 1_000_000)).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(400))
                .hasMessage(CouponService.UNUSABLE); // cùng 1 câu cho mọi lý do (không dò được mã nào có thật)
        assert400(() -> service.validateCoupon(" ", 1), "Vui lòng nhập mã");

        Coupon min = create("fixed", 50000, 500000, null, null, null);
        assert400(() -> service.validateCoupon(min.getCode(), 499999), "Đơn hàng cần tối thiểu 500.000đ");
        assertThat(service.validateCoupon(min.getCode().toLowerCase(), 500000).getCode()).as("không phân biệt hoa thường")
                .isEqualTo(min.getCode());

        Coupon off = create("fixed", 10000, 0, null, null, null);
        service.toggleCoupon(off.getId());
        assertThatThrownBy(() -> service.validateCoupon(off.getCode(), 100000)).hasMessage(CouponService.UNUSABLE);

        Coupon expired = create("fixed", 10000, 0, null, null, null);
        expired.setExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        service.updateCoupon(expired.getId(), expired);
        assert400(() -> service.validateCoupon(expired.getCode(), 100000), CouponService.UNUSABLE);

        Coupon full = create("fixed", 10000, 0, null, 1, 0);
        service.applyToOrder(full.getCode(), 100000, user(), null, newOrder());
        assert400(() -> service.validateCoupon(full.getCode(), 100000), CouponService.UNUSABLE);
    }

    @Test
    void tienGiam_phanTramCoTran_coDinhKhongVuotTienHang_lamTron() {
        assertThat(CouponService.discount("percent", new BigDecimal("20"), new BigDecimal("100000"), new BigDecimal("300000"))).isEqualTo(60000);
        assertThat(CouponService.discount("percent", new BigDecimal("20"), new BigDecimal("100000"), new BigDecimal("900000"))).as("trần").isEqualTo(100000);
        assertThat(CouponService.discount("fixed", new BigDecimal("50000"), null, new BigDecimal("30000"))).as("không vượt tiền hàng (trước: tổng âm)").isEqualTo(30000);
        assertThat(CouponService.discount("percent", new BigDecimal("15"), null, new BigDecimal("99999"))).as("làm tròn tới đồng").isEqualTo(15000);
        assertThat(CouponService.discount("percent", new BigDecimal("100"), null, new BigDecimal("250000"))).isEqualTo(250000);
    }

    // ------------------------------------------------------------------ C1: mỗi khách

    @Test
    void moiTaiKhoan1Lan_validateVaDatHangDeuChan() {
        Coupon c = create("percent", 10, 0, null, null, null); // mặc định mỗi khách 1 lần
        assertThat(c.getPerUserLimit()).isEqualTo(1);
        String user = user();
        AppliedCoupon a = service.applyToOrder(c.getCode().toLowerCase(), 200000, user, null, newOrder());
        assertThat(a.code()).isEqualTo(c.getCode());
        assertThat(a.discountAmount()).isEqualTo(20000);

        assert400(() -> service.validateCoupon(c.getCode(), 200000, user), "Bạn đã sử dụng mã giảm giá này rồi");
        assert400(() -> service.applyToOrder(c.getCode(), 200000, user, null, newOrder()), "Bạn đã sử dụng mã giảm giá này rồi");
        assertThat(service.applyToOrder(c.getCode(), 200000, user(), null, newOrder()).discountAmount()).as("khách khác vẫn dùng được").isEqualTo(20000);
    }

    @Test
    void khachVangLai_tinhTheoSoDienThoai_chuanHoaNhieuCachViet() {
        Coupon c = create("fixed", 30000, 0, null, null, null);
        service.applyToOrder(c.getCode(), 200000, null, "0901 234 567", newOrder());
        assert400(() -> service.applyToOrder(c.getCode(), 200000, null, "+84901234567", newOrder()), "đã sử dụng");
        assert400(() -> service.applyToOrder(c.getCode(), 200000, null, "84.901.234.567", newOrder()), "đã sử dụng");
        assert400(() -> service.applyToOrder(c.getCode(), 200000, null, "abc", newOrder()), "số điện thoại hợp lệ");
        assertThat(CouponService.normalizePhone("+84 901 234 567")).isEqualTo("0901234567");
    }

    @Test
    void khongGioiHanMoiKhach_dungNhieuLan() {
        Coupon c = create("fixed", 30000, 0, null, null, 0); // 0 = không giới hạn
        assertThat(c.getPerUserLimit()).isNull();
        String user = user();
        service.applyToOrder(c.getCode(), 200000, user, null, newOrder());
        service.applyToOrder(c.getCode(), 200000, user, null, newOrder());
        assertThat(service.getAllCoupons().stream().filter(x -> x.getId().equals(c.getId())).findFirst().orElseThrow()
                .getUsedCount()).isEqualTo(2);
    }

    // ------------------------------------------------------------------ đồng thời

    private static int countSuccess(int threads, Callable<Object> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Boolean>> fs = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            fs.add(pool.submit(() -> {
                start.await();
                try { task.call(); return true; } catch (ApiException e) { return false; }
            }));
        }
        start.countDown();
        int ok = 0;
        for (Future<Boolean> f : fs) if (f.get()) ok++;
        pool.shutdown();
        return ok;
    }

    @Test
    void nhieuKhachGianhLuotCuoi_dungMaxUses() throws Exception {
        Coupon c = create("fixed", 10000, 0, null, 3, 0);
        int ok = countSuccess(12, () -> service.applyToOrder(c.getCode(), 100000, user(), null, newOrder()));
        assertThat(ok).isEqualTo(3);
        assertThat(service.getAllCoupons().stream().filter(x -> x.getId().equals(c.getId())).findFirst().orElseThrow()
                .getUsedCount()).isEqualTo(3);
    }

    @Test
    void cungMotKhachDat5DonCungLuc_chi1DonDuocGiam() throws Exception {
        Coupon c = create("fixed", 10000, 0, null, null, null);
        String user = user();
        int ok = countSuccess(5, () -> service.applyToOrder(c.getCode(), 100000, user, null, newOrder()));
        assertThat(ok).as("C1 không bị lọt khi đặt cùng lúc").isEqualTo(1);
    }

    // ------------------------------------------------------------------ E3: hoàn lượt

    @Test
    void huyDon_hoanLuot_khachDungLaiDuoc_goiLaiKhongHoanTrung() {
        Coupon c = create("fixed", 10000, 0, null, 1, null);
        String user = user();
        String order = newOrder();
        service.applyToOrder(c.getCode(), 100000, user, null, order);
        assert400(() -> service.validateCoupon(c.getCode(), 100000), CouponService.UNUSABLE);

        assertThat(service.releaseForOrder(order)).isEqualTo(1);
        assertThat(service.releaseForOrder(order)).as("gọi lại không hoàn trùng").isZero();
        assertThat(service.validateCoupon(c.getCode(), 100000, user).getUsedCount()).isZero();
        service.applyToOrder(c.getCode(), 100000, user, null, newOrder()); // dùng lại được
    }

    // ------------------------------------------------------------------ quản trị

    @Test
    void quanTri_kiemTraDuLieu_maTrung_xoaMaDaDung() {
        Coupon c = create("percent", 10, 0, null, null, null);
        Coupon dup = new Coupon();
        dup.setCode(c.getCode().toLowerCase());
        dup.setDiscountType("fixed");
        dup.setDiscountValue(1000.0);
        assert400(() -> service.createCoupon(dup), "đã tồn tại");

        Coupon bad = new Coupon();
        bad.setCode("CÓ DẤU");
        bad.setDiscountType("percent");
        bad.setDiscountValue(10.0);
        assert400(() -> service.createCoupon(bad), "chữ không dấu");
        bad.setCode(code());
        bad.setDiscountValue(150.0);
        assert400(() -> service.createCoupon(bad), "tối đa 100%");
        bad.setDiscountValue(0.0);
        assert400(() -> service.createCoupon(bad), "lớn hơn 0");

        service.applyToOrder(c.getCode(), 100000, user(), null, newOrder());
        c.setMaxUses(0);
        assert400(() -> service.updateCoupon(c.getId(), c), "không được nhỏ hơn số lượt đã dùng");
        assert400(() -> service.deleteCoupon(c.getId()), "Hãy tắt mã");

        Coupon unused = create("fixed", 5000, 0, null, null, null);
        service.deleteCoupon(unused.getId());
        assertThat(service.getAllCoupons()).extracting(Coupon::getId).doesNotContain(unused.getId());
    }

    @Test
    void suaMa_khongTuBatLaiMaDangTat_danhSachCoUsedBy() {
        Coupon c = create("fixed", 5000, 0, null, null, null);
        service.toggleCoupon(c.getId()); // tắt
        c.setDescription("Mô tả mới");
        c.setActive(true);               // form gửi kèm isActive
        Coupon updated = service.updateCoupon(c.getId(), c);
        assertThat(updated.getDescription()).isEqualTo("Mô tả mới");
        assertThat(updated.isActive()).as("bật / tắt bằng nút riêng").isFalse();

        Coupon used = create("fixed", 5000, 0, null, null, null);
        String user = user();
        service.applyToOrder(used.getCode(), 100000, user, null, newOrder());
        Coupon view = service.getAllCoupons().stream().filter(x -> x.getId().equals(used.getId())).findFirst().orElseThrow();
        assertThat(view.getUsedBy()).containsExactly(user);
        assertThat(view.getUsedCount()).isEqualTo(1);
    }
}
