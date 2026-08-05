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
}
