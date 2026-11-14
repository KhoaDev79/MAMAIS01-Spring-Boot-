package com.mamais01.backend.order.entity;

import com.fasterxml.jackson.annotation.JsonValue;

import java.util.Arrays;
import java.util.Optional;

/** Trạng thái đơn hàng. Lưu / trả JSON bằng chữ thường như dữ liệu cũ ("pending", "confirmed"...). */
public enum OrderStatus {
    PENDING("pending"),
    CONFIRMED("confirmed"),
    SHIPPING("shipping"),
    COMPLETED("completed"),
    CANCELLED("cancelled");

    private final String code;

    OrderStatus(String code) {
        this.code = code;
    }

    @JsonValue
    public String code() {
        return code;
    }

    /** Trạng thái cuối: không đổi được nữa. */
    public boolean isFinal() {
        return this == COMPLETED || this == CANCELLED;
    }

    public static Optional<OrderStatus> fromCode(String code) {
        if (code == null) return Optional.empty();
        String c = code.trim().toLowerCase();
        return Arrays.stream(values()).filter(s -> s.code.equals(c)).findFirst();
    }
}
