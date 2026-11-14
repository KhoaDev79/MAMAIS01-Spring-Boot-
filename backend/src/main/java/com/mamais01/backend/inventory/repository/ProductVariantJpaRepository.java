package com.mamais01.backend.inventory.repository;

import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Truy xuất dữ liệu biến thể sản phẩm và tồn kho trong PostgreSQL.
 */
public interface ProductVariantJpaRepository extends JpaRepository<ProductVariantEntity, Long> {

    List<ProductVariantEntity> findByProductId(String productId);

    List<ProductVariantEntity> findByProductIdIn(Collection<String> productIds);

    Optional<ProductVariantEntity> findBySku(String sku);

    /** Tìm biến thể khi không phân biệt màu (cột color là null - theo phạm vi P3 hiện tại). */
    @Query("SELECT v FROM ProductVariantEntity v WHERE v.productId = :productId AND v.size = :size AND v.color IS NULL")
    Optional<ProductVariantEntity> findByProductIdAndSize(@Param("productId") String productId, @Param("size") String size);

    /** Tìm biến thể có đủ cả size và màu (chuẩn bị cho tương lai D7). */
    @Query("SELECT v FROM ProductVariantEntity v WHERE v.productId = :productId AND v.size = :size " +
           "AND (:color IS NULL AND v.color IS NULL OR v.color = :color)")
    Optional<ProductVariantEntity> findByProductIdAndSizeAndColor(@Param("productId") String productId,
                                                                 @Param("size") String size,
                                                                 @Param("color") String color);

    /**
     * Trừ tồn kho nguyên tử có điều kiện (chống bán vượt khi nhiều luồng cùng mua).
     * @return số dòng bị ảnh hưởng (1 nếu thành công, 0 nếu không đủ tồn kho).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true) // ghi thay đổi đang chờ TRƯỚC khi xóa bộ nhớ đệm (tránh mất dữ liệu cùng giao dịch)
    @Query("UPDATE ProductVariantEntity v SET v.stock = v.stock - :qty, v.version = v.version + 1, v.updatedAt = :now " +
           "WHERE v.id = :id AND v.stock >= :qty")
    int decrementStock(@Param("id") Long id, @Param("qty") int qty, @Param("now") Instant now);

    /**
     * Hoàn tồn kho nguyên tử (khi đơn hàng bị hủy hoặc admin nhập thêm).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true) // ghi thay đổi đang chờ TRƯỚC khi xóa bộ nhớ đệm (tránh mất dữ liệu cùng giao dịch)
    @Query("UPDATE ProductVariantEntity v SET v.stock = v.stock + :qty, v.version = v.version + 1, v.updatedAt = :now " +
           "WHERE v.id = :id")
    int incrementStock(@Param("id") Long id, @Param("qty") int qty, @Param("now") Instant now);

    /**
     * Tính tổng tồn kho của toàn bộ biến thể thuộc một sản phẩm.
     */
    @Query("SELECT COALESCE(SUM(v.stock), 0) FROM ProductVariantEntity v WHERE v.productId = :productId")
    long sumStockByProductId(@Param("productId") String productId);

    /**
     * Tính tổng tồn kho của tất cả sản phẩm trong toàn hệ thống.
     */
    @Query("SELECT COALESCE(SUM(v.stock), 0) FROM ProductVariantEntity v")
    long sumAllStock();
}

