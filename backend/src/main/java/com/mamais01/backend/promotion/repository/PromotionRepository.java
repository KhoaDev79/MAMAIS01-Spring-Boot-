package com.mamais01.backend.promotion.repository;

import com.mamais01.backend.promotion.entity.PromotionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

/** Truy cập bảng promotions. Nội bộ module promotion: module khác dùng service (ArchitectureTest kiểm tra). */
public interface PromotionRepository extends JpaRepository<PromotionEntity, Long> {

    /** Danh sách cho trang quản trị: mới nhất trước. */
    List<PromotionEntity> findAllByOrderByStartsAtDescIdDesc();

    /** Chương trình còn có thể chạy (đã công khai / tạm dừng, chưa hết giờ) — nguồn của bộ nhớ đệm giá. */
    @Query("select distinct p from PromotionEntity p left join fetch p.items "
            + "where p.state in ('PUBLISHED', 'PAUSED') and p.endsAt > :now")
    List<PromotionEntity> findLive(@Param("now") Instant now);

    /** Chương trình (khác {@code exceptId}) chưa kết thúc có chứa 1 trong các sản phẩm — dò trùng thời gian. */
    @Query("select distinct p from PromotionEntity p join p.items i "
            + "where i.productId in :productIds and p.id <> :exceptId "
            + "and p.state <> 'ENDED' and p.endsAt > :now")
    List<PromotionEntity> findOpenContaining(@Param("productIds") Collection<String> productIds,
                                             @Param("exceptId") long exceptId,
                                             @Param("now") Instant now);

    @Query("select count(p) > 0 from PromotionEntity p where lower(p.slug) = lower(:slug) and p.id <> :exceptId")
    boolean existsBySlugExcept(@Param("slug") String slug, @Param("exceptId") long exceptId);

    @Query("select p from PromotionEntity p where lower(p.slug) = lower(:slug)")
    java.util.Optional<PromotionEntity> findBySlug(@Param("slug") String slug);

    /** Số món trong đơn đã mua theo chương trình (chương trình đã có đơn thì không được xóa, chỉ kết thúc). */
    @Query(value = "select count(*) from order_items where promotion_id = :id", nativeQuery = true)
    long countOrderItems(@Param("id") long id);
}
