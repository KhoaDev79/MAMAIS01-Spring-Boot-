package com.mamais01.backend.inventory.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.entity.InventoryMovementEntity;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.repository.InventoryMovementJpaRepository;
import com.mamais01.backend.inventory.repository.ProductSalesJpaRepository;
import com.mamais01.backend.inventory.repository.ProductVariantJpaRepository;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Cổng giao tiếp duy nhất cho toàn bộ nghiệp vụ tồn kho, số lượng đã bán và sổ kho.
 * Dữ liệu gốc (source of truth) lưu tại PostgreSQL.
 */
@Service
public class InventoryService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(InventoryService.class);

    private final ProductVariantJpaRepository variants;
    private final ProductSalesJpaRepository sales;
    private final InventoryMovementJpaRepository movements;
    private final OutboxService outbox;

    public InventoryService(ProductVariantJpaRepository variants,
                            ProductSalesJpaRepository sales,
                            InventoryMovementJpaRepository movements,
                            OutboxService outbox,
                            org.springframework.context.ApplicationEventPublisher events) {
        this.variants = variants;
        this.sales = sales;
        this.movements = movements;
        this.outbox = outbox;
        this.events = events;
    }

    private final org.springframework.context.ApplicationEventPublisher events;

    /** Ghi sự kiện "tồn kho đổi" CÙNG giao dịch → bản sao MongoDB được đồng bộ sau khi commit (B1). */
    private void stockChanged(String productId) {
        outbox.enqueue(InventoryMirrorService.AGGREGATE, productId, InventoryMirrorService.EVENT_STOCK_CHANGED,
                Map.of("productId", productId));
        // Trang sản phẩm đọc tồn kho PostgreSQL → bỏ cache cửa hàng ngay sau khi giao dịch commit (6.1)
        events.publishEvent(new com.mamais01.backend.event.CatalogChangedEvent("stock " + productId));
    }

    /** Tồn kho hiện tại đọc lại từ CSDL ngay sau câu UPDATE (đúng cả khi nhiều đơn cùng lúc). */
    private int currentStock(Long variantId) {
        return variants.findById(variantId).map(ProductVariantEntity::getStock).orElse(0);
    }

    /**
     * Lấy danh sách biến thể tồn kho của một sản phẩm từ PostgreSQL.
     */
    @Transactional(readOnly = true)
    public List<ProductVariantEntity> getVariantsByProductId(String productId) {
        return variants.findByProductId(productId);
    }

    /**
     * Tra cứu một biến thể cụ thể theo sản phẩm và kích thước.
     */
    @Transactional(readOnly = true)
    public Optional<ProductVariantEntity> getVariant(String productId, String size) {
        if (size == null) return Optional.empty();
        return variants.findByProductIdAndSize(productId, size.trim().toUpperCase());
    }

    /**
     * Lấy số lượng tồn kho của một biến thể cụ thể.
     */
    @Transactional(readOnly = true)
    public int getStock(String productId, String size) {
        return getVariant(productId, size).map(ProductVariantEntity::getStock).orElse(0);
    }

    /**
     * Lấy tổng số lượng tồn kho của tất cả biến thể của sản phẩm.
     */
    @Transactional(readOnly = true)
    public long getTotalStock(String productId) {
        return variants.sumStockByProductId(productId);
    }

    /**
     * Lấy số lượng đã bán của sản phẩm từ PostgreSQL.
     */
    @Transactional(readOnly = true)
    public int getSold(String productId) {
        return sales.findById(productId).map(ProductSalesEntity::getSold).orElse(0);
    }

    /**
     * Nạp (hydrate) tồn kho và số lượng đã bán mới nhất từ PostgreSQL vào đối tượng Product
     * trước khi trả về cho client (cho trang chi tiết sản phẩm hoặc chatbot).
     */
    @Transactional(readOnly = true)
    public void hydrateVariants(Product product) {
        if (product == null || product.getId() == null) return;
        List<ProductVariantEntity> vList = variants.findByProductId(product.getId());
        if (!vList.isEmpty()) {
            // Giữ thứ tự size admin đã nhập (S, M, L, XL...), chỉ thay tồn kho bằng số liệu PostgreSQL
            product.setVariants(InventoryMirrorService.merge(product.getVariants(), vList));
        }

        sales.findById(product.getId()).ifPresent(s -> product.setSold(s.getSold()));
    }

    /**
     * Nạp (hydrate) hàng loạt tồn kho và sold cho một danh sách sản phẩm (tránh N+1 truy vấn).
     */
    @Transactional(readOnly = true)
    public void hydrateVariantsBatch(Collection<Product> products) {
        if (products == null || products.isEmpty()) return;
        List<String> productIds = products.stream().map(Product::getId).filter(id -> id != null && !id.isBlank()).toList();
        if (productIds.isEmpty()) return;

        List<ProductVariantEntity> allVariants = variants.findByProductIdIn(productIds);
        Map<String, List<ProductVariantEntity>> variantsByProduct = new HashMap<>();
        for (ProductVariantEntity v : allVariants) {
            variantsByProduct.computeIfAbsent(v.getProductId(), k -> new ArrayList<>()).add(v);
        }

        List<ProductSalesEntity> allSales = sales.findAllById(productIds);
        Map<String, Integer> soldByProduct = new HashMap<>();
        for (ProductSalesEntity s : allSales) {
            soldByProduct.put(s.getProductId(), s.getSold());
        }

        for (Product p : products) {
            if (p.getId() == null) continue;
            List<ProductVariantEntity> vList = variantsByProduct.get(p.getId());
            if (vList != null && !vList.isEmpty()) {
                p.setVariants(InventoryMirrorService.merge(p.getVariants(), vList));
            }
            if (soldByProduct.containsKey(p.getId())) {
                p.setSold(soldByProduct.get(p.getId()));
            }
        }
    }

    /**
     * Đồng bộ danh sách biến thể khi Admin tạo mới hoặc cập nhật sản phẩm.
     * Mọi biến động tồn kho đều được ghi vào sổ kho với lý do ADMIN_ADJUST.
     */
    @Transactional
    public void syncVariantsFromAdmin(String productId, List<Variant> newVariants, String actor) {
        if (productId == null || newVariants == null) return;
        String safeActor = (actor == null || actor.isBlank()) ? "admin" : actor;

        Set<String> processedSizes = new HashSet<>();

        for (Variant v : newVariants) {
            if (v.getSize() == null || v.getSize().isBlank()) continue;
            String size = v.getSize().trim().toUpperCase();
            processedSizes.add(size);
            int stock = v.getStock() != null ? Math.max(0, v.getStock()) : 0;
            String sku = (v.getSku() != null && !v.getSku().isBlank())
                    ? v.getSku().trim().toUpperCase()
                    : productId + "-" + size;

            Optional<ProductVariantEntity> existingOpt = variants.findByProductIdAndSize(productId, size)
                    .or(() -> variants.findBySku(sku));

            if (existingOpt.isEmpty()) {
                ProductVariantEntity entity = new ProductVariantEntity(productId, sku, size, null, stock);
                ProductVariantEntity saved = variants.saveAndFlush(entity);

                if (stock > 0) {
                    InventoryMovementEntity movement = new InventoryMovementEntity(
                            saved.getId(), productId, size, stock, stock,
                            InventoryMovementReason.ADMIN_ADJUST, null, safeActor,
                            "Admin tạo biến thể mới size " + size);
                    movements.saveAndFlush(movement);
                }
            } else {
                ProductVariantEntity entity = existingOpt.get();
                int oldStock = entity.getStock();
                if (v.getBaseStock() != null) {
                    // Form gửi kèm tồn kho lúc mở → chỉ áp phần admin sửa lên tồn kho hiện tại (giữ số đã bán trong lúc đó)
                    stock = Math.max(0, oldStock + (stock - v.getBaseStock()));
                }
                int delta = stock - oldStock;

                entity.setSku(sku);
                entity.setSize(size);
                entity.setStock(stock);
                variants.saveAndFlush(entity);

                if (delta != 0) {
                    InventoryMovementEntity movement = new InventoryMovementEntity(
                            entity.getId(), productId, size, delta, stock,
                            InventoryMovementReason.ADMIN_ADJUST, null, safeActor,
                            "Admin cập nhật tồn kho size " + size + " (" + (delta > 0 ? "+" : "") + delta + ")");
                    movements.saveAndFlush(movement);
                }
            }
        }

        // Xử lý các size bị xóa khỏi danh sách mới: đặt stock = 0 và ghi nhận giảm kho
        List<ProductVariantEntity> allExisting = variants.findByProductId(productId);
        for (ProductVariantEntity existing : allExisting) {
            if (!processedSizes.contains(existing.getSize()) && existing.getStock() > 0) {
                int oldStock = existing.getStock();
                existing.setStock(0);
                variants.saveAndFlush(existing);

                InventoryMovementEntity movement = new InventoryMovementEntity(
                        existing.getId(), productId, existing.getSize(), -oldStock, 0,
                        InventoryMovementReason.ADMIN_ADJUST, null, safeActor,
                        "Admin xóa size " + existing.getSize() + " khỏi sản phẩm");
                movements.saveAndFlush(movement);
            }
        }
        stockChanged(productId);
    }

    /**
     * Admin điều chỉnh số lượng tồn kho của một biến thể cụ thể.
     */
    @Transactional
    public int adjustStock(String productId, String size, int newStock, String actor, String note) {
        if (newStock < 0) {
            throw ApiException.badRequest("Tồn kho không được âm: " + newStock);
        }
        String safeSize = size != null ? size.trim().toUpperCase() : "";
        ProductVariantEntity variant = variants.findByProductIdAndSize(productId, safeSize)
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy biến thể size " + safeSize + " của sản phẩm " + productId));

        int oldStock = variant.getStock();
        int delta = newStock - oldStock;
        variant.setStock(newStock);
        variants.saveAndFlush(variant);

        if (delta != 0) {
            InventoryMovementEntity movement = new InventoryMovementEntity(
                    variant.getId(), productId, safeSize, delta, newStock,
                    InventoryMovementReason.ADMIN_ADJUST, null,
                    actor != null ? actor : "admin",
                    note != null ? note : "Admin điều chỉnh tồn kho");
            movements.saveAndFlush(movement);
            stockChanged(productId);
        }

        return newStock;
    }

    /**
     * Trừ tồn kho nguyên tử có điều kiện khi đặt hàng (chống bán vượt kho).
     * Ghi nhận sổ kho với lý do ORDER_PLACED và tăng số lượng đã bán (sold).
     */
    @Transactional
    public void reserveStock(String productId, String size, int qty, String orderId, String actor) {
        if (qty <= 0) {
            throw ApiException.badRequest("Số lượng đặt phải lớn hơn 0");
        }
        String safeSize = size != null ? size.trim().toUpperCase() : "";
        ProductVariantEntity variant = variants.findByProductIdAndSize(productId, safeSize)
                .orElseThrow(() -> ApiException.badRequest("Không tìm thấy size " + safeSize));

        int updated = variants.decrementStock(variant.getId(), qty, Instant.now());
        if (updated == 0) {
            int currentStock = variants.findById(variant.getId()).map(ProductVariantEntity::getStock).orElse(0);
            throw ApiException.badRequest("Sản phẩm (Size " + safeSize + ") không đủ hàng trong kho (Còn: " + currentStock + ")");
        }

        int stockAfter = currentStock(variant.getId());
        InventoryMovementEntity movement = new InventoryMovementEntity(
                variant.getId(), productId, safeSize, -qty, stockAfter,
                InventoryMovementReason.ORDER_PLACED, orderId,
                actor != null ? actor : "customer",
                "Đặt hàng #" + (orderId != null && orderId.length() >= 8 ? orderId.substring(orderId.length() - 8) : orderId));
        movements.saveAndFlush(movement);

        sales.addSold(productId, qty, Instant.now());
        stockChanged(productId);
    }

    /**
     * Hoàn tồn kho nguyên tử khi hủy đơn hoặc giao hàng thất bại.
     * Ghi nhận sổ kho và giảm số lượng đã bán (sold).
     */
    @Transactional
    public void releaseStock(String productId, String size, int qty, String orderId, String actor,
                             InventoryMovementReason reason, String note) {
        if (qty <= 0) return;
        String safeSize = size != null ? size.trim().toUpperCase() : "";
        Optional<ProductVariantEntity> variantOpt = variants.findByProductIdAndSize(productId, safeSize);
        if (variantOpt.isEmpty()) {
            // Sản phẩm đã xóa / admin đã gỡ size này → không còn chỗ để hoàn; ghi log để kho kiểm đếm thủ công
            log.warn("Đơn {}: không hoàn được {} sp (sản phẩm {} size {}) — biến thể không còn trong kho", orderId, qty, productId, safeSize);
            return;
        }

        ProductVariantEntity variant = variantOpt.get();
        variants.incrementStock(variant.getId(), qty, Instant.now());
        int stockAfter = currentStock(variant.getId());

        InventoryMovementEntity movement = new InventoryMovementEntity(
                variant.getId(), productId, safeSize, qty, stockAfter,
                reason != null ? reason : InventoryMovementReason.ORDER_CANCELLED, orderId,
                actor != null ? actor : "system",
                note != null ? note : "Hoàn tồn kho cho đơn #" + orderId);
        movements.saveAndFlush(movement);

        sales.decrementSold(productId, qty, Instant.now());
        stockChanged(productId);
    }
}

