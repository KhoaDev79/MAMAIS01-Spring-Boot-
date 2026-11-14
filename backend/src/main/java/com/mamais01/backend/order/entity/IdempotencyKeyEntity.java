package com.mamais01.backend.order.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Khóa chống tạo đơn trùng (A1, bảng {@code idempotency_keys}): trình duyệt gửi 1 khóa riêng cho mỗi lần bấm Đặt hàng;
 * gửi lại cùng khóa (bấm 2 lần, mạng chập chờn) → trả đúng đơn đã tạo thay vì tạo đơn mới. Hết hạn sau 1 thời gian.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "idempotency_keys")
public class IdempotencyKeyEntity implements Persistable<String> {

    @Id
    @Column(length = 128)
    private String key;

    @Column(name = "order_id", length = 24)
    private String orderId;

    /** Người đặt: id tài khoản hoặc "guest:&lt;SĐT&gt;". */
    @Column(nullable = false, length = 64)
    private String owner;

    /** SHA-256 nội dung đơn — cùng khóa nhưng nội dung khác thì từ chối. */
    @Column(name = "request_hash", nullable = false, length = 64)
    private String requestHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    /** Giữ khóa ngay đầu giao dịch đặt hàng (chưa có đơn); gắn đơn khi lưu đơn xong (cùng giao dịch). */
    public IdempotencyKeyEntity(String key, String owner, String requestHash, Instant expiresAt) {
        this.key = key;
        this.owner = owner;
        this.requestHash = requestHash;
        this.expiresAt = expiresAt;
    }

    /**
     * Khóa do trình duyệt tạo (id tự gán) → phải báo Spring Data đây là bản ghi MỚI để luôn INSERT.
     * Nếu không, save() sẽ "gộp" (merge) và GHI ĐÈ khóa đã có — chống trùng mất tác dụng.
     * Trùng khóa → CSDL báo vi phạm khóa chính, tầng service xử lý.
     */
    @Transient
    private boolean isNew = true;

    @Override
    public String getId() {
        return key;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    @PostPersist
    @PostLoad
    void markNotNew() {
        isNew = false;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
