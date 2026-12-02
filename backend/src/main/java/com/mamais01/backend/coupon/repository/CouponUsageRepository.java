package com.mamais01.backend.coupon.repository;

import com.mamais01.backend.coupon.entity.CouponUsageEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Lượt dùng mã. Nội bộ module coupon. */
public interface CouponUsageRepository extends JpaRepository<CouponUsageEntity, Long> {

    /** Số lượt CÒN HIỆU LỰC (chưa hoàn) của 1 tài khoản với 1 mã (C1). */
    @Query("select count(u) from CouponUsageEntity u where u.couponId = :couponId and u.userId = :userId and u.releasedAt is null")
    long countActiveByUser(@Param("couponId") String couponId, @Param("userId") String userId);

    /**
     * Số lượt CÒN HIỆU LỰC của 1 khách với 1 mã, gộp cả tài khoản VÀ SĐT nhận hàng (tài khoản hoặc khách vãng lai).
     * Trước đây đếm riêng → khách đã dùng mã khi đăng nhập, đặt lại dưới dạng khách vãng lai cùng SĐT vẫn được giảm.
     * Tham số rỗng "" = không có.
     */
    @Query(value = """
            select count(*) from coupon_usages u left join orders o on o.id = u.order_id
            where u.coupon_id = :couponId and u.released_at is null
              and ((:userId <> '' and u.user_id = :userId)
                   or (:phone <> '' and (u.guest_phone = :phone or o.ship_phone = :phone)))
            """, nativeQuery = true)
    long countActiveByCustomer(@Param("couponId") String couponId, @Param("userId") String userId, @Param("phone") String phone);

    /** Số lượt còn hiệu lực của 1 SĐT khách vãng lai với 1 mã (C1). */
    @Query("select count(u) from CouponUsageEntity u where u.couponId = :couponId and u.guestPhone = :phone and u.releasedAt is null")
    long countActiveByGuestPhone(@Param("couponId") String couponId, @Param("phone") String phone);

    /** Lượt còn hiệu lực của 1 đơn (để hoàn khi đơn bị hủy, E3). */
    @Query("select u from CouponUsageEntity u where u.orderId = :orderId and u.releasedAt is null")
    List<CouponUsageEntity> findActiveByOrderId(@Param("orderId") String orderId);

    List<CouponUsageEntity> findByCouponIdOrderByUsedAtAsc(String couponId);

    /** Lượt CÒN HIỆU LỰC của nhiều mã trong 1 truy vấn (danh sách mã của admin — tránh N+1), cũ trước. */
    @Query("select u from CouponUsageEntity u where u.couponId in :couponIds and u.releasedAt is null "
            + "order by u.couponId, u.usedAt asc, u.id asc")
    List<CouponUsageEntity> findActiveByCouponIdIn(@Param("couponIds") java.util.Collection<String> couponIds);
}
