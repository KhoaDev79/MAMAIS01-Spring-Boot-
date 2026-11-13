package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonProperty;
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
    /**
     * Tên trường JSON là "isDefault" (frontend đọc / gửi đúng tên này). Trước đây Lombok đặt getter là isDefault()
     * nên Jackson chỉ dùng tên "default": cờ địa chỉ mặc định bị mất cả chiều đọc lẫn ghi (lỗi 2.3a).
     * Vẫn giữ thêm "default" trong JSON trả về để không làm hỏng nơi nào đang đọc tên cũ.
     */
    @JsonProperty("isDefault")
    private boolean isDefault;
}
