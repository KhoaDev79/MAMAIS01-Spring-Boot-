package com.mamais01.backend.inventory.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Sổ biến động kho (bảng {@code inventory_movements}, PostgreSQL).
 * <p>
 * Yêu cầu nghiệp vụ A2: Lưu lại TOÀN BỘ mọi lần tăng/giảm tồn kho, không bao giờ sửa hoặc xóa dòng cũ.
 * Phục vụ đối soát, kiểm toán, truy vết thất thoát hàng hóa.
 * Ràng buộc nghiệp vụ: {@code SUM(delta)} của một biến thể phải luôn bằng {@code stock} hiện tại của biến thể đó.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "inventory_movements")
public class InventoryMovementEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "variant_id", nullable = false)
    private Long variantId;

    @Column(name = "product_id", nullable = false, length = 24)
    private String productId;

    @Column(nullable = false, length = 10)
    private String size;

    /** Độ biến động: số dương là nhập/hoàn kho (+), số âm là xuất kho/bán (-). CHECK delta <> 0. */
    @Column(nullable = false)
    private int delta;

    /** Tồn kho của biến thể ngay sau khi áp dụng delta này. CHECK stock_after >= 0. */
    @Column(name = "stock_after", nullable = false)
    private int stockAfter;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private InventoryMovementReason reason;

    /** Mã đơn hàng liên quan (nếu biến động do đặt hàng hoặc hủy đơn). */
    @Column(name = "order_id", length = 24)
    private String orderId;

    /** Đối tượng thực hiện: userId của admin, "customer" hoặc "system". */
    @Column(nullable = false, length = 64)
    private String actor;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public InventoryMovementEntity(Long variantId, String productId, String size, int delta,
                                   int stockAfter, InventoryMovementReason reason,
                                   String orderId, String actor, String note) {
        this.variantId = variantId;
        this.productId = productId;
        this.size = size;
        this.delta = delta;
        this.stockAfter = stockAfter;
        this.reason = reason;
        this.orderId = orderId;
        this.actor = actor;
        this.note = note;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        }
    }
}

