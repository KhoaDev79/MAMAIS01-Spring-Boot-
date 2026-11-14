package com.mamais01.backend.coupon.repository;

import com.mamais01.backend.coupon.entity.CouponEntity;
import com.mamais01.backend.coupon.entity.CouponUsageEntity;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Bảng coupons / coupon_usages trên PostgreSQL thật: ràng buộc, giành lượt nguyên tử, khóa lạc quan (A5). */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED) // mỗi thao tác là 1 giao dịch thật, như khi chạy web
class CouponRepositoryTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired CouponJpaRepository coupons;
    @Autowired CouponUsageRepository usages;
    @Autowired PlatformTransactionManager txManager;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    /** Đơn thật trong PostgreSQL: từ V5 lượt dùng mã phải trỏ tới đơn có thật (khóa ngoại kiểm tra lúc commit). */
    private String newOrder() {
        String id = new ObjectId().toHexString();
        jdbc.update("INSERT INTO orders (id, items_price, total_price, created_at, updated_at) VALUES (?, 0, 0, now(), now())", id);
        return id;
    }

    private CouponEntity coupon(String code, Integer maxUses) {
        CouponEntity c = new CouponEntity();
        c.setId(new ObjectId().toHexString());
        c.setCode(code);
        c.setDiscountType(CouponEntity.TYPE_PERCENT);
        c.setDiscountValue(new BigDecimal("10"));
        c.setMaxUses(maxUses);
        c.setPerUserLimit(1);
        return coupons.saveAndFlush(c);
    }

    private static String uniqueCode() {
        return "T" + new ObjectId().toHexString().substring(16).toUpperCase();
    }

    private int claim(String id) {
        return new TransactionTemplate(txManager).execute(s -> coupons.claimUse(id));
    }

    private int release(String id) {
        return new TransactionTemplate(txManager).execute(s -> coupons.releaseUse(id));
    }

    @Test
    void maKhongTrung_khongPhanBietHoaThuong() {
        String code = uniqueCode();
        coupon(code, null);
        assertThat(coupons.findByCode(code.toLowerCase())).isPresent();
        assertThatThrownBy(() -> coupon(code.toLowerCase(), null)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void nhieuNguoiGianhLuotCuoiCungLuc_khongVuotMaxUses() throws Exception {
        CouponEntity c = coupon(uniqueCode(), 5);
        int threads = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            results.add(pool.submit(() -> { start.await(); return claim(c.getId()); }));
        }
        start.countDown();
        int won = 0;
        for (Future<Integer> f : results) won += f.get();
        pool.shutdown();

        assertThat(won).as("đúng 5 người giành được lượt").isEqualTo(5);
        assertThat(coupons.findById(c.getId()).orElseThrow().getUsedCount()).isEqualTo(5);
        assertThat(claim(c.getId())).as("hết lượt").isZero();
    }

    @Test
    void khongGioiHan_luonGianhDuoc_hoanLuotKhongXuongDuoi0() {
        CouponEntity c = coupon(uniqueCode(), null);
        assertThat(claim(c.getId())).isEqualTo(1);
        assertThat(claim(c.getId())).isEqualTo(1);
        assertThat(release(c.getId())).isEqualTo(1);
        assertThat(release(c.getId())).isEqualTo(1);
        assertThat(release(c.getId())).as("đã về 0").isZero();
        assertThat(coupons.findById(c.getId()).orElseThrow().getUsedCount()).isZero();
    }

    @Test
    void demLuotTheoKhach_boQuaLuotDaHoan() {
        CouponEntity c = coupon(uniqueCode(), null);
        usages.saveAndFlush(new CouponUsageEntity(c.getId(), null, "0901234567", newOrder()));
        CouponUsageEntity released = new CouponUsageEntity(c.getId(), null, "0901234567", newOrder());
        released.setReleasedAt(Instant.now());
        usages.saveAndFlush(released);

        assertThat(usages.countActiveByGuestPhone(c.getId(), "0901234567")).isEqualTo(1);
        assertThat(usages.countActiveByGuestPhone(c.getId(), "0909999999")).isZero();
        assertThat(usages.countActiveByUser(c.getId(), "khong-co")).isZero();
    }

    @Test
    void motDonChiMotLuotMoiMa_vaPhaiBietCuaAi() {
        CouponEntity c = coupon(uniqueCode(), null);
        String orderId = newOrder();
        usages.saveAndFlush(new CouponUsageEntity(c.getId(), null, "0901234567", orderId));
        assertThat(usages.findActiveByOrderId(orderId)).hasSize(1);
        assertThatThrownBy(() -> usages.saveAndFlush(new CouponUsageEntity(c.getId(), null, "0901234567", orderId)))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> usages.saveAndFlush(new CouponUsageEntity(c.getId(), null, null, new ObjectId().toHexString())))
                .as("lượt gắn đơn mà không biết của ai").isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void ranhBuocCoSoDuLieu_luotKhongVuotMax_phanTramToiDa100() {
        CouponEntity c = coupon(uniqueCode(), 1);
        c.setUsedCount(2);
        assertThatThrownBy(() -> coupons.saveAndFlush(c)).isInstanceOf(DataIntegrityViolationException.class);

        CouponEntity p = new CouponEntity();
        p.setId(new ObjectId().toHexString());
        p.setCode(uniqueCode());
        p.setDiscountType(CouponEntity.TYPE_PERCENT);
        p.setDiscountValue(new BigDecimal("150"));
        assertThatThrownBy(() -> coupons.saveAndFlush(p)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void haiAdminCungSua_nguoiSauBiTuChoi() {
        CouponEntity c = coupon(uniqueCode(), null);
        CouponEntity a = coupons.findById(c.getId()).orElseThrow();
        CouponEntity b = coupons.findById(c.getId()).orElseThrow();
        a.setDescription("Admin A");
        coupons.saveAndFlush(a);
        b.setDescription("Admin B");
        assertThatThrownBy(() -> coupons.saveAndFlush(b)).isInstanceOf(ObjectOptimisticLockingFailureException.class);
        assertThat(coupons.findById(c.getId()).orElseThrow().getDescription()).isEqualTo("Admin A");
    }

    @Test
    void gianhLuotTrongLucAdminDangSua_adminNhanXungDot() {
        CouponEntity c = coupon(uniqueCode(), null);
        CouponEntity editing = coupons.findById(c.getId()).orElseThrow(); // admin mở form sửa
        claim(c.getId());                                                  // khách đặt hàng dùng mã
        editing.setMaxUses(0);                                             // admin lưu dựa trên số liệu cũ
        assertThatThrownBy(() -> coupons.saveAndFlush(editing)).isInstanceOf(ObjectOptimisticLockingFailureException.class);
    }
}
