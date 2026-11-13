package com.mamais01.backend.inventory.repository;

import com.mamais01.backend.inventory.entity.InventoryMovementEntity;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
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

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử các repository của module inventory trên PostgreSQL thật (Testcontainers),
 * schema được khởi tạo và kiểm tra bằng Flyway với spring.jpa.hibernate.ddl-auto=validate.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class InventoryRepositoryTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired ProductVariantJpaRepository variants;
    @Autowired ProductSalesJpaRepository sales;
    @Autowired InventoryMovementJpaRepository movements;
    @Autowired PlatformTransactionManager txManager;

    private static String randomId() {
        return new ObjectId().toHexString();
    }

    private ProductVariantEntity createVariant(String productId, String sku, String size, String color, int stock) {
        ProductVariantEntity v = new ProductVariantEntity(productId, sku, size, color, stock);
        return new TransactionTemplate(txManager).execute(s -> variants.saveAndFlush(v));
    }

    @Test
    void luuVaDocBienThe_thanhCong() {
        String pId = randomId();
        String sku = pId + "-S";
        ProductVariantEntity v = createVariant(pId, sku, "S", null, 15);

        assertThat(v.getId()).isNotNull();
        assertThat(v.getVersion()).isZero();

        Optional<ProductVariantEntity> found = variants.findBySku(sku);
        assertThat(found).isPresent();
        assertThat(found.get().getStock()).isEqualTo(15);
        assertThat(found.get().getProductId()).isEqualTo(pId);
        assertThat(found.get().getSize()).isEqualTo("S");
        assertThat(found.get().getColor()).isNull();

        Optional<ProductVariantEntity> bySize = variants.findByProductIdAndSize(pId, "S");
        assertThat(bySize).isPresent();
        assertThat(bySize.get().getId()).isEqualTo(v.getId());
    }

    @Test
    void chanSkuTrungLap() {
        String pId1 = randomId();
        String pId2 = randomId();
        String sameSku = "SKU-DUPLICATE-TEST";

        createVariant(pId1, sameSku, "M", null, 10);

        assertThatThrownBy(() -> createVariant(pId2, sameSku, "L", null, 5))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void chanTrungOption_productIdVaSizeVaColor() {
        String pId = randomId();
        createVariant(pId, pId + "-XL-1", "XL", null, 8);

        // Cùng productId, cùng size XL, cùng color = null -> vi phạm ràng buộc ux_product_variants_option
        assertThatThrownBy(() -> createVariant(pId, pId + "-XL-2", "XL", null, 4))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void chanTonKhoAm_bangRangBuocCheck() {
        String pId = randomId();
        assertThatThrownBy(() -> createVariant(pId, pId + "-NEGATIVE", "S", null, -5))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void truTonKhoNguyenTu_thanhCongVaThatBaiKhiKhongDu() {
        String pId = randomId();
        ProductVariantEntity v = createVariant(pId, pId + "-ATOMIC", "M", null, 10);
        Long id = v.getId();
        Instant now = Instant.now();

        // Trừ 4 khi đang có 10 -> thành công (1 row)
        int updated1 = new TransactionTemplate(txManager).execute(s -> variants.decrementStock(id, 4, now));
        assertThat(updated1).isEqualTo(1);

        ProductVariantEntity after1 = variants.findById(id).orElseThrow();
        assertThat(after1.getStock()).isEqualTo(6);
        assertThat(after1.getVersion()).isEqualTo(1L);

        // Trừ 7 khi chỉ còn 6 -> thất bại (0 row), stock giữ nguyên 6
        int updated2 = new TransactionTemplate(txManager).execute(s -> variants.decrementStock(id, 7, now));
        assertThat(updated2).isZero();

        ProductVariantEntity after2 = variants.findById(id).orElseThrow();
        assertThat(after2.getStock()).isEqualTo(6);
        assertThat(after2.getVersion()).isEqualTo(1L);
    }

    @Test
    void hoanTonKhoNguyenTu_tangStockVaVersion() {
        String pId = randomId();
        ProductVariantEntity v = createVariant(pId, pId + "-RESTOCK", "L", null, 5);
        Long id = v.getId();
        Instant now = Instant.now();

        int updated = new TransactionTemplate(txManager).execute(s -> variants.incrementStock(id, 3, now));
        assertThat(updated).isEqualTo(1);

        ProductVariantEntity reloaded = variants.findById(id).orElseThrow();
        assertThat(reloaded.getStock()).isEqualTo(8);
        assertThat(reloaded.getVersion()).isEqualTo(1L);
    }

    @Test
    void khoaLacQuan_versionXungDotKhiHaiAdminCungSua() {
        String pId = randomId();
        ProductVariantEntity v = createVariant(pId, pId + "-OPTIMISTIC", "S", null, 20);

        // Admin 1 và Admin 2 cùng nạp phiên bản version = 0
        ProductVariantEntity admin1 = variants.findById(v.getId()).orElseThrow();
        ProductVariantEntity admin2 = variants.findById(v.getId()).orElseThrow();

        // Admin 1 sửa thành công -> version lên 1
        admin1.setStock(25);
        new TransactionTemplate(txManager).execute(s -> variants.saveAndFlush(admin1));

        // Admin 2 cố lưu trên bản ghi version = 0 -> xung đột khóa lạc quan
        admin2.setStock(30);
        assertThatThrownBy(() -> new TransactionTemplate(txManager).execute(s -> variants.saveAndFlush(admin2)))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);
    }

    @Test
    void tongTonKhoCuaSanPham() {
        String pId = randomId();
        createVariant(pId, pId + "-S", "S", null, 10);
        createVariant(pId, pId + "-M", "M", null, 25);
        createVariant(pId, pId + "-L", "L", null, 15);

        long total = variants.sumStockByProductId(pId);
        assertThat(total).isEqualTo(50L);
    }

    @Test
    void productSales_addSoldVaDecrementSold() {
        String pId = randomId();
        Instant now = Instant.now();

        // Thêm sold lần 1 (upsert bản ghi mới)
        int updated1 = new TransactionTemplate(txManager).execute(s -> sales.addSold(pId, 5, now));
        assertThat(updated1).isEqualTo(1);

        ProductSalesEntity s1 = sales.findById(pId).orElseThrow();
        assertThat(s1.getSold()).isEqualTo(5);

        // Thêm sold lần 2 (cộng dồn)
        int updated2 = new TransactionTemplate(txManager).execute(s -> sales.addSold(pId, 3, now));
        assertThat(updated2).isEqualTo(1);

        ProductSalesEntity s2 = sales.findById(pId).orElseThrow();
        assertThat(s2.getSold()).isEqualTo(8);

        // Giảm sold khi đơn hủy (trừ 2)
        int dec1 = new TransactionTemplate(txManager).execute(s -> sales.decrementSold(pId, 2, now));
        assertThat(dec1).isEqualTo(1);

        ProductSalesEntity s3 = sales.findById(pId).orElseThrow();
        assertThat(s3.getSold()).isEqualTo(6);

        // Giảm sold vượt mức (trừ 10 khi chỉ có 6) -> 0 row, sold giữ nguyên 6
        int dec2 = new TransactionTemplate(txManager).execute(s -> sales.decrementSold(pId, 10, now));
        assertThat(dec2).isZero();
        assertThat(sales.findById(pId).orElseThrow().getSold()).isEqualTo(6);
    }

    @Test
    void soBienDongKho_luuVaDoiSoatTongDeltaBangTonKho() {
        String pId = randomId();
        ProductVariantEntity v = createVariant(pId, pId + "-AUDIT", "M", null, 10);
        Long variantId = v.getId();
        String orderId = randomId();

        // 1. Nhập kho ban đầu (MIGRATION +10, stock_after = 10)
        InventoryMovementEntity m1 = new InventoryMovementEntity(
                variantId, pId, "M", 10, 10,
                InventoryMovementReason.MIGRATION, null, "system", "Di chuyển dữ liệu ban đầu");
        new TransactionTemplate(txManager).execute(s -> movements.saveAndFlush(m1));

        // 2. Khách đặt mua (ORDER_PLACED -3, stock_after = 7)
        InventoryMovementEntity m2 = new InventoryMovementEntity(
                variantId, pId, "M", -3, 7,
                InventoryMovementReason.ORDER_PLACED, orderId, "customer", "Đơn hàng " + orderId);
        new TransactionTemplate(txManager).execute(s -> movements.saveAndFlush(m2));

        // 3. Khách hủy đơn hoàn hàng (ORDER_CANCELLED +1, stock_after = 8)
        InventoryMovementEntity m3 = new InventoryMovementEntity(
                variantId, pId, "M", 1, 8,
                InventoryMovementReason.ORDER_CANCELLED, orderId, "customer", "Hủy 1 món đơn " + orderId);
        new TransactionTemplate(txManager).execute(s -> movements.saveAndFlush(m3));

        // Kiểm tra tra cứu theo variantId và orderId
        List<InventoryMovementEntity> list = movements.findByVariantIdOrderByCreatedAtDesc(variantId);
        assertThat(list).hasSize(3);

        List<InventoryMovementEntity> byOrder = movements.findByOrderId(orderId);
        assertThat(byOrder).hasSize(2);

        // Đối soát nghiệp vụ: SUM(delta) của variant = 10 - 3 + 1 = 8
        long totalDelta = movements.sumDeltaByVariantId(variantId);
        assertThat(totalDelta).isEqualTo(8L);

        // Kiểm tra ràng buộc delta <> 0
        InventoryMovementEntity invalidDelta = new InventoryMovementEntity(
                variantId, pId, "M", 0, 8,
                InventoryMovementReason.ADMIN_ADJUST, null, "admin", "delta bằng 0");
        assertThatThrownBy(() -> new TransactionTemplate(txManager).execute(s -> movements.saveAndFlush(invalidDelta)))
                .isInstanceOf(DataIntegrityViolationException.class);

        // Kiểm tra ràng buộc stock_after >= 0
        InventoryMovementEntity invalidStockAfter = new InventoryMovementEntity(
                variantId, pId, "M", -20, -12,
                InventoryMovementReason.ADMIN_ADJUST, null, "admin", "stock âm");
        assertThatThrownBy(() -> new TransactionTemplate(txManager).execute(s -> movements.saveAndFlush(invalidStockAfter)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}

