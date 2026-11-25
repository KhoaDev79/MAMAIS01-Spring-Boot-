package com.mamais01.backend.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * 1 món trong đơn (bảng {@code order_items}) — ẢNH CHỤP tại lúc mua: tên, ảnh, danh mục, giá, size, SKU.
 * Sản phẩm bị sửa giá / đổi tên / xóa sau này không làm đổi đơn cũ và báo cáo doanh thu.
 * {@code productId} không có khóa ngoại (sản phẩm ở MongoDB); {@code variantId} trỏ biến thể tồn kho (null nếu biến thể đã xóa).
 */
@Getter
@Setter
@Entity
@Table(name = "order_items")
public class OrderItemEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private OrderEntity order;

    @Column(name = "line_no", nullable = false)
    private int lineNo;

    @Column(name = "product_id", nullable = false, length = 24)
    private String productId;

    @Column(name = "variant_id")
    private Long variantId;

    @Column(length = 64)
    private String sku;

    @Column(nullable = false)
    private String name;

    private String image;

    @Column(length = 50)
    private String category;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    @Column(length = 10)
    private String size;

    /** P3: không dùng màu (màu nằm trong tên sản phẩm); giữ cột để đơn cũ có dữ liệu màu không bị mất. */
    @Column(length = 50)
    private String color;

    @Column(name = "color_name", length = 50)
    private String colorName;

    @Column(nullable = false)
    private int qty;

    /** Chương trình khuyến mãi áp cho món lúc mua (null = giá thường) — báo cáo doanh thu theo chương trình. */
    @Column(name = "promotion_id")
    private Long promotionId;

    /** Thành tiền dòng = giá × số lượng. */
    public BigDecimal lineTotal() {
        return price.multiply(BigDecimal.valueOf(qty));
    }
}
