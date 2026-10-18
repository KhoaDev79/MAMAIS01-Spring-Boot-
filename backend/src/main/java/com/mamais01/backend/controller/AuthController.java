package com.mamais01.backend.controller;

import com.mamais01.backend.dto.auth.*;
import com.mamais01.backend.model.User;
import com.mamais01.backend.repository.UserRepository;
import com.mamais01.backend.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;

    public AuthController(AuthService authService, UserRepository userRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
    }

    // POST /api/auth/login
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    // POST /api/auth/register
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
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
            @RequestBody UpdateProfileRequest request) {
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
        User user = authService.toggleWishlist(currentUser, productId);
        return ResponseEntity.ok(Map.of("success", true, "wishlist", user.getWishlist()));
    }

    // ========== Admin endpoints ==========

    // GET /api/auth/users
    @GetMapping("/users")
    public ResponseEntity<Map<String, Object>> getAllUsers(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit,
            @RequestParam(required = false) String search) {

        PageRequest pageable = PageRequest.of(page - 1, limit, Sort.by(Sort.Direction.DESC, "createdAt"));

        Page<User> userPage;
        if (search != null && !search.isBlank()) {
            userPage = userRepository.searchByNameOrEmail(search, pageable);
        } else {
            userPage = userRepository.findAll(pageable);
        }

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
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @AuthenticationPrincipal User currentUser,
            @PathVariable String id,
            @RequestBody Map<String, String> body) {
        String role = body.get("role");
        User user = authService.updateUserRole(currentUser, id, role);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "user", user
        ));
    }

    // PUT /api/auth/users/{id}
    @PutMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> updateUserInfo(@PathVariable String id, @RequestBody Map<String, String> body) {
        String name = body.get("name");
        String email = body.get("email");
        String phone = body.get("phone");
        
        User user = authService.updateUserInfo(id, name, email, phone);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "user", user
        ));
    }
}
