package com.mamais01.backend.user.service;

import com.mamais01.backend.model.Address;
import com.mamais01.backend.model.User;
import com.mamais01.backend.user.entity.UserAddressEntity;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.entity.UserWishlistItem;
import com.mamais01.backend.user.repository.UserJpaRepository;
import com.mamais01.backend.user.repository.UserWishlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Cổng DUY NHẤT để module khác (đăng nhập JWT, đơn hàng, chatbot...) đọc / cập nhật thông tin tài khoản.
 * Trả về {@link User} (dạng dữ liệu API, giữ nguyên JSON cũ) thay vì entity JPA.
 */
@Service
public class UserAccountService {

    private final UserJpaRepository users;
    private final UserWishlistRepository wishlist;

    public UserAccountService(UserJpaRepository users, UserWishlistRepository wishlist) {
        this.users = users;
        this.wishlist = wishlist;
    }

    /** Tài khoản đầy đủ (kèm địa chỉ, wishlist) theo id. */
    @Transactional(readOnly = true)
    public Optional<User> findById(String id) {
        if (id == null) return Optional.empty();
        return users.findWithAddressesById(id).map(this::toView);
    }

    /**
     * Tên + email của nhiều tài khoản trong 1 truy vấn (danh sách đơn của admin — tránh N+1).
     * Chỉ điền id / name / email; không nạp địa chỉ, wishlist. Id không tồn tại thì không có trong kết quả.
     */
    @Transactional(readOnly = true)
    public Map<String, User> findBasicByIds(Collection<String> ids) {
        List<String> wanted = ids == null ? List.of()
                : ids.stream().filter(java.util.Objects::nonNull).distinct().toList();
        if (wanted.isEmpty()) return Map.of();
        return users.findAllById(wanted).stream().collect(Collectors.toMap(UserEntity::getId, e -> {
            User u = new User();
            u.setId(e.getId());
            u.setName(e.getName());
            u.setEmail(e.getEmail());
            return u;
        }));
    }

    /** Email tài khoản (dùng để gửi email đơn hàng). */
    @Transactional(readOnly = true)
    public Optional<String> findEmailById(String id) {
        if (id == null) return Optional.empty();
        return users.findById(id).map(UserEntity::getEmail);
    }

    /** Khách đặt hàng có SĐT mà hồ sơ chưa có → lưu SĐT vào hồ sơ (giữ hành vi cũ). */
    @Transactional
    public void fillPhoneIfMissing(String userId, String phone) {
        if (userId == null || phone == null || phone.isBlank()) return;
        String value = phone.trim();
        if (value.length() > InputLimits.PHONE) return; // SĐT bất thường: không lưu vào hồ sơ, không làm hỏng đơn
        users.findById(userId).ifPresent(u -> {
            if (u.getPhone() == null || u.getPhone().isBlank()) {
                u.setPhone(value);
            }
        });
    }

    // ====== Chuyển entity → dữ liệu API (dùng chung trong module user) ======

    User toView(UserEntity e) {
        return toView(e, wishlist.findByUserIdOrderByPositionAsc(e.getId()).stream()
                .map(UserWishlistItem::getProductId).toList());
    }

    /** Nhiều tài khoản một lúc (trang quản trị): nạp wishlist của cả trang trong 1 truy vấn. */
    List<User> toViews(List<UserEntity> entities) {
        Collection<String> ids = entities.stream().map(UserEntity::getId).toList();
        Map<String, List<String>> wishlists = ids.isEmpty() ? Map.of()
                : wishlist.findByUserIdInOrderByUserIdAscPositionAsc(ids).stream()
                .collect(Collectors.groupingBy(UserWishlistItem::getUserId,
                        Collectors.mapping(UserWishlistItem::getProductId, Collectors.toList())));
        return entities.stream().map(e -> toView(e, wishlists.getOrDefault(e.getId(), List.of()))).toList();
    }

    private static User toView(UserEntity e, List<String> wishlistIds) {
        User u = new User();
        u.setId(e.getId());
        u.setName(e.getName());
        u.setEmail(e.getEmail());
        u.setRole(e.getRole());
        u.setAvatar(e.getAvatar());
        u.setPhone(e.getPhone());
        u.setBirthDate(e.getBirthDate());
        u.setPasswordChangedAt(e.getPasswordChangedAt());
        u.setGender(e.getGender());
        u.setActive(e.isActive());
        u.setGoogleId(e.getGoogleId());
        u.setAuthProvider(e.getAuthProvider());
        u.setCreatedAt(e.getCreatedAt());
        u.setUpdatedAt(e.getUpdatedAt());
        u.setAddresses(e.getAddresses().stream().map(UserAccountService::toAddress).collect(Collectors.toList()));
        u.setWishlist(new java.util.ArrayList<>(wishlistIds));
        return u;
    }

    private static Address toAddress(UserAddressEntity a) {
        Address dto = new Address();
        dto.setFullName(a.getFullName());
        dto.setPhone(a.getPhone());
        dto.setStreet(a.getStreet());
        dto.setWard(a.getWard());
        dto.setDistrict(a.getDistrict());
        dto.setProvince(a.getProvince());
        dto.setDefault(a.isDefault());
        return dto;
    }
}
