package com.mamais01.backend.user.service;

import com.mamais01.backend.dto.auth.*;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Address;
import com.mamais01.backend.model.User;
import com.mamais01.backend.security.JwtTokenProvider;
import com.mamais01.backend.user.entity.UserAddressEntity;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.entity.UserWishlistItem;
import com.mamais01.backend.user.repository.UserJpaRepository;
import com.mamais01.backend.user.repository.UserWishlistRepository;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Tài khoản: đăng ký / đăng nhập (email, Google), hồ sơ, đổi mật khẩu, wishlist, quản trị khách hàng.
 * Dữ liệu ở PostgreSQL (bảng users, user_addresses, user_wishlist). Thông báo lỗi và JSON giữ nguyên như trước.
 */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final Set<String> ROLES = Set.of(UserEntity.ROLE_USER, UserEntity.ROLE_ADMIN);
    private static final int PRODUCT_ID_MAX = 24;
    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserJpaRepository users;
    private final UserWishlistRepository wishlist;
    private final UserAccountService accounts;
    private final LoginAttemptService loginAttempts;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final GoogleIdentityClient google;
    private final ProfileService profiles;

    public AuthService(UserJpaRepository users,
                       UserWishlistRepository wishlist,
                       UserAccountService accounts,
                       LoginAttemptService loginAttempts,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider,
                       GoogleIdentityClient google,
                       ProfileService profiles) {
        this.profiles = profiles;
        this.users = users;
        this.wishlist = wishlist;
        this.accounts = accounts;
        this.loginAttempts = loginAttempts;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.google = google;
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        return login(request, null);
    }

    /**
     * Đăng nhập bằng email + mật khẩu. Không bao giờ ghi mật khẩu / mã băm ra log.
     * Chống dò mật khẩu (A6): sai quá nhiều lần theo email / IP → 429, kiểm tra TRƯỚC khi so mật khẩu.
     */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, String clientIp) {
        String email = normalizeEmail(request.getEmail());
        loginAttempts.checkAllowed(email, clientIp);

        UserEntity user = users.findByEmail(email).orElse(null);
        if (user == null || !passwordMatches(request.getPassword(), user.getPasswordHash())) {
            loginAttempts.recordFailure(email, clientIp); // email không tồn tại cũng tính, tránh dò email
            throw ApiException.unauthorized("Invalid email or password");
        }
        loginAttempts.recordSuccess(email);
        if (!user.isActive()) {
            throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        }
        return AuthResponse.of(jwtTokenProvider.generateToken(user.getId(), user.getPasswordChangedAt()), accounts.toView(user));
    }

    /** Đăng ký tài khoản mới. Id dạng ObjectId 24 ký tự như tài khoản cũ. */
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = InputLimits.check(normalizeEmail(request.getEmail()), InputLimits.EMAIL, "Email");
        if (users.existsByEmail(email)) {
            throw ApiException.badRequest("Email already registered");
        }

        UserEntity user = new UserEntity();
        user.setId(new ObjectId().toHexString());
        user.setName(InputLimits.check(request.getName().trim(), InputLimits.NAME, "Họ tên"));
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(requireBcryptLength(request.getPassword())));
        user.setRole(UserEntity.ROLE_USER);
        user.setAuthProvider(UserEntity.PROVIDER_LOCAL);
        saveNewAccount(user);

        return AuthResponse.of(jwtTokenProvider.generateToken(user.getId(), user.getPasswordChangedAt()), accounts.toView(user));
    }

    /**
     * Đăng nhập Google: frontend gửi access token, backend xác minh qua Google userinfo
     * rồi tìm tài khoản theo email (liên kết Google nếu chưa) hoặc tạo tài khoản mới.
     */
    @Transactional
    public AuthResponse googleLogin(GoogleLoginRequest request) {
        if (!request.isPresent()) throw ApiException.badRequest("Thiếu thông tin đăng nhập Google");
        GoogleIdentityClient.GoogleProfile profile = request.getCode() != null && !request.getCode().isBlank()
                ? google.fetchProfileFromCode(request.getCode().trim())   // nút của website (luồng Authorization Code)
                : google.fetchProfile(request.getCredential().trim());    // ID token trực tiếp
        String googleId = profile.googleId();
        String email = normalizeEmail(profile.email());
        String name = profile.name();
        String picture = profile.picture();

        UserEntity user = users.findByEmail(email).orElse(null);
        if (user != null) {
            // Tài khoản đã liên kết 1 tài khoản Google KHÁC (cùng email, khác "sub") → không cho đăng nhập thay
            // (email Google có thể được tái cấp / đổi chủ, alias Workspace...)
            if (user.getGoogleId() != null && !user.getGoogleId().isEmpty() && !user.getGoogleId().equals(googleId)) {
                throw ApiException.unauthorized("Tài khoản này đã liên kết với một tài khoản Google khác");
            }
            // Google vừa chứng minh chủ email (tài khoản mật khẩu chưa xác minh → thu hồi mật khẩu cũ, xem UserEntity)
            if (!user.isEmailVerified()) user.markEmailVerified(passwordEncoder.encode(UUID.randomUUID().toString()));
            // Liên kết tài khoản Google nếu chưa liên kết
            if (user.getGoogleId() == null || user.getGoogleId().isEmpty()) {
                user.setGoogleId(googleId);
                if (!UserEntity.PROVIDER_GOOGLE.equals(user.getAuthProvider())) { // local / email → gắn Google
                    user.setAuthProvider(UserEntity.PROVIDER_GOOGLE);
                }
            }
        } else {
            user = new UserEntity();
            user.setId(new ObjectId().toHexString());
            user.setName(googleDisplayName(name, email));
            user.setEmail(email);
            user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString())); // mật khẩu ngẫu nhiên
            user.setGoogleId(googleId);
            user.setAuthProvider(UserEntity.PROVIDER_GOOGLE);
            user.setEmailVerified(true);
            user.setAvatar(picture != null ? picture : "");
            saveNewAccount(user);
        }

        if (!user.isActive()) {
            throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        }
        return AuthResponse.of(jwtTokenProvider.generateToken(user.getId(), user.getPasswordChangedAt()), accounts.toView(user));
    }

    @Transactional(readOnly = true)
    public User getProfile(User currentUser) {
        return accounts.toView(load(currentUser.getId()));
    }

    /** Cập nhật hồ sơ: chỉ đổi những trường được gửi lên. */
    @Transactional
    public User updateProfile(User currentUser, UpdateProfileRequest request) {
        UserEntity user = load(currentUser.getId());

        // Họ tên / SĐT / ngày sinh / giới tính: quy tắc + nhật ký ở ProfileService (SĐT đã có và ngày sinh đã đặt bị khóa)
        profiles.applyOwn(user, request.getName(), request.getPhone(), request.getBirthDate(), request.getGender());
        if (request.getAvatar() != null) {
            String avatar = InputLimits.check(request.getAvatar().trim(), InputLimits.AVATAR, "Ảnh đại diện");
            // Chỉ nhận ảnh http(s) (hoặc rỗng = bỏ ảnh): chặn javascript: / data: hiển thị ở trang quản trị và nơi khác
            if (!avatar.isEmpty() && !avatar.matches("(?i)^https?://[^\\s]+$")) {
                throw ApiException.badRequest("Ảnh đại diện phải là đường dẫn http(s)");
            }
            user.setAvatar(avatar);
        }
        if (request.getAddresses() != null) {
            if (request.getAddresses().size() > InputLimits.MAX_ADDRESSES) {
                throw ApiException.badRequest("Tối đa " + InputLimits.MAX_ADDRESSES + " địa chỉ");
            }
            user.replaceAddresses(request.getAddresses().stream().map(AuthService::toEntity).toList());
        }
        users.saveAndFlush(user);
        return accounts.toView(user);
    }

    @Transactional
    public AuthResponse changePassword(User currentUser, ChangePasswordRequest request) {
        UserEntity user = load(currentUser.getId());
        if (!passwordMatches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(requireBcryptLength(request.getNewPassword())));
        // Đăng xuất mọi thiết bị khác; thiết bị hiện tại nhận token mới ngay bên dưới
        user.setPasswordChangedAt(java.time.Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MILLIS)); // khớp "phiên bản mật khẩu" trong JWT
        return new AuthResponse(true, jwtTokenProvider.generateToken(user.getId(), user.getPasswordChangedAt()), null);
    }

    /** Thêm / bỏ sản phẩm khỏi wishlist; trả danh sách sau khi đổi (đúng thứ tự thêm vào). */
    @Transactional
    public List<String> toggleWishlist(User currentUser, String productId) {
        String userId = load(currentUser.getId()).getId();
        if (productId == null || productId.isBlank() || productId.length() > PRODUCT_ID_MAX) {
            throw ApiException.badRequest("Sản phẩm không hợp lệ");
        }
        if (wishlist.existsByUserIdAndProductId(userId, productId)) {
            wishlist.deleteItem(userId, productId);
        } else {
            wishlist.saveAndFlush(new UserWishlistItem(userId, productId, wishlist.maxPosition(userId) + 1));
        }
        return wishlist.findByUserIdOrderByPositionAsc(userId).stream().map(UserWishlistItem::getProductId).toList();
    }

    // ========== Quản trị khách hàng ==========

    /** Danh sách khách hàng (mới nhất trước), tìm theo tên hoặc email không phân biệt hoa thường. */
    @Transactional(readOnly = true)
    public Page<User> searchUsers(int page, int limit, String search) {
        PageRequest pageable = PageRequest.of(page - 1, limit, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<UserEntity> result = (search != null && !search.isBlank())
                ? users.search("%" + escapeLike(search.trim()) + "%", pageable)
                : users.findAll(pageable);
        return new PageImpl<>(accounts.toViews(result.getContent()), pageable, result.getTotalElements());
    }

    @Transactional
    public User toggleUserActive(String targetUserId) {
        UserEntity user = load(targetUserId);
        if (user.isAdmin()) {
            throw ApiException.badRequest("Cannot deactivate admin accounts");
        }
        user.setActive(!user.isActive());
        users.saveAndFlush(user);
        return accounts.toView(user);
    }

    @Transactional
    public User updateUserRole(String targetUserId, String newRole) {
        return updateUserRole(targetUserId, newRole, null);
    }

    /** Đổi vai trò. Admin không tự đổi vai trò của mình, và không hạ quyền admin cuối cùng (shop mất quyền quản trị). */
    @Transactional
    public User updateUserRole(String targetUserId, String newRole, String actorId) {
        if (!ROLES.contains(newRole)) {
            throw ApiException.badRequest("Vai trò không hợp lệ (chỉ nhận user hoặc admin)");
        }
        if (actorId != null && actorId.equals(targetUserId)) {
            throw ApiException.badRequest("Bạn không thể tự đổi vai trò của chính mình");
        }
        UserEntity user = load(targetUserId);
        if ("admin".equals(user.getRole()) && !"admin".equals(newRole) && users.countByRoleAndActiveTrue("admin") <= 1) {
            throw ApiException.badRequest("Không thể hạ quyền admin cuối cùng");
        }
        user.setRole(newRole);
        users.saveAndFlush(user);
        return accounts.toView(user);
    }

    @Transactional
    public User updateUserInfo(String targetUserId, String name, String email, String phone) {
        return updateUserInfo(targetUserId, name, email, phone, null, null, "admin");
    }

    /** Admin sửa thông tin khách (khi khách liên hệ shop): họ tên, email, SĐT, ngày sinh, giới tính — có ghi nhật ký. */
    @Transactional
    public User updateUserInfo(String targetUserId, String name, String email, String phone, String birthDate, String gender,
                               String adminId) {
        UserEntity user = load(targetUserId);

        if (email != null && !email.trim().isEmpty()) {
            String normalized = InputLimits.check(normalizeEmail(email), InputLimits.EMAIL, "Email");
            if (!normalized.equalsIgnoreCase(user.getEmail())) {
                if (users.existsByEmail(normalized)) {
                    throw ApiException.badRequest("Email is already in use by another account");
                }
                profiles.logEmailChange(user, user.getEmail(), normalized, adminId);
                user.setEmail(normalized);
            }
        }
        profiles.applyByAdmin(user, name, phone, birthDate, gender, adminId);

        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            // 2 admin cùng đổi sang một email trong cùng lúc: chỉ mục unique chặn lại
            throw ApiException.badRequest("Email is already in use by another account");
        }
        return accounts.toView(user);
    }

    // ========== Hàm phụ ==========

    private UserEntity load(String id) {
        return users.findWithAddressesById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    /** Lưu tài khoản mới; 2 người đăng ký cùng email cùng lúc thì chỉ mục unique chặn người thứ hai. */
    private void saveNewAccount(UserEntity user) {
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            log.info("Đăng ký trùng email (bị chỉ mục unique chặn)");
            throw ApiException.badRequest("Email already registered");
        }
    }

    /** BCrypt chỉ xử lý tối đa 72 byte; dài hơn thì coi như sai mật khẩu thay vì để thư viện báo lỗi 500. */
    private boolean passwordMatches(String raw, String hash) {
        if (raw == null || hash == null || utf8Length(raw) > BCRYPT_MAX_BYTES) return false;
        return passwordEncoder.matches(raw, hash);
    }

    private static String requireBcryptLength(String raw) {
        if (raw != null && utf8Length(raw) > BCRYPT_MAX_BYTES) {
            throw ApiException.badRequest("Mật khẩu quá dài (tối đa 72 ký tự không dấu)");
        }
        return raw;
    }

    private static int utf8Length(String s) {
        return s.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    /** Tên hiển thị từ Google; thiếu tên thì dùng phần trước @ của email (cột name bắt buộc). */
    private static String googleDisplayName(String name, String email) {
        String value = (name == null || name.isBlank()) ? email.substring(0, Math.max(0, email.indexOf('@'))) : name.trim();
        if (value.isBlank()) value = email;
        return value.length() > InputLimits.NAME ? value.substring(0, InputLimits.NAME) : value;
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static UserAddressEntity toEntity(Address a) {
        UserAddressEntity e = new UserAddressEntity();
        e.setFullName(InputLimits.check(a.getFullName(), InputLimits.ADDRESS_PART, "Họ tên người nhận"));
        e.setPhone(InputLimits.check(a.getPhone(), InputLimits.PHONE, "Số điện thoại người nhận"));
        e.setStreet(InputLimits.check(a.getStreet(), InputLimits.STREET, "Địa chỉ"));
        e.setWard(InputLimits.check(a.getWard(), InputLimits.ADDRESS_PART, "Phường / xã"));
        e.setDistrict(InputLimits.check(a.getDistrict(), InputLimits.ADDRESS_PART, "Quận / huyện"));
        e.setProvince(InputLimits.check(a.getProvince(), InputLimits.ADDRESS_PART, "Tỉnh / thành"));
        e.setDefault(a.isDefault());
        return e;
    }
}
