package com.mamais01.backend.order.repository;

import com.mamais01.backend.order.entity.OrderEntity;
import com.mamais01.backend.order.entity.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Truy cập bảng orders. Nội bộ module order: module khác dùng service của order (ArchitectureTest kiểm tra). */
public interface OrderJpaRepository extends JpaRepository<OrderEntity, String>, JpaSpecificationExecutor<OrderEntity> {

    /** Đơn kèm danh sách món trong 1 truy vấn (trang chi tiết đơn). */
    @EntityGraph(attributePaths = "items")
    @Query("select o from OrderEntity o where o.id = :id")
    Optional<OrderEntity> findWithItemsById(@Param("id") String id);

    Optional<OrderEntity> findByOrderNumber(String orderNumber);

    /** "Đơn của tôi" (chỉ mục ix_orders_user_created). */
    Page<OrderEntity> findByUserId(String userId, Pageable pageable);

    Page<OrderEntity> findByUserIdAndOrderStatus(String userId, OrderStatus status, Pageable pageable);

    /** Tra đơn bằng SĐT (chỉ mục ix_orders_ship_phone); lọc tiếp theo mã ở tầng service. */
    List<OrderEntity> findByShipPhoneIn(List<String> phones);

    long countByOrderStatus(OrderStatus status);

    @Query("select coalesce(sum(o.totalPrice), 0) from OrderEntity o where o.orderStatus <> :excluded")
    BigDecimal sumTotalExcluding(@Param("excluded") OrderStatus excluded);

    @Query("select o.orderStatus, count(o) from OrderEntity o group by o.orderStatus")
    List<Object[]> countGroupByStatus();

    /** Báo cáo theo ngày (chỉ mục ix_orders_created). */
    List<OrderEntity> findByCreatedAtAfter(Instant threshold);
}
