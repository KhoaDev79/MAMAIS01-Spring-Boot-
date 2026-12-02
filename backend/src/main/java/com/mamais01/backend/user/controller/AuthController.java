package com.mamais01.backend.user.controller;

import com.mamais01.backend.common.web.Pagination;
import com.mamais01.backend.dto.auth.*;
import com.mamais01.backend.model.User;
import com.mamais01.backend.user.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final com.mamais01.backend.user.service.PasswordResetService passwordReset;
    private final com.mamais01.backend.user.service.EmailCodeLoginService emailCodeLogin;
    private final com.mamais01.backend.common.web.ClientIp clientIp;
    private final com.mamais01.backend.common.web.TurnstileVerifier turnstile;

    public AuthController(AuthService authService, com.mamais01.backend.user.service.PasswordResetService passwordReset,
                          com.mamais01.backend.user.service.EmailCodeLoginService emailCodeLogin,
                          com.mamais01.backend.common.web.ClientIp clientIp,
                          com.mamais01.backend.common.web.TurnstileVerifier turnstile) {
        this.authService = authService;
        this.passwordReset = passwordReset;
        this.emailCodeLogin = emailCodeLogin;
        this.clientIp = clientIp;
        this.turnstile = turnstile;
    }

    /** Thông báo chung sau khi đăng ký: giống nhau dù email đã có tài khoản hay chưa (không dò được email). */
    static final String REGISTER_SENT = "Vui lòng kiểm tra email: chúng tôi đã gửi mã xác nhận 6 số (hiệu lực 10 phút). "
            + "Nhập mã để hoàn tất đăng ký / đăng nhập.";

    // POST /api/auth/email-code/check  { email } → kiểm tra email đã có tài khoản chưa
    @PostMapping("/email-code/check")
    public ResponseEntity<Map<String, Object>> checkEmail(@RequestBody Map<String, Object> body, HttpServletRequest http) {
        boolean exists = emailCodeLogin.emailExists(String.valueOf(body.getOrDefault("email", "")), clientIp.of(http));
        return ResponseEntity.ok(Map.of("exists", exists));
    }

    // POST /api/auth/email-code  { email, firstName?, lastName?, turnstileToken } → gửi mã đăng nhập 6 số
    // (email chưa có tài khoản cũng gửi). turnstileToken: chứng minh người thật (Cloudflare Turnstile) → bot không spam email được
    @PostMapping("/email-code")
    public ResponseEntity<Map<String, Object>> emailCode(@RequestBody Map<String, Object> body, HttpServletRequest http) {
        Object token = body.get("turnstileToken");
        turnstile.verify(token != null ? String.valueOf(token) : null,
                com.mamais01.backend.common.web.TurnstileVerifier.ACTION_LOGIN, clientIp.of(http));
        emailCodeLogin.requestCode(
                String.valueOf(body.getOrDefault("email", "")),
                body.get("firstName") != null ? String.valueOf(body.get("firstName")) : null,
                body.get("lastName")  != null ? String.valueOf(body.get("lastName"))  : null,
                clientIp.of(http));
        return ResponseEntity.ok(Map.of("success", true,
                "message", com.mamais01.backend.user.service.EmailCodeLoginService.SENT));
    }

    // POST /api/auth/email-code/verify  { email, code, marketingOptIn } → đăng nhập (tạo tài khoản nếu chưa có)
    @PostMapping("/email-code/verify")
    public ResponseEntity<AuthResponse> verifyEmailCode(@RequestBody Map<String, Object> body, HttpServletRequest http) {
        return ResponseEntity.ok(emailCodeLogin.verify(String.valueOf(body.getOrDefault("email", "")),
                String.valueOf(body.getOrDefault("code", "")), Boolean.TRUE.equals(body.get("marketingOptIn")),
                clientIp.of(http)));
    }

    // POST /api/auth/forgot-password  { email } → luôn cùng 1 câu trả lời (không lộ email nào đã đăng ký)
    @PostMapping("/forgot-password")
    public ResponseEntity<Map<String, Object>> forgotPassword(@RequestBody Map<String, String> body, HttpServletRequest http) {
        passwordReset.requestCode(body.get("email"), clientIp.of(http));
        return ResponseEntity.ok(Map.of("success", true,
                "message", com.mamais01.backend.user.service.PasswordResetService.GENERIC_SENT));
    }

    // POST /api/auth/reset-password  { email, code, newPassword } → đăng nhập luôn
    @PostMapping("/reset-password")
    public ResponseEntity<AuthResponse> resetPassword(@RequestBody Map<String, String> body, HttpServletRequest http) {
        return ResponseEntity.ok(passwordReset.resetPassword(body.get("email"), body.get("code"), body.get("newPassword"),
                clientIp.of(http)));
    }

    // POST /api/auth/login
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        // IP thật của khách: chỉ đọc X-Forwarded-For khi request đi qua proxy khai báo trong TRUSTED_PROXIES
        return ResponseEntity.ok(authService.login(request, clientIp.of(http)));
    }

    // POST /api/auth/register  { name, email, password } → 202: gửi mã xác nhận về email, CHƯA tạo tài khoản.
    // Nhập đúng mã ở /email-code/verify → tài khoản được tạo với mật khẩu đã chọn. Câu trả lời giống nhau cho mọi email.
    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request, HttpServletRequest http) {
        emailCodeLogin.requestRegistration(request.getEmail(), request.getName(), request.getPassword(), clientIp.of(http));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of("success", true, "pendingVerification", true,
                "message", REGISTER_SENT));
    }

    // POST /api/auth/google
    @PostMapping("/google")
    public ResponseEntity<AuthResponse> googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        return ResponseEntity.ok(authService.googleLogin(request));
    }

    // GET /api/auth/me
    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getProfile(@AuthenticationPrincipal User currentUser) {
        User user = authService.getProfile(currentUser);
        return ResponseEntity.ok(Map.of("success", true, "user", user));
    }

    // PUT /api/auth/me
    @PutMapping("/me")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        User user = authService.updateProfile(currentUser, request);
        return ResponseEntity.ok(Map.of("success", true, "user", user));
    }

    // PUT /api/auth/change-password
    @PutMapping("/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @AuthenticationPrincipal User currentUser,
            @Valid @RequestBody ChangePasswordRequest request) {
        AuthResponse response = authService.changePassword(currentUser, request);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "token", response.getToken(),
                "message", "Password changed successfully"
        ));
    }

    // POST /api/auth/wishlist/{productId}
    @PostMapping("/wishlist/{productId}")
    public ResponseEntity<Map<String, Object>> toggleWishlist(
            @AuthenticationPrincipal User currentUser,
            @PathVariable String productId) {
        return ResponseEntity.ok(Map.of("success", true, "wishlist", authService.toggleWishlist(currentUser, productId)));
    }

    // ========== Admin endpoints ==========

    // GET /api/auth/users
    @GetMapping("/users")
    public ResponseEntity<Map<String, Object>> getAllUsers(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String search) {

        page = Pagination.page(page);   // A10: page < 1 → 1
        limit = Pagination.limit(limit); // A10: limit trong khoảng 1..100

        Page<User> userPage = authService.searchUsers(page, limit, search);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "users", userPage.getContent(),
                "pagination", Map.of(
                        "page", page,
                        "limit", limit,
                        "total", userPage.getTotalElements(),
                        "pages", userPage.getTotalPages()
                )
        ));
    }

    // PUT /api/auth/users/{id}/toggle-active
    @PutMapping("/users/{id}/toggle-active")
    public ResponseEntity<Map<String, Object>> toggleUserActive(@PathVariable String id) {
        User user = authService.toggleUserActive(id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "isActive", user.isActive(),
                "message", "User " + (user.isActive() ? "activated" : "deactivated")
        ));
    }

    // PUT /api/auth/users/{id}/role
    @PutMapping("/users/{id}/role")
    public ResponseEntity<Map<String, Object>> updateUserRole(@PathVariable String id, @RequestBody Map<String, String> body,
                                                              @AuthenticationPrincipal User admin) {
        String role = body.get("role");
        User user = authService.updateUserRole(id, role, admin != null ? admin.getId() : null);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "user", user
        ));
    }

    // PUT /api/auth/users/{id}
    @PutMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> updateUserInfo(@PathVariable String id, @RequestBody Map<String, String> body,
                                                              @AuthenticationPrincipal User admin) {
        String name = body.get("name");
        String email = body.get("email");
        String phone = body.get("phone");

        User user = authService.updateUserInfo(id, name, email, phone, body.get("birthDate"), body.get("gender"),
                admin != null ? admin.getId() : "admin");
        return ResponseEntity.ok(Map.of(
                "success", true,
                "user", user
        ));
    }
}
