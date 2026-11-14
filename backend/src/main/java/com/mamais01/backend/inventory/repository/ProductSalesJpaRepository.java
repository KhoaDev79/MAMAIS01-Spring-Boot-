package com.mamais01.backend.inventory.repository;

import com.mamais01.backend.inventory.entity.ProductSalesEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

/**
 * Truy xuất và cập nhật số lượng đã bán (sold) của sản phẩm trong PostgreSQL.
 */
public interface ProductSalesJpaRepository extends JpaRepository<ProductSalesEntity, String> {

    /**
     * Tăng số lượng đã bán của sản phẩm một cách nguyên tử (hỗ trợ upsert nếu bản ghi chưa tồn tại).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true) // ghi thay đổi đang chờ TRƯỚC khi xóa bộ nhớ đệm (tránh mất dữ liệu cùng giao dịch)
    @Query(value = "INSERT INTO product_sales (product_id, sold, updated_at) VALUES (:productId, :qty, :now) " +
                   "ON CONFLICT (product_id) DO UPDATE SET sold = product_sales.sold + :qty, updated_at = :now",
           nativeQuery = true)
    int addSold(@Param("productId") String productId, @Param("qty") int qty, @Param("now") Instant now);

    /**
     * Giảm số lượng đã bán (khi đơn hàng bị hủy), đảm bảo số lượng sold không bao giờ âm.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true) // ghi thay đổi đang chờ TRƯỚC khi xóa bộ nhớ đệm (tránh mất dữ liệu cùng giao dịch)
    @Query("UPDATE ProductSalesEntity s SET s.sold = s.sold - :qty, s.updatedAt = :now " +
           "WHERE s.productId = :productId AND s.sold >= :qty")
    int decrementSold(@Param("productId") String productId, @Param("qty") int qty, @Param("now") Instant now);

    /**
     * Tính tổng số lượng đã bán của toàn bộ sản phẩm trong hệ thống.
     */
    @Query("SELECT COALESCE(SUM(s.sold), 0) FROM ProductSalesEntity s")
    long sumAllSold();
}

