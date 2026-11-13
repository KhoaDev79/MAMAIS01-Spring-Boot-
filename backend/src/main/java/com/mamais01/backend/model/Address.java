package com.mamais01.backend.model;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Embedded document for user addresses.
 * Maps to the Mongoose addressSchema subdocument.
 */
@Data
public class Address {
    @Size(max = 100, message = "Họ tên người nhận quá dài (tối đa 100 ký tự)")
    private String fullName;
    @Size(max = 20, message = "Số điện thoại người nhận quá dài (tối đa 20 ký tự)")
    private String phone;
    @Size(max = 255, message = "Địa chỉ quá dài (tối đa 255 ký tự)")
    private String street;
    @Size(max = 100, message = "Phường / xã quá dài (tối đa 100 ký tự)")
    private String ward;
    @Size(max = 100, message = "Quận / huyện quá dài (tối đa 100 ký tự)")
    private String district;
    @Size(max = 100, message = "Tỉnh / thành quá dài (tối đa 100 ký tự)")
    private String province;
    private boolean isDefault;
}
