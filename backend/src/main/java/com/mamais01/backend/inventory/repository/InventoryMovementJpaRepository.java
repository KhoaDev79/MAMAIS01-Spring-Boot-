package com.mamais01.backend.inventory.repository;

import com.mamais01.backend.inventory.entity.InventoryMovementEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/**
 * Truy xuất sổ biến động kho trong PostgreSQL (chỉ thêm mới và đọc, không cập nhật hay xóa).
 */
public interface InventoryMovementJpaRepository extends JpaRepository<InventoryMovementEntity, Long> {

    /** Sản phẩm có lịch sử kho (sổ kho) — không được xóa tồn kho của nó. */
    boolean existsByProductId(String productId);

    List<InventoryMovementEntity> findByVariantIdOrderByCreatedAtDesc(Long variantId);

    List<InventoryMovementEntity> findByProductIdOrderByCreatedAtDesc(String productId);

    List<InventoryMovementEntity> findByOrderId(String orderId);

    /**
     * Tính tổng delta của một biến thể để đối soát: SUM(delta) phải bằng tồn kho hiện tại.
     */
    @Query("SELECT COALESCE(SUM(m.delta), 0) FROM InventoryMovementEntity m WHERE m.variantId = :variantId")
    long sumDeltaByVariantId(@Param("variantId") Long variantId);

    /**
     * Tính tổng delta của toàn bộ biến thể thuộc một sản phẩm.
     */
    @Query("SELECT COALESCE(SUM(m.delta), 0) FROM InventoryMovementEntity m WHERE m.productId = :productId")
    long sumDeltaByProductId(@Param("productId") String productId);

    /**
     * Tính tổng delta của toàn bộ sổ kho hệ thống (đối soát tổng thể: SUM(all delta) == SUM(all stock)).
     */
    @Query("SELECT COALESCE(SUM(m.delta), 0) FROM InventoryMovementEntity m")
    long sumAllDelta();

    /**
     * Đối soát sổ kho: biến thể có tổng delta KHÁC tồn kho hiện tại (1 truy vấn cho toàn hệ thống).
     * Mỗi dòng: [variantId, productId, size, stock, sumDelta].
     */
    @Query(value = """
            SELECT v.id, v.product_id, v.size, v.stock, COALESCE(SUM(m.delta), 0) AS ledger
            FROM product_variants v LEFT JOIN inventory_movements m ON m.variant_id = v.id
            GROUP BY v.id, v.product_id, v.size, v.stock
            HAVING COALESCE(SUM(m.delta), 0) <> v.stock
            """, nativeQuery = true)
    List<Object[]> findLedgerMismatches();
}

