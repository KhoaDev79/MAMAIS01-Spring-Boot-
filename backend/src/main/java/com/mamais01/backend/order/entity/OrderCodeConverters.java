package com.mamais01.backend.order.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/**
 * Chuyển enum ↔ chuỗi trong CSDL (chữ thường, khớp CHECK constraint ở V1 và dữ liệu cũ MongoDB).
 * Giá trị lạ trong CSDL → lỗi rõ ràng thay vì âm thầm thành null.
 */
public final class OrderCodeConverters {

    private OrderCodeConverters() {
    }

    @Converter
    public static class OrderStatusConverter implements AttributeConverter<OrderStatus, String> {
        @Override
        public String convertToDatabaseColumn(OrderStatus value) {
            return value == null ? null : value.code();
        }

        @Override
        public OrderStatus convertToEntityAttribute(String db) {
            return db == null ? null : OrderStatus.fromCode(db)
                    .orElseThrow(() -> new IllegalStateException("Trạng thái đơn không hợp lệ trong CSDL: " + db));
        }
    }

    @Converter
    public static class PaymentStatusConverter implements AttributeConverter<PaymentStatus, String> {
        @Override
        public String convertToDatabaseColumn(PaymentStatus value) {
            return value == null ? null : value.code();
        }

        @Override
        public PaymentStatus convertToEntityAttribute(String db) {
            return db == null ? null : PaymentStatus.fromCode(db)
                    .orElseThrow(() -> new IllegalStateException("Trạng thái thanh toán không hợp lệ trong CSDL: " + db));
        }
    }

    @Converter
    public static class PaymentMethodConverter implements AttributeConverter<PaymentMethod, String> {
        @Override
        public String convertToDatabaseColumn(PaymentMethod value) {
            return value == null ? null : value.code();
        }

        @Override
        public PaymentMethod convertToEntityAttribute(String db) {
            return db == null ? null : PaymentMethod.fromCode(db)
                    .orElseThrow(() -> new IllegalStateException("Phương thức thanh toán không hợp lệ trong CSDL: " + db));
        }
    }
}
