package com.mamais01.backend.inventory.service;

import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord;
import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord.VariantImportRecord;
import com.mamais01.backend.inventory.entity.InventoryMovementEntity;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.repository.InventoryMovementJpaRepository;
import com.mamais01.backend.inventory.repository.ProductSalesJpaRepository;
import com.mamais01.backend.inventory.repository.ProductVariantJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Dịch vụ nhập tồn kho và số lượng đã bán từ MongoDB sang PostgreSQL.
 * Chạy lại an toàn (Idempotent), ghi nhận sổ kho ban đầu cho từng biến thể có hàng.
 */
@Service
public class InventoryImportService {

    public enum Result { CREATED, UPDATED, UNCHANGED, KEPT_TARGET }

    private final ProductVariantJpaRepository variants;
    private final ProductSalesJpaRepository sales;
    private final InventoryMovementJpaRepository movements;

    public InventoryImportService(ProductVariantJpaRepository variants,
                                  ProductSalesJpaRepository sales,
                                  InventoryMovementJpaRepository movements) {
        this.variants = variants;
        this.sales = sales;
        this.movements = movements;
    }

    @Transactional
    public Result upsert(ProductInventoryImportRecord record, boolean overwriteExisting) {
        Optional<ProductInventoryImportRecord> current = export(record.productId());
        if (current.isPresent() && sameData(current.get(), record)) {
            return Result.UNCHANGED;
        }
        if (current.isPresent() && !overwriteExisting) {
            return Result.KEPT_TARGET;
        }

        boolean isNew = current.isEmpty();

        // 1. Cập nhật hoặc tạo số lượng đã bán (product_sales)
        ProductSalesEntity s = sales.findById(record.productId()).orElseGet(() -> {
            ProductSalesEntity newSales = new ProductSalesEntity();
            newSales.setProductId(record.productId());
            return newSales;
        });
        s.setSold(record.sold());
        s.setPreserveTimestamps(true);
        sales.saveAndFlush(s);

        // 2. Cập nhật hoặc tạo từng biến thể tồn kho (product_variants) & sổ kho (inventory_movements)
        for (VariantImportRecord v : record.variants()) {
            Optional<ProductVariantEntity> existingOpt = variants.findByProductIdAndSize(record.productId(), v.size())
                    .or(() -> variants.findBySku(v.sku()));

            if (existingOpt.isEmpty()) {
                ProductVariantEntity entity = new ProductVariantEntity(
                        record.productId(), v.sku(), v.size(), v.color(), v.stock());
                entity.setPreserveTimestamps(true);
                ProductVariantEntity saved = variants.saveAndFlush(entity);

                // Ghi sổ kho ban đầu nếu có tồn kho (> 0)
                if (v.stock() > 0) {
                    InventoryMovementEntity movement = new InventoryMovementEntity(
                            saved.getId(), record.productId(), v.size(), v.stock(), v.stock(),
                            InventoryMovementReason.MIGRATION, null, "migration",
                            "Di chuyển tồn kho ban đầu từ MongoDB");
                    movements.saveAndFlush(movement);
                }
            } else if (overwriteExisting) {
                ProductVariantEntity entity = existingOpt.get();
                int oldStock = entity.getStock();
                int delta = v.stock() - oldStock;

                entity.setSku(v.sku());
                entity.setSize(v.size());
                entity.setStock(v.stock());
                entity.setPreserveTimestamps(true);
                variants.saveAndFlush(entity);

                if (delta != 0) {
                    InventoryMovementEntity movement = new InventoryMovementEntity(
                            entity.getId(), record.productId(), v.size(), delta, v.stock(),
                            InventoryMovementReason.MIGRATION, null, "migration",
                            "Cập nhật tồn kho qua migration");
                    movements.saveAndFlush(movement);
                }
            }
        }

        return isNew ? Result.CREATED : Result.UPDATED;
    }

    /**
     * Xuất dữ liệu tồn kho và sold của 1 sản phẩm từ PostgreSQL để đối soát.
     */
    @Transactional(readOnly = true)
    public Optional<ProductInventoryImportRecord> export(String productId) {
        Optional<ProductSalesEntity> sOpt = sales.findById(productId);
        List<ProductVariantEntity> vList = variants.findByProductId(productId);

        if (sOpt.isEmpty() && vList.isEmpty()) {
            return Optional.empty();
        }

        int sold = sOpt.map(ProductSalesEntity::getSold).orElse(0);
        List<VariantImportRecord> vRecords = vList.stream()
                .sorted(Comparator.comparing(ProductVariantEntity::getSize))
                .map(v -> new VariantImportRecord(v.getSku(), v.getSize(), v.getColor(), v.getStock()))
                .toList();

        return Optional.of(new ProductInventoryImportRecord(productId, sold, vRecords));
    }

    /**
     * So khớp dữ liệu giữa 2 bản ghi để xác định có thay đổi không.
     */
    public static boolean sameData(ProductInventoryImportRecord a, ProductInventoryImportRecord b) {
        if (!a.productId().equals(b.productId()) || a.sold() != b.sold()) {
            return false;
        }
        if (a.variants().size() != b.variants().size()) {
            return false;
        }
        List<VariantImportRecord> sortedA = a.variants().stream().sorted(Comparator.comparing(VariantImportRecord::size)).toList();
        List<VariantImportRecord> sortedB = b.variants().stream().sorted(Comparator.comparing(VariantImportRecord::size)).toList();
        for (int i = 0; i < sortedA.size(); i++) {
            VariantImportRecord va = sortedA.get(i);
            VariantImportRecord vb = sortedB.get(i);
            if (!va.size().equals(vb.size()) || va.stock() != vb.stock() || !va.sku().equals(vb.sku())) {
                return false;
            }
        }
        return true;
    }

    @Transactional(readOnly = true)
    public long countVariants() {
        return variants.count();
    }

    @Transactional(readOnly = true)
    public long countSales() {
        return sales.count();
    }

    @Transactional(readOnly = true)
    public long countMovements() {
        return movements.count();
    }

    @Transactional(readOnly = true)
    public long totalStock() {
        return variants.sumAllStock();
    }

    @Transactional(readOnly = true)
    public long totalSold() {
        return sales.sumAllSold();
    }

    @Transactional(readOnly = true)
    public long totalDelta() {
        return movements.sumAllDelta();
    }
}

