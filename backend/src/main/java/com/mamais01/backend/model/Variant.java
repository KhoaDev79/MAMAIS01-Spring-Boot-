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

    /**
     * Tồn kho admin THẤY lúc mở form sửa (chỉ nhận từ request, không lưu, không trả ra).
     * Có giá trị → server chỉ áp phần chênh lệch admin sửa (stock − baseStock) lên tồn kho HIỆN TẠI, để hàng bán ra
     * trong lúc admin đang mở form không bị ghi đè (trước đây lưu form cũ làm tồn kho quay về số cũ → bán quá hàng).
     */
    @org.springframework.data.annotation.Transient
    @com.fasterxml.jackson.annotation.JsonProperty(access = com.fasterxml.jackson.annotation.JsonProperty.Access.WRITE_ONLY)
    private Integer baseStock;
}
