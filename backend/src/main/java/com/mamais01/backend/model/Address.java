package com.mamais01.backend.model;

import lombok.Data;

/**
 * Embedded document for user addresses.
 * Maps to the Mongoose addressSchema subdocument.
 */
@Data
public class Address {
    private String fullName;
    private String phone;
    private String street;
    private String ward;
    private String district;
    private String province;
    private boolean isDefault;
}
