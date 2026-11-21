package com.mamais01.backend.user.repository;

import com.mamais01.backend.user.entity.UserEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/**
 * Truy cập bảng users. Nội bộ module user: module khác dùng UserService (kiểm tra bởi ArchitectureTest).
 * So sánh email bằng lower(email) để dùng đúng index không phân biệt hoa thường (ux_users_email_lower).
 */
public interface UserJpaRepository extends JpaRepository<UserEntity, String> {

    /** Số tài khoản đang hoạt động có vai trò này (không hạ quyền admin cuối cùng). */
    long countByRoleAndActiveTrue(String role);

    @Query("select u from UserEntity u where lower(u.email) = lower(:email)")
    Optional<UserEntity> findByEmail(@Param("email") String email);

    @Query("select count(u) > 0 from UserEntity u where lower(u.email) = lower(:email)")
    boolean existsByEmail(@Param("email") String email);

    Optional<UserEntity> findByGoogleId(String googleId);

    /** Nạp kèm danh sách địa chỉ trong 1 câu truy vấn (tránh N+1 khi trả hồ sơ). */
    @EntityGraph(attributePaths = "addresses")
    @Query("select u from UserEntity u where u.id = :id")
    Optional<UserEntity> findWithAddressesById(@Param("id") String id);

    /**
     * Tìm khách hàng theo tên hoặc email (không phân biệt hoa thường) cho trang quản trị.
     * pattern đã được escape ký tự đặc biệt % _ \ ở tầng service.
     */
    @Query("select u from UserEntity u where lower(u.name) like lower(:pattern) escape '\\' "
            + "or lower(u.email) like lower(:pattern) escape '\\'")
    Page<UserEntity> search(@Param("pattern") String pattern, Pageable pageable);
}
