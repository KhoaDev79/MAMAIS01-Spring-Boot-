package com.mamais01.backend.inventory.dto;

import java.util.List;

/**
 * Dữ liệu chuyển đổi tồn kho và số lượng đã bán của 1 sản phẩm từ MongoDB sang PostgreSQL.
 */
public record ProductInventoryImportRecord(
        String productId,
        int sold,
        List<VariantImportRecord> variants
) {
    public record VariantImportRecord(
            String sku,
            String size,
            String color,
            int stock
    ) {}
}

