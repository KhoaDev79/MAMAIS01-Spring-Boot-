package com.mamais01.backend.model;

import lombok.Data;

/**
 * Embedded document for Product size guide.
 */
@Data
public class SizeGuide {
    private String size;
    private String width;
    private String sleeveLength;
    private String length;
}
