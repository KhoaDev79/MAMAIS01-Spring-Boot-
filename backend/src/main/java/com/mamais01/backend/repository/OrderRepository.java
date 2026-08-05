package com.mamais01.backend.repository;

import com.mamais01.backend.model.Order;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface OrderRepository extends MongoRepository<Order, String> {

    Page<Order> findByUser(String userId, Pageable pageable);

    Page<Order> findByUserAndOrderStatus(String userId, String orderStatus, Pageable pageable);
    
    Page<Order> findByOrderStatus(String orderStatus, Pageable pageable);
    
    Page<Order> findByPaymentStatus(String paymentStatus, Pageable pageable);

    Page<Order> findByOrderStatusAndPaymentStatus(String orderStatus, String paymentStatus, Pageable pageable);
    
    Page<Order> findByCouponCodeContainingIgnoreCase(String couponCode, Pageable pageable);

    long countByOrderStatus(String orderStatus);
}
