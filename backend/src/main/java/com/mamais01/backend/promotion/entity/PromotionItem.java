package com.mamais01.backend.promotion.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** 1 sản phẩm trong chương trình (bảng {@code promotion_products}). {@code customPrice} null = dùng mức giảm chung. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class PromotionItem {

    @Column(name = "product_id", nullable = false, length = 24)
    private String productId;

    @Column(name = "custom_price", precision = 12, scale = 2)
    private BigDecimal customPrice;
}
