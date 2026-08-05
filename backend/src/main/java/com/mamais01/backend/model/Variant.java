package com.mamais01.backend.model;

import lombok.Data;

/**
 * Embedded document for Product variants (size/stock).
 * Maps to Mongoose variantSchema.
 */
@Data
public class Variant {
    private String size;
    private Integer stock = 0;
    private String sku;
}
