package com.mamais01.backend.order.entity;

import com.fasterxml.jackson.annotation.JsonValue;

import java.util.Arrays;
import java.util.Optional;

/** Phương thức thanh toán: COD (thu tiền khi giao), chuyển khoản, MoMo. */
public enum PaymentMethod {
    COD("cod"),
    BANK_TRANSFER("bank_transfer"),
    MOMO("momo");

    private final String code;

    PaymentMethod(String code) {
        this.code = code;
    }

    @JsonValue
    public String code() {
        return code;
    }

    public static Optional<PaymentMethod> fromCode(String code) {
        if (code == null) return Optional.empty();
        String c = code.trim().toLowerCase();
        return Arrays.stream(values()).filter(s -> s.code.equals(c)).findFirst();
    }
}
