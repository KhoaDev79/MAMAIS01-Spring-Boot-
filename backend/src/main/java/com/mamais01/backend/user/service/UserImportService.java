package com.mamais01.backend.user.service;

import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.entity.UserAddressEntity;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.entity.UserWishlistItem;
import com.mamais01.backend.user.repository.UserJpaRepository;
import com.mamais01.backend.user.repository.UserWishlistRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Nhập tài khoản vào PostgreSQL (dùng cho việc chuyển dữ liệu từ MongoDB).
 * Ghi đè an toàn: chạy lại nhiều lần không tạo trùng; chỉ ghi khi dữ liệu khác.
 */
@Service
public class UserImportService {

    /** KEPT_TARGET: tài khoản đã có ở PostgreSQL và khác nguồn, giữ bản PostgreSQL (không ghi đè). */
    public enum Result { CREATED, UPDATED, UNCHANGED, KEPT_TARGET }

    private final UserJpaRepository users;
    private final UserWishlistRepository wishlist;

    public UserImportService(UserJpaRepository users, UserWishlistRepository wishlist) {
        this.users = users;
        this.wishlist = wishlist;
    }

    /** Nhập và ghi đè tài khoản đã có (dùng trước khi website chuyển sang PostgreSQL). */
    @Transactional
    public Result upsert(UserImportRecord r) {
        return upsert(r, true);
    }

    /**
     * Mỗi tài khoản một giao dịch: lỗi ở một tài khoản không làm hỏng các tài khoản khác.
     * overwriteExisting = false: tài khoản đã có ở PostgreSQL mà khác nguồn thì GIỮ bản PostgreSQL
     * (sau khi website đã dùng PostgreSQL, đây mới là dữ liệu mới nhất; MongoDB chỉ còn là bản cũ).
     */
    @Transactional
    public Result upsert(UserImportRecord r, boolean overwriteExisting) {
        Optional<UserImportRecord> current = export(r.id());
        if (current.isPresent() && current.get().equals(normalize(r))) return Result.UNCHANGED;
        if (current.isPresent() && !overwriteExisting) return Result.KEPT_TARGET;

        UserEntity u = users.findWithAddressesById(r.id()).orElseGet(UserEntity::new);
        boolean created = u.getId() == null;
        u.setId(r.id());
        u.setName(r.name());
        u.setEmail(r.email());
        u.setPasswordHash(r.passwordHash());
        u.setRole(r.role());
        u.setAvatar(r.avatar());
        u.setPhone(r.phone());
        u.setActive(r.active());
        u.setGoogleId(r.googleId());
        u.setAuthProvider(r.authProvider());
        u.setResetPasswordToken(r.resetPasswordToken());
        u.setResetPasswordExpire(r.resetPasswordExpire());
        u.setCreatedAt(r.createdAt());
        u.setUpdatedAt(r.updatedAt());
        u.setPreserveTimestamps(true); // giữ đúng thời gian của dữ liệu gốc

        List<UserImportRecord.Address> currentAddresses = current.map(UserImportRecord::addresses).orElse(List.of());
        if (!currentAddresses.equals(r.addresses())) {
            u.replaceAddresses(r.addresses().stream().map(UserImportService::toEntity).toList());
        }
        users.saveAndFlush(u);

        List<String> currentWishlist = current.map(UserImportRecord::wishlist).orElse(List.of());
        if (!currentWishlist.equals(r.wishlist())) {
            // Xóa qua entity rồi flush để Hibernate cũng bỏ bản sao trong bộ nhớ, sau đó mới thêm lại theo thứ tự mới
            wishlist.deleteAll(wishlist.findByUserIdOrderByPositionAsc(r.id()));
            wishlist.flush();
            for (int i = 0; i < r.wishlist().size(); i++) {
                wishlist.save(new UserWishlistItem(r.id(), r.wishlist().get(i), i));
            }
        }
        return created ? Result.CREATED : Result.UPDATED;
    }

    /** Đọc lại tài khoản từ PostgreSQL dưới dạng record để đối chiếu với nguồn. */
    @Transactional(readOnly = true)
    public Optional<UserImportRecord> export(String id) {
        return users.findWithAddressesById(id).map(u -> new UserImportRecord(
                u.getId(), u.getName(), u.getEmail(), u.getPasswordHash(), u.getRole(), u.getAvatar(), u.getPhone(),
                u.isActive(), u.getGoogleId(), u.getAuthProvider(), u.getResetPasswordToken(),
                truncate(u.getResetPasswordExpire()),
                u.getAddresses().stream().map(a -> new UserImportRecord.Address(a.getFullName(), a.getPhone(), a.getStreet(),
                        a.getWard(), a.getDistrict(), a.getProvince(), a.isDefault())).toList(),
                wishlist.findByUserIdOrderByPositionAsc(id).stream().map(UserWishlistItem::getProductId).toList(),
                truncate(u.getCreatedAt()), truncate(u.getUpdatedAt())));
    }

    @Transactional(readOnly = true)
    public long count() {
        return users.count();
    }

    /** MongoDB lưu thời gian tới mili giây; so sánh ở cùng độ chính xác. */
    private static UserImportRecord normalize(UserImportRecord r) {
        return new UserImportRecord(r.id(), r.name(), r.email(), r.passwordHash(), r.role(), r.avatar(), r.phone(),
                r.active(), r.googleId(), r.authProvider(), r.resetPasswordToken(), truncate(r.resetPasswordExpire()),
                r.addresses(), r.wishlist(), truncate(r.createdAt()), truncate(r.updatedAt()));
    }

    private static java.time.Instant truncate(java.time.Instant t) {
        return t == null ? null : t.truncatedTo(ChronoUnit.MILLIS);
    }

    private static UserAddressEntity toEntity(UserImportRecord.Address a) {
        UserAddressEntity e = new UserAddressEntity();
        e.setFullName(a.fullName());
        e.setPhone(a.phone());
        e.setStreet(a.street());
        e.setWard(a.ward());
        e.setDistrict(a.district());
        e.setProvince(a.province());
        e.setDefault(a.isDefault());
        return e;
    }

    /** Dùng khi đối chiếu: so sánh có xét độ chính xác thời gian như nhau. */
    public static boolean sameData(UserImportRecord source, UserImportRecord stored) {
        return Objects.equals(normalize(source), normalize(stored));
    }
}
