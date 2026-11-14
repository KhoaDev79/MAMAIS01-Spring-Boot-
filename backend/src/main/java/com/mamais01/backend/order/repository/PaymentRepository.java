package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.PaymentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Thanh toán của đơn. Nội bộ module order. */
public interface PaymentRepository extends JpaRepository<PaymentEntity, Long> {

    List<PaymentEntity> findByOrderIdOrderByCreatedAtAsc(String orderId);
}
