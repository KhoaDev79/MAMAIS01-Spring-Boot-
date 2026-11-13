package com.mamais01.backend.inventory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Số lượng đã bán của sản phẩm (bảng {@code product_sales}, PostgreSQL).
 * <p>
 * Nguồn dữ liệu gốc cho {@code sold}. Tăng khi đặt hàng thành công, giảm khi hủy đơn.
 * Giá trị này được đồng bộ sang trường {@code sold} của MongoDB để phục vụ lọc/sắp xếp trang Shop.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "product_sales")
public class ProductSalesEntity {

    /** Khóa ObjectId của sản phẩm ở MongoDB. */
    @Id
    @Column(name = "product_id", length = 24)
    private String productId;

    /** Tổng số lượng sản phẩm đã bán (CHECK sold >= 0). */
    @Column(nullable = false)
    private int sold = 0;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Cờ dùng khi di chuyển dữ liệu để giữ nguyên mốc thời gian từ nguồn. */
    @Transient
    private boolean preserveTimestamps;

    public ProductSalesEntity(String productId, int sold) {
        this.productId = productId;
        this.sold = sold;
    }

    @PrePersist
    @PreUpdate
    void onSave() {
        if (!preserveTimestamps || updatedAt == null) {
            updatedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        }
    }
}

