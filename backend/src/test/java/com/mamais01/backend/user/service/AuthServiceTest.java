package com.mamais01.backend.user.service;

import com.mamais01.backend.dto.auth.*;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Address;
import com.mamais01.backend.model.User;
import com.mamais01.backend.security.JwtTokenProvider;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.repository.UserJpaRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Tài khoản trên PostgreSQL thật (Testcontainers): đăng ký, đăng nhập, hồ sơ, địa chỉ, wishlist, đổi mật khẩu,
 * quản trị khách hàng. Mỗi lời gọi service là 1 giao dịch thật như khi chạy web.
 */
@DataJpaTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "jwt.secret=test-secret-test-secret-test-secret-test-secret-0123456789",
        "jwt.expiration=3600000"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({AuthService.class, UserAccountService.class, ProfileService.class, JwtTokenProvider.class, AuthServiceTest.Beans.class})
@Testcontainers
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@ExtendWith(OutputCaptureExtension.class)
class AuthServiceTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");

    @DynamicPropertySource
    static void flyway(DynamicPropertyRegistry registry) {
        registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        registry.add("spring.flyway.user", POSTGRES::getUsername);
        registry.add("spring.flyway.password", POSTGRES::getPassword);
    }

    @TestConfiguration
    static class Beans {
        @Bean
        PasswordEncoder passwordEncoder() {
            return new BCryptPasswordEncoder(4); // nhanh cho test; vẫn là BCrypt
        }
    }

    @Autowired AuthService auth;
    @Autowired UserAccountService accounts;
    @Autowired UserJpaRepository users;
    @Autowired JwtTokenProvider jwt;
    @Autowired PasswordEncoder encoder;
    @org.springframework.test.context.bean.override.mockito.MockitoBean LoginAttemptService loginAttempts;
    @org.springframework.test.context.bean.override.mockito.MockitoBean GoogleIdentityClient google;

    private static String uniqueEmail() {
        return "k" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
    }

    private AuthResponse register(String name, String email, String password) {
        RegisterRequest r = new RegisterRequest();
        r.setName(name);
        r.setEmail(email);
        r.setPassword(password);
        return auth.register(r);
    }

    private AuthResponse login(String email, String password) {
        LoginRequest r = new LoginRequest();
        r.setEmail(email);
        r.setPassword(password);
        return auth.login(r);
    }

    /** Người dùng đang đăng nhập (principal) như JwtAuthFilter dựng từ token. */
    private User me(AuthResponse res) {
        return accounts.findById(res.getUser().getId()).orElseThrow();
    }

    private static int status(Throwable e) {
        return ((ApiException) e).getStatus().value();
    }

    @Test
    void dangKy_dangNhap_jwtTroDungTaiKhoan(CapturedOutput output) {
        String email = uniqueEmail();
        AuthResponse reg = register("  Khách Mới ", "  " + email.toUpperCase() + " ", "matkhau123");

        assertThat(reg.getUser().getId()).matches("[0-9a-f]{24}");                  // id dạng ObjectId như cũ
        assertThat(reg.getUser().getEmail()).isEqualTo(email);                      // email chuẩn hóa chữ thường
        assertThat(reg.getUser().getName()).isEqualTo("Khách Mới");
        assertThat(reg.getUser().getRole()).isEqualTo("user");
        assertThat(jwt.getUserIdFromToken(reg.getToken())).isEqualTo(reg.getUser().getId());

        AuthResponse in = login(email.toUpperCase(), "matkhau123");                  // email không phân biệt hoa thường
        assertThat(in.getUser().getId()).isEqualTo(reg.getUser().getId());

        User me = accounts.findById(reg.getUser().getId()).orElseThrow();
        assertThat(me.isActive()).isTrue();
        assertThat(me.getAuthProvider()).isEqualTo("local");
        assertThat(me.getCreatedAt()).isNotNull();
        assertThat(me.getCreatedAt().getNano() % 1_000_000).as("thời gian tới mili giây như dữ liệu cũ").isZero();

        assertThat(output).as("không bao giờ ghi mật khẩu ra log").doesNotContain("matkhau123");
    }

    @Test
    void dangKyTrungEmail_khacHoaThuong_bi400() {
        String email = uniqueEmail();
        register("A", email, "matkhau123");
        assertThatThrownBy(() -> register("B", email.toUpperCase(), "matkhau123"))
                .satisfies(e -> assertThat(status(e)).isEqualTo(400))
                .hasMessage("Email already registered");
    }

    @Test
    void dangNhapSai_401_biKhoa_403() {
        String email = uniqueEmail();
        String id = register("A", email, "matkhau123").getUser().getId();

        assertThatThrownBy(() -> login(email, "sai-mat-khau")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
        assertThatThrownBy(() -> login("khong-ton-tai@mail.com", "x")).satisfies(e -> assertThat(status(e)).isEqualTo(401));

        auth.toggleUserActive(id);
        assertThatThrownBy(() -> login(email, "matkhau123")).satisfies(e -> assertThat(status(e)).isEqualTo(403));
        assertThat(accounts.findById(id).orElseThrow().isActive()).isFalse();
    }

    @Test
    void matKhauBCryptCuTuNodeJs_vanDangNhapDuoc() {
        // Tài khoản chuyển từ MongoDB: mã băm do bcryptjs ($2a$) / bcrypt ($2b$) bên Node.js tạo
        for (var version : List.of(BCryptPasswordEncoder.BCryptVersion.$2A, BCryptPasswordEncoder.BCryptVersion.$2B)) {
            UserEntity u = new UserEntity();
            u.setId(new org.bson.types.ObjectId().toHexString());
            u.setName("Khách cũ");
            String email = uniqueEmail();
            u.setEmail(email);
            u.setPasswordHash(new BCryptPasswordEncoder(version, 10).encode("matkhaucu"));
            users.saveAndFlush(u);

            assertThat(login(email, "matkhaucu").getUser().getId()).isEqualTo(u.getId());
        }
    }

    @Test
    void hoSo_diaChi_thayNhieuLan_giuThuTu() {
        User me = me(register("A", uniqueEmail(), "matkhau123"));

        UpdateProfileRequest r = new UpdateProfileRequest();
        r.setName("Tên Mới");
        r.setPhone("0901234567");
        r.setAddresses(List.of(addr("1 Lê Lợi", true), addr("2 Lê Lợi", false)));
        User saved = auth.updateProfile(me, r);
        assertThat(saved.getName()).isEqualTo("Tên Mới");
        assertThat(saved.getAddresses()).extracting(Address::getStreet).containsExactly("1 Lê Lợi", "2 Lê Lợi");

        // Đảo thứ tự + bớt 1 địa chỉ: ràng buộc (user_id, position) kiểm cuối giao dịch nên không vướng
        r = new UpdateProfileRequest();
        r.setAddresses(List.of(addr("3 Lê Lợi", false), addr("1 Lê Lợi", true)));
        saved = auth.updateProfile(me, r);
        assertThat(saved.getName()).as("trường không gửi lên thì giữ nguyên").isEqualTo("Tên Mới");
        assertThat(auth.getProfile(me).getAddresses()).extracting(Address::getStreet).containsExactly("3 Lê Lợi", "1 Lê Lợi");
    }

    @Test
    void diaChiMacDinh_dungMotDiaChi() {
        User me = me(register("A", uniqueEmail(), "matkhau123"));
        UpdateProfileRequest r = new UpdateProfileRequest();

        r.setAddresses(List.of(addr("1", false), addr("2", true)));
        assertThat(auth.updateProfile(me, r).getAddresses()).extracting(Address::isDefault).containsExactly(false, true);

        r.setAddresses(List.of(addr("1", false), addr("2", false)));
        assertThat(auth.updateProfile(me, r).getAddresses()).as("không chọn → địa chỉ đầu tiên").extracting(Address::isDefault)
                .containsExactly(true, false);

        r.setAddresses(List.of(addr("1", true), addr("2", true), addr("3", true)));
        assertThat(auth.updateProfile(me, r).getAddresses()).as("chọn nhiều → giữ cái đầu").extracting(Address::isDefault)
                .containsExactly(true, false, false);
        assertThat(auth.getProfile(me).getAddresses()).extracting(Address::isDefault).containsExactly(true, false, false);
    }

    @Test
    void duLieuQuaDai_bi400_khongPhai500() {
        User me = me(register("A", uniqueEmail(), "matkhau123"));
        UpdateProfileRequest r = new UpdateProfileRequest();
        r.setPhone("0".repeat(21));
        assertThatThrownBy(() -> auth.updateProfile(me, r))
                .satisfies(e -> assertThat(status(e)).isEqualTo(400))
                .hasMessageContaining("Số điện thoại không hợp lệ"); // 9.1: kiểm đúng định dạng SĐT Việt Nam (chặt hơn "quá dài")

        UpdateProfileRequest r2 = new UpdateProfileRequest();
        r2.setAddresses(List.of(addr("x".repeat(256), false)));
        assertThatThrownBy(() -> auth.updateProfile(me, r2)).satisfies(e -> assertThat(status(e)).isEqualTo(400));
    }

    @Test
    void wishlist_them_bo_giuThuTu() {
        User me = me(register("A", uniqueEmail(), "matkhau123"));
        assertThat(auth.toggleWishlist(me, "64b7f0c2a1b2c3d4e5f6aaa1")).containsExactly("64b7f0c2a1b2c3d4e5f6aaa1");
        assertThat(auth.toggleWishlist(me, "64b7f0c2a1b2c3d4e5f6aaa2")).containsExactly("64b7f0c2a1b2c3d4e5f6aaa1", "64b7f0c2a1b2c3d4e5f6aaa2");
        assertThat(auth.toggleWishlist(me, "64b7f0c2a1b2c3d4e5f6aaa1")).containsExactly("64b7f0c2a1b2c3d4e5f6aaa2");
        assertThat(auth.toggleWishlist(me, "64b7f0c2a1b2c3d4e5f6aaa1")).containsExactly("64b7f0c2a1b2c3d4e5f6aaa2", "64b7f0c2a1b2c3d4e5f6aaa1");
        assertThat(accounts.findById(me.getId()).orElseThrow().getWishlist()).hasSize(2);
    }

    @Test
    void doiMatKhau() {
        String email = uniqueEmail();
        User me = me(register("A", email, "matkhau123"));

        ChangePasswordRequest wrong = new ChangePasswordRequest();
        wrong.setCurrentPassword("sai");
        wrong.setNewPassword("moi123456");
        assertThatThrownBy(() -> auth.changePassword(me, wrong)).satisfies(e -> assertThat(status(e)).isEqualTo(400));

        ChangePasswordRequest ok = new ChangePasswordRequest();
        ok.setCurrentPassword("matkhau123");
        ok.setNewPassword("moi123456");
        AuthResponse res = auth.changePassword(me, ok);
        assertThat(res.getToken()).isNotBlank();
        assertThat(login(email, "moi123456").getUser().getId()).isEqualTo(me.getId());
        assertThatThrownBy(() -> login(email, "matkhau123")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
    }

    @Test
    void quanTri_timKiem_phanQuyen_doiEmail() {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        User a = me(register("Nguyễn " + tag + " An", uniqueEmail(), "matkhau123"));
        User b = me(register("Trần " + tag + " Bình", uniqueEmail(), "matkhau123"));

        Page<User> found = auth.searchUsers(1, 20, tag.toUpperCase());
        assertThat(found.getContent()).extracting(User::getId).containsExactly(b.getId(), a.getId()); // mới nhất trước
        assertThat(found.getTotalElements()).isEqualTo(2);
        assertThat(auth.searchUsers(1, 20, "%").getContent()).as("ký tự % được hiểu là chữ thường, không phải ký tự đại diện")
                .isEmpty();

        assertThatThrownBy(() -> auth.updateUserRole(a.getId(), "superadmin")).satisfies(e -> assertThat(status(e)).isEqualTo(400));
        assertThat(auth.updateUserRole(a.getId(), "admin").getRole()).isEqualTo("admin");
        assertThatThrownBy(() -> auth.toggleUserActive(a.getId()))
                .satisfies(e -> assertThat(status(e)).isEqualTo(400)).hasMessage("Cannot deactivate admin accounts");

        assertThatThrownBy(() -> auth.updateUserInfo(b.getId(), null, a.getEmail().toUpperCase(), null))
                .satisfies(e -> assertThat(status(e)).isEqualTo(400)).hasMessage("Email is already in use by another account");
        User changed = auth.updateUserInfo(b.getId(), "Bình Mới", null, "0909 123 456");
        assertThat(changed.getName()).isEqualTo("Bình Mới");
        assertThat(changed.getPhone()).as("9.1: chuẩn hóa SĐT").isEqualTo("0909123456");
        assertThatThrownBy(() -> auth.updateUserInfo(b.getId(), null, null, "0909"))
                .satisfies(e -> assertThat(status(e)).isEqualTo(400)).hasMessageContaining("Số điện thoại không hợp lệ");

        assertThatThrownBy(() -> auth.toggleUserActive("000000000000000000000000"))
                .satisfies(e -> assertThat(status(e)).isEqualTo(404));
    }

    @Test
    void datHang_dienSdtVaoHoSoNeuChuaCo() {
        User me = me(register("A", uniqueEmail(), "matkhau123"));
        accounts.fillPhoneIfMissing(me.getId(), "0901111111");
        accounts.fillPhoneIfMissing(me.getId(), "0902222222"); // đã có thì không ghi đè
        assertThat(accounts.findById(me.getId()).orElseThrow().getPhone()).isEqualTo("0901111111");
        assertThat(accounts.findEmailById(me.getId())).contains(me.getEmail());
    }

    @Test
    void dangNhap_kiemTraKhoaTruoc_saiThiGhiNhan_dungThiXoaBoDem() {
        String email = uniqueEmail();
        register("A", email, "matkhau123");
        LoginRequest wrong = new LoginRequest();
        wrong.setEmail(email.toUpperCase());
        wrong.setPassword("sai");
        assertThatThrownBy(() -> auth.login(wrong, "1.2.3.4")).satisfies(e -> assertThat(status(e)).isEqualTo(401));
        org.mockito.Mockito.verify(loginAttempts).recordFailure(email, "1.2.3.4");

        LoginRequest ok = new LoginRequest();
        ok.setEmail(email);
        ok.setPassword("matkhau123");
        auth.login(ok, "1.2.3.4");
        org.mockito.Mockito.verify(loginAttempts).recordSuccess(email);

        // Đang bị khóa: không so mật khẩu, trả 429 ngay cả khi mật khẩu đúng
        org.mockito.Mockito.doThrow(ApiException.tooManyRequests(LoginAttemptService.LOCKED_MESSAGE))
                .when(loginAttempts).checkAllowed(email, "1.2.3.4");
        assertThatThrownBy(() -> auth.login(ok, "1.2.3.4")).satisfies(e -> assertThat(status(e)).isEqualTo(429));
    }

    @Test
    void matKhauQua72Byte_khongGayLoi500() {
        String email = uniqueEmail();
        register("A", email, "matkhau123");
        String tooLong = "mật khẩu rất dài có dấu ".repeat(4); // > 72 byte UTF-8
        assertThatThrownBy(() -> login(email, tooLong)).satisfies(e -> assertThat(status(e)).isEqualTo(401));
        assertThatThrownBy(() -> register("B", uniqueEmail(), tooLong)).satisfies(e -> assertThat(status(e)).isEqualTo(400));
    }

    private AuthResponse googleLogin(String token, String sub, String email, String name) {
        org.mockito.Mockito.when(google.fetchProfile(token))
                .thenReturn(new GoogleIdentityClient.GoogleProfile(sub, email, name, "https://anh.google/p.jpg"));
        GoogleLoginRequest r = new GoogleLoginRequest();
        r.setAccessToken(token);
        return auth.googleLogin(r);
    }

    @Test
    void google_taiKhoanMoi_taoTaiKhoanGoogle() {
        String email = uniqueEmail();
        AuthResponse res = googleLogin("g-new", "sub-" + email, email.toUpperCase(), "Khách Google");
        User me = me(res);
        assertThat(me.getEmail()).isEqualTo(email);
        assertThat(me.getAuthProvider()).isEqualTo("google");
        assertThat(me.getGoogleId()).isEqualTo("sub-" + email);
        assertThat(me.getAvatar()).isEqualTo("https://anh.google/p.jpg");
        assertThat(googleLogin("g-new-2", "sub-" + email, email, "Khách Google").getUser().getId())
                .as("đăng nhập lần 2 không tạo trùng").isEqualTo(me.getId());
    }

    @Test
    void google_emailDaCoTaiKhoanThuong_lienKetVaoTaiKhoanDo() {
        String email = uniqueEmail();
        String id = register("Khách", email, "matkhau123").getUser().getId();
        AuthResponse res = googleLogin("g-link", "sub-link-" + email, email, "Tên Google");
        assertThat(res.getUser().getId()).isEqualTo(id);
        User me = me(res);
        assertThat(me.getGoogleId()).isEqualTo("sub-link-" + email);
        assertThat(me.getAuthProvider()).isEqualTo("google");
        assertThat(me.getName()).as("không đổi tên khách đã đặt").isEqualTo("Khách");
        // Tài khoản mật khẩu chưa xác minh email → Google chứng minh chủ email → mật khẩu cũ bị thu hồi (chống chiếm trước tài khoản)
        assertThatThrownBy(() -> login(email, "matkhau123")).as("mật khẩu đặt trước khi xác minh không còn dùng được")
                .isInstanceOf(com.mamais01.backend.exception.ApiException.class);
    }

    @Test
    void google_thieuTen_dungPhanTruocAcongEmail_taiKhoanKhoa403() {
        String email = uniqueEmail();
        User me = me(googleLogin("g-noname", "sub-n-" + email, email, null));
        assertThat(me.getName()).isEqualTo(email.substring(0, email.indexOf('@')));
        auth.toggleUserActive(me.getId());
        assertThatThrownBy(() -> googleLogin("g-noname-2", "sub-n-" + email, email, null))
                .satisfies(e -> assertThat(status(e)).isEqualTo(403));
    }

    private static Address addr(String street, boolean isDefault) {
        Address a = new Address();
        a.setFullName("Người nhận");
        a.setPhone("0901");
        a.setStreet(street);
        a.setWard("Phường 1");
        a.setProvince("HCM");
        a.setDefault(isDefault);
        return a;
    }
}
