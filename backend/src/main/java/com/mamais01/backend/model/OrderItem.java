package com.mamais01.backend.model;

import lombok.Data;

/**
 * Embedded document for Order items.
 */
@Data
public class OrderItem {
    private String product;
    private String name;
    private String image;
    private Double price;
    private String size;
    private String color;
    private String colorName;
    private Integer qty;

    /**
     * Chương trình khuyến mãi áp cho món này lúc mua (null = giá thường). Server tự ghi khi đặt hàng, không nhận từ
     * trình duyệt; không xuất ra JSON khi null để phản hồi đơn cũ giữ nguyên.
     */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Long promotionId;
}
