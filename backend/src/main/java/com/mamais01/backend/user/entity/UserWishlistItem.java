package com.mamais01.backend.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/**
 * Một sản phẩm trong danh sách yêu thích (bảng {@code user_wishlist}).
 * productId trỏ tới sản phẩm ở MongoDB (không có khóa ngoại). Thêm / bỏ từng dòng, thứ tự theo {@code position}.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_wishlist")
@IdClass(UserWishlistItem.Key.class)
public class UserWishlistItem {

    @Id
    @Column(name = "user_id", length = 24)
    private String userId;

    @Id
    @Column(name = "product_id", length = 24)
    private String productId;

    @Column(nullable = false)
    private int position;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public UserWishlistItem(String userId, String productId, int position) {
        this.userId = userId;
        this.productId = productId;
        this.position = position;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }

    /** Khóa chính kép (user_id, product_id). */
    @Getter
    @Setter
    @NoArgsConstructor
    public static class Key implements Serializable {
        private String userId;
        private String productId;

        public Key(String userId, String productId) {
            this.userId = userId;
            this.productId = productId;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(userId, k.userId) && Objects.equals(productId, k.productId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, productId);
        }
    }
}
