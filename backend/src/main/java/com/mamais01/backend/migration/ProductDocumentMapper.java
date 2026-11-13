package com.mamais01.backend.migration;

import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord;
import com.mamais01.backend.inventory.dto.ProductInventoryImportRecord.VariantImportRecord;
import org.bson.Document;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Đọc 1 document {@code products} của MongoDB thành {@link ProductInventoryImportRecord}
 * để di chuyển tồn kho và số lượng đã bán sang PostgreSQL.
 * <p>
 * Lưu ý đặc thù dữ liệu: Toàn bộ 44 biến thể ở MongoDB hiện tại đều thiếu SKU → tự động sinh
 * SKU chuẩn dạng {@code <productId>-<size>} (viết hoa, không khoảng trắng thừa).
 * Tồn kho theo size (P3): cột color để {@code null}.
 */
final class ProductDocumentMapper {

    private ProductDocumentMapper() {
    }

    static ProductInventoryImportRecord map(Document d) {
        String productId = UserDocumentMapper.idOf(d.get("_id"));
        if (productId == null || productId.isBlank()) {
            throw new IllegalArgumentException("thiếu productId (_id)");
        }

        int sold = 0;
        if (d.get("sold") instanceof Number n) {
            sold = n.intValue();
        }
        if (sold < 0) {
            throw new IllegalArgumentException("sold không được âm: " + sold);
        }

        List<VariantImportRecord> variants = new ArrayList<>();
        Set<String> seenSizes = new HashSet<>();

        List<?> rawVariants = d.getList("variants", Object.class, List.of());
        for (Object item : rawVariants) {
            if (!(item instanceof Document vDoc)) {
                continue;
            }

            String size = vDoc.getString("size");
            if (size == null || size.isBlank()) {
                throw new IllegalArgumentException("biến thể thiếu size trong sản phẩm " + productId);
            }
            size = size.trim().toUpperCase();

            if (!seenSizes.add(size)) {
                throw new IllegalArgumentException("trùng lặp size " + size + " trong sản phẩm " + productId);
            }

            int stock = 0;
            if (vDoc.get("stock") instanceof Number n) {
                stock = n.intValue();
            }
            if (stock < 0) {
                throw new IllegalArgumentException("tồn kho không được âm: " + stock + " (size: " + size + ")");
            }

            String sku = vDoc.getString("sku");
            if (sku == null || sku.isBlank()) {
                // Tự động sinh SKU duy nhất theo chuẩn <productId>-<size>
                sku = productId + "-" + size;
            } else {
                sku = sku.trim().toUpperCase();
            }

            variants.add(new VariantImportRecord(sku, size, null, stock));
        }

        return new ProductInventoryImportRecord(productId, sold, variants);
    }
}

