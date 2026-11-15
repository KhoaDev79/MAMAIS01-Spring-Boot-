package com.mamais01.backend.user.repository;

import com.mamais01.backend.user.entity.UserProfileChangeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/** Nhật ký đổi thông tin hồ sơ (chỉ thêm). Nội bộ module user. */
public interface UserProfileChangeRepository extends JpaRepository<UserProfileChangeEntity, Long> {

    List<UserProfileChangeEntity> findByUserIdOrderByChangedAtAscIdAsc(String userId);
}
