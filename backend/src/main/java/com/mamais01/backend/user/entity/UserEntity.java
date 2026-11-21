package com.mamais01.backend.user.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Tài khoản người dùng (bảng {@code users}, PostgreSQL).
 * Id là chuỗi ObjectId 24 ký tự (giữ nguyên id cũ từ MongoDB để JWT / link đơn hàng không đổi).
 * Không trả thẳng entity ra API: chuyển sang DTO để giữ đúng JSON hiện tại.
 */
@Getter
@Setter
@Entity
@Table(name = "users")
public class UserEntity {

    public static final String ROLE_USER = "user";
    public static final String ROLE_ADMIN = "admin";
    public static final String PROVIDER_LOCAL = "local";
    public static final String PROVIDER_GOOGLE = "google";
    /** Tạo bằng đăng nhập mã email: chưa đặt mật khẩu (đặt sau bằng "Quên mật khẩu" thì thành local). */
    public static final String PROVIDER_EMAIL = "email";

    @Id
    @Column(length = 24)
    private String id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(nullable = false, length = 20)
    private String role = ROLE_USER;

    @Column(nullable = false)
    private String avatar = "";

    @Column(nullable = false, length = 20)
    private String phone = "";

    /** Ngày sinh (9.1) — khách tự đặt được 1 lần; null = chưa cập nhật. */
    @Column(name = "birth_date")
    private java.time.LocalDate birthDate;

    /** Giới tính (9.1): male | female | other | undisclosed; null = chưa cập nhật. */
    @Column(length = 20)
    private String gender;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "google_id", length = 64)
    private String googleId;

    @Column(name = "auth_provider", nullable = false, length = 20)
    private String authProvider = PROVIDER_LOCAL;

    @Column(name = "reset_password_token")
    private String resetPasswordToken;

    @Column(name = "reset_password_expire")
    private Instant resetPasswordExpire;

    /** Số lần nhập sai mã đặt lại mật khẩu (V10). Đủ 5 lần thì mã bị hủy. */
    @Column(name = "reset_password_attempts", nullable = false)
    private int resetPasswordAttempts;

    /** Lần đổi mật khẩu gần nhất (V10): JWT cấp trước thời điểm này bị từ chối → đăng xuất các thiết bị khác. */
    @Column(name = "password_changed_at")
    private Instant passwordChangedAt;

    /** Chủ email đã chứng minh sở hữu (mã email / Google) chưa (V14). */
    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified;

    /**
     * Chủ email vừa chứng minh sở hữu. Nếu là tài khoản mật khẩu CHƯA từng xác minh (đăng ký kiểu cũ, có thể do kẻ gian
     * đăng ký trước bằng email người khác) → thu hồi mật khẩu đó và mọi phiên đăng nhập cũ (chủ thật đặt lại nếu cần).
     */
    public void markEmailVerified(String randomPasswordHash) {
        if (!emailVerified && PROVIDER_LOCAL.equals(authProvider)) {
            passwordHash = randomPasswordHash;
            passwordChangedAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
        }
        emailVerified = true;
    }

    /** Đồng ý nhận email ưu đãi (V11), mặc định không; marketingOptInAt = lúc đồng ý. */
    @Column(name = "marketing_opt_in", nullable = false)
    private boolean marketingOptIn;

    @Column(name = "marketing_opt_in_at")
    private Instant marketingOptInAt;

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    @org.hibernate.annotations.BatchSize(size = 50) // trang quản trị: nạp địa chỉ cả trang trong 1 truy vấn
    private List<UserAddressEntity> addresses = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Khóa lạc quan: 2 người cùng sửa một tài khoản thì người sau nhận lỗi xung đột thay vì ghi đè âm thầm. */
    @Version
    private long version;

    /** Chỉ dùng khi chuyển dữ liệu: giữ nguyên updatedAt lấy từ nguồn thay vì tự đặt thời điểm hiện tại. */
    @jakarta.persistence.Transient
    private boolean preserveTimestamps;

    /**
     * Thay toàn bộ danh sách địa chỉ, giữ đúng thứ tự (position 0, 1, 2...).
     * Nghiệp vụ: có địa chỉ thì có ĐÚNG 1 địa chỉ mặc định (xem {@link #defaultAddressIndex}).
     */
    public void replaceAddresses(List<UserAddressEntity> newAddresses) {
        addresses.clear();
        int defaultIndex = defaultAddressIndex(newAddresses.stream().map(UserAddressEntity::isDefault).toList());
        for (int i = 0; i < newAddresses.size(); i++) {
            UserAddressEntity a = newAddresses.get(i);
            a.setUser(this);
            a.setPosition(i);
            a.setDefault(i == defaultIndex);
            addresses.add(a);
        }
    }

    /**
     * Vị trí địa chỉ mặc định: địa chỉ ĐẦU TIÊN được đánh dấu mặc định; không có thì địa chỉ đầu tiên.
     * Danh sách rỗng → -1. Dùng chung cho lưu hồ sơ và chuyển dữ liệu để hai nơi cho cùng kết quả.
     */
    public static int defaultAddressIndex(List<Boolean> defaultFlags) {
        if (defaultFlags.isEmpty()) return -1;
        int first = defaultFlags.indexOf(Boolean.TRUE);
        return first >= 0 ? first : 0;
    }

    public boolean isAdmin() {
        return ROLE_ADMIN.equals(role);
    }

    @PrePersist
    void onCreate() {
        Instant now = now();
        if (createdAt == null) createdAt = now; // dữ liệu chuyển từ MongoDB giữ nguyên ngày tạo cũ
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        if (!preserveTimestamps) updatedAt = now();
    }

    /** Thời gian tới mili giây, giống dữ liệu cũ (MongoDB) để JSON trả ra cùng định dạng. */
    private static Instant now() {
        return Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS);
    }
}
