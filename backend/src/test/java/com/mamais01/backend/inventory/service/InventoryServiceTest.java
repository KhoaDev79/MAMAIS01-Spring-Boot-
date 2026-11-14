package com.mamais01.backend.inventory.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.entity.InventoryMovementEntity;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.repository.InventoryMovementJpaRepository;
import com.mamais01.backend.inventory.repository.ProductSalesJpaRepository;
import com.mamais01.backend.inventory.repository.ProductVariantJpaRepository;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử nghiệp vụ tồn kho trong InventoryService trên PostgreSQL thật:
 * - Điều chỉnh tồn kho và sổ kho A2.
 * - Trừ kho nguyên tử có điều kiện, chống bán vượt kho.
 * - Test đồng thời (Concurrency): 10 luồng cùng mua món tồn kho = 1 -> đúng 1 luồng thành công.
 * - Hoàn kho nguyên tử khi hủy đơn.
 * - Nạp (hydrate) tồn kho vào đối tượng Product.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({InventoryService.class, com.mamais01.backend.common.outbox.OutboxService.class,
        org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class InventoryServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired InventoryService inventory;
    @Autowired ProductVariantJpaRepository variants;
    @Autowired ProductSalesJpaRepository sales;
    @Autowired InventoryMovementJpaRepository movements;
    @Autowired PlatformTransactionManager txManager;

    private static String randomId() {
        return new ObjectId().toHexString();
    }

    @Test
    void syncVariantsFromAdmin_themMoiCapNhatVaXoaSize() {
        String pId = randomId();

        // 1. Admin tạo 2 size S (10) và M (20)
        Variant vS = new Variant(); vS.setSize("S"); vS.setStock(10);
        Variant vM = new Variant(); vM.setSize("M"); vM.setStock(20);
        inventory.syncVariantsFromAdmin(pId, List.of(vS, vM), "admin_test");

        assertThat(variants.findByProductId(pId)).hasSize(2);
        assertThat(inventory.getStock(pId, "S")).isEqualTo(10);
        assertThat(inventory.getStock(pId, "M")).isEqualTo(20);
        assertThat(inventory.getTotalStock(pId)).isEqualTo(30L);

        // 2. Admin cập nhật: tăng S lên 15 (+5), xóa M, thêm L (5)
        Variant vS2 = new Variant(); vS2.setSize("S"); vS2.setStock(15);
        Variant vL = new Variant(); vL.setSize("L"); vL.setStock(5);
        inventory.syncVariantsFromAdmin(pId, List.of(vS2, vL), "admin_test");

        assertThat(inventory.getStock(pId, "S")).isEqualTo(15);
        assertThat(inventory.getStock(pId, "M")).isZero(); // Size M bị bỏ khỏi danh sách -> về 0
        assertThat(inventory.getStock(pId, "L")).isEqualTo(5);
        assertThat(inventory.getTotalStock(pId)).isEqualTo(20L);

        // Sổ kho đối soát: SUM(delta) của sản phẩm = 20
        assertThat(movements.sumDeltaByProductId(pId)).isEqualTo(20L);
    }

    @Test
    void adjustStock_dieuChinhThuCongHopLeVaChanGiaTriAm() {
        String pId = randomId();
        Variant v = new Variant(); v.setSize("XL"); v.setStock(10);
        inventory.syncVariantsFromAdmin(pId, List.of(v), "admin");

        // Điều chỉnh thành 18 (+8)
        int updated = inventory.adjustStock(pId, "XL", 18, "admin", "Kiểm kho định kỳ");
        assertThat(updated).isEqualTo(18);
        assertThat(inventory.getStock(pId, "XL")).isEqualTo(18);

        // Chặn điều chỉnh số lượng âm
        assertThatThrownBy(() -> inventory.adjustStock(pId, "XL", -2, "admin", "Lỗi"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Tồn kho không được âm");

        // Chặn điều chỉnh size không tồn tại
        assertThatThrownBy(() -> inventory.adjustStock(pId, "XXL", 10, "admin", "Không có"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Không tìm thấy biến thể");
    }

    @Test
    void reserveStockVaReleaseStock_thanhCongVaGhiSoKho() {
        String pId = randomId();
        Variant v = new Variant(); v.setSize("M"); v.setStock(10);
        inventory.syncVariantsFromAdmin(pId, List.of(v), "admin");
        String orderId = randomId();

        // Đặt hàng mua 3 cái
        inventory.reserveStock(pId, "M", 3, orderId, "customer_1");
        assertThat(inventory.getStock(pId, "M")).isEqualTo(7);
        assertThat(inventory.getSold(pId)).isEqualTo(3);

        // Đặt thêm 8 cái khi chỉ còn 7 -> bị từ chối
        assertThatThrownBy(() -> inventory.reserveStock(pId, "M", 8, randomId(), "customer_2"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("không đủ hàng trong kho (Còn: 7)");
        assertThat(inventory.getStock(pId, "M")).isEqualTo(7);

        // Khách hủy đơn orderId -> hoàn lại 3 cái
        inventory.releaseStock(pId, "M", 3, orderId, "customer_1", InventoryMovementReason.ORDER_CANCELLED, "Khách đổi ý");
        assertThat(inventory.getStock(pId, "M")).isEqualTo(10);
        assertThat(inventory.getSold(pId)).isZero();

        // Đối soát sổ kho: SUM(delta) = 10 (ban đầu 10 - 3 + 3 = 10)
        assertThat(movements.sumDeltaByProductId(pId)).isEqualTo(10L);
    }

    @Test
    void testDongThoi_10LuongCungMuaMonTonKhoBang1_dung1LuongThanhCong() throws Exception {
        String pId = randomId();
        Variant v = new Variant(); v.setSize("S"); v.setStock(1); // Chỉ có DUY NHẤT 1 sản phẩm
        inventory.syncVariantsFromAdmin(pId, List.of(v), "admin");

        int threadCount = 10;
        ExecutorService pool = Executors.newFixedThreadPool(threadCount);
        CountDownLatch startSignal = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger failCount = new AtomicInteger(0);
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < threadCount; i++) {
            final String orderId = randomId();
            final String customerId = "cust_" + i;
            futures.add(pool.submit(() -> {
                try {
                    startSignal.await();
                    new TransactionTemplate(txManager).executeWithoutResult(status -> {
                        inventory.reserveStock(pId, "S", 1, orderId, customerId);
                    });
                    successCount.incrementAndGet();
                } catch (Exception e) {
                    failCount.incrementAndGet();
                }
            }));
        }

        startSignal.countDown(); // Bắn tín hiệu 10 luồng cùng lao vào mua cùng lúc
        for (Future<?> f : futures) {
            f.get();
        }
        pool.shutdown();

        // KẾT QUẢ BẮT BUỘC CHUẨN THỰC TẾ:
        // Đúng 1 luồng thành công, 9 luồng bị từ chối vì hết hàng
        assertThat(successCount.get()).isEqualTo(1);
        assertThat(failCount.get()).isEqualTo(9);

        // Tồn kho cuối cùng phải bằng 0 (TUYỆT ĐỐI KHÔNG ÂM)
        assertThat(inventory.getStock(pId, "S")).isZero();
        assertThat(inventory.getSold(pId)).isEqualTo(1);

        // Sổ kho đối soát: MIGRATION +1, ORDER_PLACED -1 -> SUM(delta) = 0 == stock = 0
        assertThat(movements.sumDeltaByProductId(pId)).isZero();
    }

    @Test
    void hydrateVariants_napDungDuLieuTuPostgreSqlVaoProduct() {
        String pId = randomId();
        Variant vS = new Variant(); vS.setSize("S"); vS.setStock(12);
        Variant vM = new Variant(); vM.setSize("M"); vM.setStock(24);
        inventory.syncVariantsFromAdmin(pId, List.of(vS, vM), "admin");
        new TransactionTemplate(txManager).execute(s -> sales.addSold(pId, 8, java.time.Instant.now()));

        // Giả lập đối tượng Product đọc từ MongoDB (có thể chưa đồng bộ hoặc stock cũ)
        Product mongoProduct = new Product();
        mongoProduct.setId(pId);
        mongoProduct.setName("Váy hoa nhí");
        mongoProduct.setSold(0); // Chưa update ở MongoDB

        inventory.hydrateVariants(mongoProduct);

        assertThat(mongoProduct.getSold()).isEqualTo(8);
        assertThat(mongoProduct.getVariants()).hasSize(2);
        // Thứ tự size chuẩn cửa hàng (S trước M), KHÔNG sắp theo chữ cái (trước đây ra M, S / L, M, S, XL)
        assertThat(mongoProduct.getVariants()).extracting(Variant::getSize).containsExactly("S", "M");
        assertThat(mongoProduct.getVariants()).extracting(Variant::getStock).containsExactly(12, 24);
    }

    @Test
    void hydrateVariants_giuThuTuSizeAdminDaNhap_tonKhoLayTuPostgres() {
        String pId = randomId();
        Variant xl = new Variant(); xl.setSize("XL"); xl.setStock(1);
        Variant s = new Variant(); s.setSize("S"); s.setStock(2);
        Variant l = new Variant(); l.setSize("L"); l.setStock(3);
        Variant m = new Variant(); m.setSize("M"); m.setStock(4);
        inventory.syncVariantsFromAdmin(pId, List.of(xl, s, l, m), "admin");

        Product mongoProduct = new Product();
        mongoProduct.setId(pId);
        Variant ms = new Variant(); ms.setSize("S"); ms.setStock(99);   // bản sao MongoDB cũ: thứ tự S, M, L, XL
        Variant mm = new Variant(); mm.setSize("M"); mm.setStock(99);
        Variant ml = new Variant(); ml.setSize("L"); ml.setStock(99);
        Variant mxl = new Variant(); mxl.setSize("XL"); mxl.setStock(99);
        mongoProduct.setVariants(new java.util.ArrayList<>(List.of(ms, mm, ml, mxl)));

        inventory.hydrateVariants(mongoProduct);
        assertThat(mongoProduct.getVariants()).extracting(Variant::getSize).containsExactly("S", "M", "L", "XL");
        assertThat(mongoProduct.getVariants()).extracting(Variant::getStock).as("tồn kho từ PostgreSQL").containsExactly(2, 4, 3, 1);
    }
}
