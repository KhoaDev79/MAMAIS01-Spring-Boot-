package com.mamais01.backend.order.entity;

import com.fasterxml.jackson.annotation.JsonValue;

import java.util.Arrays;
import java.util.Optional;

/** Trạng thái thanh toán của đơn (orders.payment_status) và của từng lần thanh toán (payments.status). */
public enum PaymentStatus {
    PENDING("pending"),
    PAID("paid"),
    FAILED("failed"),
    REFUNDED("refunded"),
    /** Chỉ dùng cho bản ghi payments: lần thanh toán bị hủy theo đơn. */
    CANCELLED("cancelled");

    private final String code;

    PaymentStatus(String code) {
        this.code = code;
    }

    @JsonValue
    public String code() {
        return code;
    }

    public static Optional<PaymentStatus> fromCode(String code) {
        if (code == null) return Optional.empty();
        String c = code.trim().toLowerCase();
        return Arrays.stream(values()).filter(s -> s.code.equals(c)).findFirst();
    }
}
