package com.mamais01.backend.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Lịch sử trạng thái đơn (A3, bảng {@code order_status_history}): mỗi lần đổi trạng thái đơn / thanh toán ghi 1 dòng
 * (từ → tới, ai đổi, ghi chú, lúc nào). Chỉ thêm, không sửa / xóa — dùng để tra soát, CSKH, giải quyết khiếu nại.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "order_status_history")
public class OrderStatusHistoryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false, length = 24)
    private String orderId;

    @Convert(converter = OrderCodeConverters.OrderStatusConverter.class)
    @Column(name = "from_status", length = 20)
    private OrderStatus fromStatus;

    @Convert(converter = OrderCodeConverters.OrderStatusConverter.class)
    @Column(name = "to_status", nullable = false, length = 20)
    private OrderStatus toStatus;

    @Convert(converter = OrderCodeConverters.PaymentStatusConverter.class)
    @Column(name = "from_payment_status", length = 20)
    private PaymentStatus fromPaymentStatus;

    @Convert(converter = OrderCodeConverters.PaymentStatusConverter.class)
    @Column(name = "to_payment_status", length = 20)
    private PaymentStatus toPaymentStatus;

    /** Ai đổi: id tài khoản admin / khách, hoặc "customer", "guest", "system". */
    @Column(name = "changed_by", nullable = false, length = 64)
    private String changedBy;

    private String note;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private Instant changedAt;

    public OrderStatusHistoryEntity(String orderId, OrderStatus from, OrderStatus to, PaymentStatus fromPayment,
                                    PaymentStatus toPayment, String changedBy, String note) {
        this.orderId = orderId;
        this.fromStatus = from;
        this.toStatus = to;
        this.fromPaymentStatus = fromPayment;
        this.toPaymentStatus = toPayment;
        this.changedBy = changedBy;
        this.note = note;
    }

    @PrePersist
    void onCreate() {
        if (changedAt == null) changedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
