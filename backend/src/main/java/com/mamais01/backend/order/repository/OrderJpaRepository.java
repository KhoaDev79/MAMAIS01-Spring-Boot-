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

import java.util.List;
import java.util.Optional;

/** Truy cập bảng orders. Nội bộ module order: module khác dùng service của order (ArchitectureTest kiểm tra). */
public interface OrderJpaRepository extends JpaRepository<OrderEntity, String>, JpaSpecificationExecutor<OrderEntity> {

    /** Đơn kèm danh sách món trong 1 truy vấn (trang chi tiết đơn). */
    @EntityGraph(attributePaths = "items")
    @Query("select o from OrderEntity o where o.id = :id")
    Optional<OrderEntity> findWithItemsById(@Param("id") String id);

    /**
     * Khóa dòng đơn (SELECT ... FOR UPDATE) trước khi đổi trạng thái: 2 thao tác cùng lúc trên 1 đơn (khách bấm hủy
     * nhiều lần, 2 admin, khách hủy đúng lúc admin chuyển giao) phải chạy LẦN LƯỢT — thao tác sau thấy trạng thái mới
     * và bị máy trạng thái từ chối, thay vì cùng vượt qua kiểm tra trên dữ liệu cũ (hoàn kho / hoàn mã nhiều lần).
     */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from OrderEntity o where o.id = :id")
    Optional<OrderEntity> lockById(@Param("id") String id);

    Optional<OrderEntity> findByOrderNumber(String orderNumber);

    boolean existsByTrackingNumber(String trackingNumber);

    /** "Đơn của tôi" (chỉ mục ix_orders_user_created). */
    Page<OrderEntity> findByUserId(String userId, Pageable pageable);

    Page<OrderEntity> findByUserIdAndOrderStatus(String userId, OrderStatus status, Pageable pageable);

    /** Tra đơn bằng SĐT (chỉ mục ix_orders_ship_phone); lọc tiếp theo mã ở tầng service. */
    List<OrderEntity> findByShipPhoneIn(List<String> phones);

    /** Số đơn của 1 khách theo từng trạng thái (9.3 — số đếm trên các tab "Đơn của tôi"). */
    @Query("select o.orderStatus, count(o) from OrderEntity o where o.userId = :userId group by o.orderStatus")
    List<Object[]> countByStatusForUser(@Param("userId") String userId);

    /** Tổng chi tiêu của 1 khách (9.2): tiền hàng sau giảm, chỉ đơn đã giao thành công + đã thu (chỉ mục ix_orders_user_spend). */
    @Query("select coalesce(sum(o.itemsPrice - o.discountAmount), 0) from OrderEntity o where o.userId = :userId "
            + "and o.orderStatus = com.mamais01.backend.order.entity.OrderStatus.COMPLETED "
            + "and o.paymentStatus = com.mamais01.backend.order.entity.PaymentStatus.PAID")
    java.math.BigDecimal sumSpend(@Param("userId") String userId);
}
