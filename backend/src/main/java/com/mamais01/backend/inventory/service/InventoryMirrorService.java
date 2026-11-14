package com.mamais01.backend.inventory.service;

import com.mamais01.backend.common.outbox.OutboxEventEntity;
import com.mamais01.backend.common.outbox.OutboxHandler;
import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.repository.InventoryMovementJpaRepository;
import com.mamais01.backend.inventory.repository.ProductSalesJpaRepository;
import com.mamais01.backend.inventory.repository.ProductVariantJpaRepository;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.data.mongodb.core.query.Query.query;

/**
 * Giữ bản sao tồn kho / đã bán trong MongoDB khớp với PostgreSQL (nguồn gốc).
 *
 * <ul>
 *   <li>Xử lý sự kiện outbox {@value #EVENT_STOCK_CHANGED}: đọc dữ liệu MỚI NHẤT ở PostgreSQL rồi ghi đè bản sao MongoDB
 *       (chạy lại bao nhiêu lần cũng ra cùng kết quả). Bản sao dùng cho lọc "còn hàng", lọc size, sắp xếp bán chạy.</li>
 *   <li>Đối soát định kỳ: so bản sao với PostgreSQL (lệch thì sửa bản sao) và kiểm tra sổ kho (tổng biến động phải
 *       bằng tồn kho; lệch thì báo, KHÔNG tự sửa vì cần người kiểm tra).</li>
 * </ul>
 */
@Service
public class InventoryMirrorService implements OutboxHandler {

    public static final String AGGREGATE = "PRODUCT";
    public static final String EVENT_STOCK_CHANGED = "StockChanged";
    private static final Logger log = LoggerFactory.getLogger(InventoryMirrorService.class);

    private final ProductVariantJpaRepository variants;
    private final ProductSalesJpaRepository sales;
    private final InventoryMovementJpaRepository movements;
    private final MongoTemplate mongo;
    private final boolean scheduledReconciliationEnabled;

    private final org.springframework.context.ApplicationEventPublisher events;

    public InventoryMirrorService(ProductVariantJpaRepository variants, ProductSalesJpaRepository sales,
                                  InventoryMovementJpaRepository movements, MongoTemplate mongo,
                                  @Value("${inventory.reconciliation.enabled:true}") boolean scheduledReconciliationEnabled,
                                  org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
        this.scheduledReconciliationEnabled = scheduledReconciliationEnabled;
        this.variants = variants;
        this.sales = sales;
        this.movements = movements;
        this.mongo = mongo;
    }

    /** Kết quả đối soát (trả cho admin / ghi log). */
    public record ReconciliationReport(int productsChecked, int mirrorMismatches, int mirrorFixed,
                                       int productsWithoutInventory, int ledgerMismatches,
                                       int orphanInventory, int orphanRemoved, List<String> details) {
    }

    @Override
    public String eventType() {
        return EVENT_STOCK_CHANGED;
    }

    @Override
    public void handle(OutboxEventEntity event) {
        syncProductToMongo(event.getAggregateId());
    }

    /**
     * Ghi đè tồn kho + đã bán của 1 sản phẩm trong MongoDB bằng số liệu PostgreSQL. Giữ thứ tự size đang có
     * trong MongoDB (thứ tự admin nhập), size mới thêm xếp sau theo thứ tự size chuẩn.
     * @return false nếu sản phẩm không còn trong MongoDB (đã bị xóa) — không coi là lỗi.
     */
    @Transactional(readOnly = true)
    public boolean syncProductToMongo(String productId) {
        Product doc = mongo.findById(productId, Product.class);
        if (doc == null) return false;
        List<ProductVariantEntity> pg = variants.findByProductId(productId);
        int sold = sales.findById(productId).map(ProductSalesEntity::getSold).orElse(0);
        mongo.updateFirst(query(where("_id").is(doc.getId())),
                new Update().set("variants", merge(doc.getVariants(), pg)).set("sold", sold), Product.class);
        // Lọc "còn hàng" / sắp xếp "bán chạy" đọc bản sao này → bỏ cache lần nữa sau khi bản sao đã mới (6.1)
        events.publishEvent(new com.mamais01.backend.event.CatalogChangedEvent("mirror " + productId));
        return true;
    }

    /** Ghép danh sách size: giữ thứ tự MongoDB, lấy tồn kho / SKU từ PostgreSQL; size chỉ có ở PostgreSQL thêm vào cuối. */
    static List<Variant> merge(List<Variant> mongoVariants, List<ProductVariantEntity> pg) {
        Map<String, ProductVariantEntity> bySize = new HashMap<>();
        for (ProductVariantEntity v : pg) bySize.put(key(v.getSize()), v);
        List<Variant> result = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Variant m : mongoVariants == null ? List.<Variant>of() : mongoVariants) {
            String k = key(m.getSize());
            if (!seen.add(k)) continue;
            ProductVariantEntity p = bySize.get(k);
            result.add(variant(m.getSize(), p == null ? 0 : p.getStock(), p == null ? m.getSku() : p.getSku()));
        }
        pg.stream().filter(p -> !seen.contains(key(p.getSize())))
                .sorted((a, b) -> SizeOrder.COMPARATOR.compare(a.getSize(), b.getSize()))
                .forEach(p -> result.add(variant(p.getSize(), p.getStock(), p.getSku())));
        return result;
    }

    /**
     * Đối soát toàn bộ. {@code fix = true}: sửa bản sao MongoDB bị lệch (PostgreSQL là nguồn gốc) và dọn tồn kho / số
     * đã bán MỒ CÔI (sản phẩm không còn trong MongoDB — do xóa cứng trước khi có xóa mềm ở 7.2) nhưng CHỈ khi không có
     * lịch sử kho (sổ kho giữ nguyên làm bằng chứng; khóa ngoại cũng chặn xóa biến thể đã có biến động).
     */
    @Transactional
    public ReconciliationReport reconcile(boolean fix) {
        Map<String, List<ProductVariantEntity>> pgByProduct = variants.findAll().stream()
                .collect(Collectors.groupingBy(ProductVariantEntity::getProductId));
        Map<String, Integer> soldByProduct = sales.findAll().stream()
                .collect(Collectors.toMap(ProductSalesEntity::getProductId, ProductSalesEntity::getSold));

        List<String> details = new ArrayList<>();
        int checked = 0, mismatched = 0, fixed = 0, withoutInventory = 0;
        java.util.Set<String> inMongo = new java.util.HashSet<>();
        for (Product doc : mongo.findAll(Product.class)) {
            checked++;
            inMongo.add(doc.getId());
            List<ProductVariantEntity> pg = pgByProduct.getOrDefault(doc.getId(), List.of());
            boolean hasMongoVariants = doc.getVariants() != null && !doc.getVariants().isEmpty();
            if (pg.isEmpty()) {
                if (hasMongoVariants) {
                    withoutInventory++;
                    details.add("Sản phẩm " + doc.getId() + " có size ở MongoDB nhưng chưa có tồn kho ở PostgreSQL");
                }
                continue;
            }
            int pgSold = soldByProduct.getOrDefault(doc.getId(), 0);
            boolean stockDiffers = !sameStock(doc.getVariants(), pg);
            boolean soldDiffers = !Objects.equals(doc.getSold() == null ? 0 : doc.getSold(), pgSold);
            if (stockDiffers || soldDiffers) {
                mismatched++;
                details.add("Bản sao MongoDB lệch: sản phẩm " + doc.getId() + (stockDiffers ? " (tồn kho)" : "") + (soldDiffers ? " (đã bán)" : ""));
                if (fix && syncProductToMongo(doc.getId())) fixed++;
            }
        }

        java.util.Set<String> orphanIds = new java.util.TreeSet<>(pgByProduct.keySet());
        orphanIds.addAll(soldByProduct.keySet());
        orphanIds.removeAll(inMongo);
        int orphanRemoved = 0;
        // Chốt an toàn: MongoDB trả về rỗng / thiếu bất thường (trỏ nhầm CSDL, lỗi đọc) → mọi tồn kho sẽ bị coi là mồ côi.
        // Mồ côi > 20% số sản phẩm (và > 5) → chỉ báo cáo, KHÔNG xóa gì.
        boolean safeToRemove = orphanIds.size() <= Math.max(5, inMongo.size() / 5);
        if (fix && !safeToRemove && !orphanIds.isEmpty()) {
            details.add("KHÔNG dọn tồn kho mồ côi: số lượng bất thường (" + orphanIds.size() + " / " + inMongo.size()
                    + " sản phẩm MongoDB) — kiểm tra kết nối MongoDB trước");
        }
        for (String pid : orphanIds) {
            boolean history = movements.existsByProductId(pid);
            details.add("Tồn kho mồ côi: sản phẩm " + pid + " không còn trong MongoDB ("
                    + pgByProduct.getOrDefault(pid, List.of()).size() + " size, đã bán " + soldByProduct.getOrDefault(pid, 0)
                    + (history ? ", có sổ kho → giữ lại" : ", không có lịch sử") + ")");
            if (fix && safeToRemove && !history) {
                variants.deleteAll(pgByProduct.getOrDefault(pid, List.of()));
                sales.findById(pid).ifPresent(sales::delete);
                orphanRemoved++;
            }
        }

        List<Object[]> ledger = movements.findLedgerMismatches();
        for (Object[] row : ledger) {
            details.add("Sổ kho lệch: biến thể " + row[0] + " (sản phẩm " + row[1] + ", size " + row[2] + "): tồn " + row[3]
                    + " nhưng tổng biến động " + row[4]);
        }
        ReconciliationReport report = new ReconciliationReport(checked, mismatched, fixed, withoutInventory, ledger.size(),
                orphanIds.size(), orphanRemoved, details);
        if (mismatched > 0 || withoutInventory > 0 || !ledger.isEmpty() || !orphanIds.isEmpty()) {
            log.warn("[đối soát kho] kiểm {} sản phẩm: bản sao lệch {} (đã sửa {}), chưa có tồn kho PostgreSQL {}, sổ kho lệch {}, "
                    + "tồn kho mồ côi {} (đã dọn {})", checked, mismatched, fixed, withoutInventory, ledger.size(),
                    orphanIds.size(), orphanRemoved);
            details.forEach(d -> log.warn("[đối soát kho] {}", d));
        } else {
            log.info("[đối soát kho] kiểm {} sản phẩm: khớp hoàn toàn", checked);
        }
        return report;
    }

    /** Mỗi giờ (phút 15) tự đối soát và sửa bản sao. Tắt được bằng inventory.reconciliation.enabled=false. */
    @Scheduled(cron = "${inventory.reconciliation.cron:0 15 * * * *}", zone = "Asia/Ho_Chi_Minh")
    public void scheduledReconciliation() {
        if (!scheduledReconciliationEnabled) return;
        try {
            reconcile(true);
        } catch (Exception e) {
            log.warn("[đối soát kho] không chạy được: {}", e.getMessage());
        }
    }

    private static boolean sameStock(List<Variant> mongoVariants, List<ProductVariantEntity> pg) {
        Map<String, Integer> m = new HashMap<>();
        for (Variant v : mongoVariants == null ? List.<Variant>of() : mongoVariants) {
            m.put(key(v.getSize()), v.getStock() == null ? 0 : v.getStock());
        }
        Map<String, Integer> p = new HashMap<>();
        for (ProductVariantEntity v : pg) p.put(key(v.getSize()), v.getStock());
        return m.equals(p);
    }

    private static Variant variant(String size, int stock, String sku) {
        Variant v = new Variant();
        v.setSize(size);
        v.setStock(stock);
        v.setSku(sku);
        return v;
    }

    private static String key(String size) {
        return size == null ? "" : size.trim().toUpperCase();
    }
}
