package com.mamais01.backend.inventory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Biến thể sản phẩm và tồn kho (bảng {@code product_variants}, PostgreSQL).
 * <p>
 * Nguồn dữ liệu gốc cho tồn kho. Khóa tự nhiên là (productId, size, color); hiện tại dự án quản lý
 * tồn kho theo size (P3: màu nằm trong tên sản phẩm, cột {@code color} là {@code null}).
 * Không bao giờ để tồn kho âm (ràng buộc CHECK {@code stock >= 0}).
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "product_variants")
public class ProductVariantEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Khóa ObjectId của sản phẩm ở MongoDB. */
    @Column(name = "product_id", nullable = false, length = 24)
    private String productId;

    /** Mã SKU duy nhất toàn hệ thống. Dữ liệu cũ tự sinh dạng {@code <productId>-<size>}. */
    @Column(nullable = false, length = 64)
    private String sku;

    /** Kích thước: S, M, L, XL... */
    @Column(nullable = false, length = 10)
    private String size;

    /** Màu sắc (nullable): chuẩn bị sẵn để mở rộng bán theo size + màu trong tương lai (D7). */
    @Column(length = 50)
    private String color;

    /** Số lượng hàng còn trong kho. */
    @Column(nullable = false)
    private int stock = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Khóa lạc quan (A5): tránh 2 admin cùng sửa hoặc luồng đặt hàng ghi đè. */
    @Version
    private long version;

    /** Cờ dùng khi di chuyển dữ liệu để giữ nguyên mốc thời gian từ nguồn. */
    @Transient
    private boolean preserveTimestamps;

    public ProductVariantEntity(String productId, String sku, String size, String color, int stock) {
        this.productId = productId;
        this.sku = sku;
        this.size = size;
        this.color = color;
        this.stock = stock;
    }

    @PrePersist
    void onCreate() {
        Instant now = now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        if (!preserveTimestamps) {
            updatedAt = now();
        }
    }

    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}

