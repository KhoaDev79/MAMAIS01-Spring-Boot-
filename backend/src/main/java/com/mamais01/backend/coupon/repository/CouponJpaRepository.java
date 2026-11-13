package com.mamais01.backend.coupon.repository;

import com.mamais01.backend.coupon.entity.CouponEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/** Truy cập bảng coupons. Nội bộ module coupon: module khác dùng service của coupon (ArchitectureTest kiểm tra). */
public interface CouponJpaRepository extends JpaRepository<CouponEntity, String> {

    /** Tìm theo mã, không phân biệt hoa thường (khớp chỉ mục ux_coupons_code_upper). */
    @Query("select c from CouponEntity c where upper(c.code) = upper(:code)")
    Optional<CouponEntity> findByCode(@Param("code") String code);

    @Query("select count(c) > 0 from CouponEntity c where upper(c.code) = upper(:code) and c.id <> :exceptId")
    boolean existsByCodeExcept(@Param("code") String code, @Param("exceptId") String exceptId);

    /** Danh sách cho trang quản trị: mới nhất trước (như trước đây). */
    List<CouponEntity> findAllByOrderByCreatedAtDesc();

    /**
     * Giành 1 lượt dùng một cách NGUYÊN TỬ: chỉ tăng khi còn lượt (max_uses). Nhiều khách đặt cùng lúc giành lượt cuối
     * thì chỉ 1 người được (trả 1), những người còn lại nhận 0. Tăng version để admin đang sửa mã nhận 409 nếu trùng lúc.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update CouponEntity c set c.usedCount = c.usedCount + 1, c.version = c.version + 1 "
            + "where c.id = :id and (c.maxUses is null or c.usedCount < c.maxUses)")
    int claimUse(@Param("id") String id);

    /** Hoàn 1 lượt (E3), không bao giờ xuống dưới 0. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update CouponEntity c set c.usedCount = c.usedCount - 1, c.version = c.version + 1 "
            + "where c.id = :id and c.usedCount > 0")
    int releaseUse(@Param("id") String id);
}
