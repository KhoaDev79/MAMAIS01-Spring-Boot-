package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.OrderStatusHistoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Lịch sử trạng thái đơn (chỉ thêm, không sửa / xóa). Nội bộ module order. */
public interface OrderStatusHistoryRepository extends JpaRepository<OrderStatusHistoryEntity, Long> {

    List<OrderStatusHistoryEntity> findByOrderIdOrderByChangedAtAscIdAsc(String orderId);
}
