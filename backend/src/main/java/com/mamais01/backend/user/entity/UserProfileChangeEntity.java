package com.mamais01.backend.user.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** 1 lần đổi thông tin hồ sơ (bảng {@code user_profile_changes}, 9.1): trường nào, từ → tới, ai đổi, lúc nào. Chỉ thêm. */
@Getter
@NoArgsConstructor
@Entity
@Table(name = "user_profile_changes")
public class UserProfileChangeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, length = 24)
    private String userId;

    @Column(nullable = false, length = 30)
    private String field;

    @Column(name = "old_value")
    private String oldValue;

    @Column(name = "new_value")
    private String newValue;

    @Column(name = "changed_by", nullable = false, length = 64)
    private String changedBy;

    @Column(name = "changed_at", nullable = false, updatable = false)
    private Instant changedAt;

    public UserProfileChangeEntity(String userId, String field, String oldValue, String newValue, String changedBy) {
        this.userId = userId;
        this.field = field;
        this.oldValue = oldValue;
        this.newValue = newValue;
        this.changedBy = changedBy;
    }

    @PrePersist
    void onCreate() {
        if (changedAt == null) changedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
