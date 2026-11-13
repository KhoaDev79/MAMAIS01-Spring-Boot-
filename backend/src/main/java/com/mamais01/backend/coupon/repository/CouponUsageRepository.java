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

    /** Số lượt còn hiệu lực của 1 SĐT khách vãng lai với 1 mã (C1). */
    @Query("select count(u) from CouponUsageEntity u where u.couponId = :couponId and u.guestPhone = :phone and u.releasedAt is null")
    long countActiveByGuestPhone(@Param("couponId") String couponId, @Param("phone") String phone);

    /** Lượt còn hiệu lực của 1 đơn (để hoàn khi đơn bị hủy, E3). */
    @Query("select u from CouponUsageEntity u where u.orderId = :orderId and u.releasedAt is null")
    List<CouponUsageEntity> findActiveByOrderId(@Param("orderId") String orderId);

    List<CouponUsageEntity> findByCouponIdOrderByUsedAtAsc(String couponId);
}
