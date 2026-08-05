package com.mamais01.backend.model;

import lombok.Data;

/**
 * Embedded document for Order shipping info.
 */
@Data
public class ShippingInfo {
    private String fullName;
    private String email;
    private String phone;
    private String street;
    private String ward;
    private String district;
    private String province;
    private String note;
}
