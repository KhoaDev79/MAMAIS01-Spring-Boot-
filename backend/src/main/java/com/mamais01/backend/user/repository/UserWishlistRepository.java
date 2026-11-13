package com.mamais01.backend.user.repository;

import com.mamais01.backend.user.entity.UserWishlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/** Danh sách yêu thích. Nội bộ module user. */
public interface UserWishlistRepository extends JpaRepository<UserWishlistItem, UserWishlistItem.Key> {

    List<UserWishlistItem> findByUserIdOrderByPositionAsc(String userId);

    /** Wishlist của nhiều tài khoản trong 1 truy vấn (trang quản trị khách hàng). */
    List<UserWishlistItem> findByUserIdInOrderByUserIdAscPositionAsc(java.util.Collection<String> userIds);

    boolean existsByUserIdAndProductId(String userId, String productId);

    @Modifying
    @Query("delete from UserWishlistItem w where w.userId = :userId and w.productId = :productId")
    int deleteItem(@Param("userId") String userId, @Param("productId") String productId);

    @Query("select coalesce(max(w.position), -1) from UserWishlistItem w where w.userId = :userId")
    int maxPosition(@Param("userId") String userId);
}
