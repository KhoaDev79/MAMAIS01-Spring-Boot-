package com.mamais01.backend.inventory.service;

import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord;
import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord.VariantImportRecord;
import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import com.mamais01.backend.inventory.repository.InventoryMovementJpaRepository;
import com.mamais01.backend.inventory.repository.ProductSalesJpaRepository;
import com.mamais01.backend.inventory.repository.ProductVariantJpaRepository;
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

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử dịch vụ nhập tồn kho từ MongoDB sang PostgreSQL trên container thật:
 * Tạo mới, chạy lại không đổi (idempotent), không ghi đè nếu đã có, đối soát sổ kho.
 */
@DataJpaTest(properties = "spring.jpa.hibernate.ddl-auto=validate")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(InventoryImportService.class)
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class InventoryImportTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @Autowired InventoryImportService importer;
    @Autowired ProductVariantJpaRepository variants;
    @Autowired ProductSalesJpaRepository sales;
    @Autowired InventoryMovementJpaRepository movements;

    private static String randomId() {
        return new ObjectId().toHexString();
    }

    @Test
    void upsertLanDau_taoBienTheVaGhiSoKhoChoTonLonHonKhong() {
        String pId = randomId();
        ProductInventoryImportRecord record = new ProductInventoryImportRecord(
                pId, 15,
                List.of(
                        new VariantImportRecord(pId + "-S", "S", null, 10),
                        new VariantImportRecord(pId + "-M", "M", null, 20),
                        new VariantImportRecord(pId + "-L", "L", null, 0) // Hết hàng: không ghi movement vì delta <> 0
                )
        );

        InventoryImportService.Result result = importer.upsert(record, false);
        assertThat(result).isEqualTo(InventoryImportService.Result.CREATED);

        // Kiểm tra sales
        Optional<ProductSalesEntity> salesOpt = sales.findById(pId);
        assertThat(salesOpt).isPresent();
        assertThat(salesOpt.get().getSold()).isEqualTo(15);

        // Kiểm tra variants
        assertThat(variants.findByProductId(pId)).hasSize(3);
        assertThat(variants.sumStockByProductId(pId)).isEqualTo(30L);

        // Kiểm tra sổ kho: chỉ 2 movement được tạo cho S (10) và M (20), L (0) không tạo movement
        assertThat(movements.findByProductIdOrderByCreatedAtDesc(pId)).hasSize(2);
        assertThat(movements.sumDeltaByProductId(pId)).isEqualTo(30L);

        // Đối soát: export khớp với record
        Optional<ProductInventoryImportRecord> exported = importer.export(pId);
        assertThat(exported).isPresent();
        assertThat(InventoryImportService.sameData(exported.get(), record)).isTrue();
    }

    @Test
    void chayLaiLanHai_khongDoi_idempotent() {
        String pId = randomId();
        ProductInventoryImportRecord record = new ProductInventoryImportRecord(
                pId, 8,
                List.of(new VariantImportRecord(pId + "-XL", "XL", null, 12))
        );

        InventoryImportService.Result r1 = importer.upsert(record, false);
        assertThat(r1).isEqualTo(InventoryImportService.Result.CREATED);

        long movementsBefore = movements.count();

        // Chạy lại lần 2 với cùng dữ liệu
        InventoryImportService.Result r2 = importer.upsert(record, false);
        assertThat(r2).isEqualTo(InventoryImportService.Result.UNCHANGED);

        // Sổ kho không bị ghi thêm dòng nào
        assertThat(movements.count()).isEqualTo(movementsBefore);
    }

    @Test
    void khongGhiDeNeuChuaChoPhep() {
        String pId = randomId();
        ProductInventoryImportRecord original = new ProductInventoryImportRecord(
                pId, 5,
                List.of(new VariantImportRecord(pId + "-S", "S", null, 10))
        );
        importer.upsert(original, false);

        // Dữ liệu mới thay đổi (ví dụ MongoDB có thay đổi nhưng PostgreSQL đã là nguồn chuẩn)
        ProductInventoryImportRecord changed = new ProductInventoryImportRecord(
                pId, 20,
                List.of(new VariantImportRecord(pId + "-S", "S", null, 30))
        );

        InventoryImportService.Result r = importer.upsert(changed, false);
        assertThat(r).isEqualTo(InventoryImportService.Result.KEPT_TARGET);

        // Dữ liệu trong PostgreSQL giữ nguyên
        assertThat(sales.findById(pId).orElseThrow().getSold()).isEqualTo(5);
        assertThat(variants.findByProductIdAndSize(pId, "S").orElseThrow().getStock()).isEqualTo(10);
    }

    @Test
    void ghiDeKhiBatCo_capNhatSoKhoChinhXac() {
        String pId = randomId();
        ProductInventoryImportRecord original = new ProductInventoryImportRecord(
                pId, 5,
                List.of(new VariantImportRecord(pId + "-M", "M", null, 10))
        );
        importer.upsert(original, false);

        // Đổi stock từ 10 thành 16 (delta = +6)
        ProductInventoryImportRecord updated = new ProductInventoryImportRecord(
                pId, 7,
                List.of(new VariantImportRecord(pId + "-M", "M", null, 16))
        );

        InventoryImportService.Result r = importer.upsert(updated, true);
        assertThat(r).isEqualTo(InventoryImportService.Result.UPDATED);

        assertThat(sales.findById(pId).orElseThrow().getSold()).isEqualTo(7);
        assertThat(variants.findByProductIdAndSize(pId, "M").orElseThrow().getStock()).isEqualTo(16);

        // Sổ kho có 2 dòng: dòng 1 là +10, dòng 2 là +6 -> tổng delta = 16 = tồn kho!
        assertThat(movements.findByProductIdOrderByCreatedAtDesc(pId)).hasSize(2);
        assertThat(movements.sumDeltaByProductId(pId)).isEqualTo(16L);
    }
}

