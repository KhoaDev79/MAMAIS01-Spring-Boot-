package com.mamais01.backend.service;

import com.mamais01.backend.dto.auth.*;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.User;
import com.mamais01.backend.repository.UserRepository;
import com.mamais01.backend.security.JwtTokenProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final RestClient restClient;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider jwtTokenProvider) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.restClient = RestClient.create();
    }

    /**
     * Login with email and password.
     */
    public AuthResponse login(LoginRequest request) {
        System.out.println("Login attempt for email: " + request.getEmail());
        User user = userRepository.findByEmail(request.getEmail().toLowerCase().trim())
                .orElseThrow(() -> {
                    System.out.println("User not found!");
                    return ApiException.unauthorized("Invalid email or password");
                });

        System.out.println("User found: " + user.getEmail() + " | Password hash in DB: " + user.getPassword());
        
        if (user.getPassword() == null) {
            System.out.println("Password hash is null!");
            throw ApiException.unauthorized("Invalid email or password");
        }
        
        System.out.println("Provided password: " + request.getPassword());
        boolean matches = passwordEncoder.matches(request.getPassword(), user.getPassword());
        System.out.println("Matches: " + matches);

        if (!matches) {
            throw ApiException.unauthorized("Invalid email or password");
        }

        if (!user.isActive()) {
            throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        }

        String token = jwtTokenProvider.generateToken(user.getId());
        return AuthResponse.of(token, user);
    }

    /**
     * Register a new user.
     */
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail().toLowerCase().trim())) {
            throw ApiException.badRequest("Email already registered");
        }

        User user = new User();
        user.setName(request.getName().trim());
        user.setEmail(request.getEmail().toLowerCase().trim());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole("user");
        user.setAuthProvider("local");

        user = userRepository.save(user);

        String token = jwtTokenProvider.generateToken(user.getId());
        return AuthResponse.of(token, user);
    }

    /**
     * Google OAuth login.
     * Receives Google access token from frontend (@react-oauth/google),
     * verifies it via Google userinfo API, then creates/finds user.
     */
    @SuppressWarnings("unchecked")
    public AuthResponse googleLogin(GoogleLoginRequest request) {
        // Verify access token by calling Google userinfo API
        Map<String, Object> userInfo;
        try {
            userInfo = restClient.get()
                    .uri("https://www.googleapis.com/oauth2/v3/userinfo")
                    .header("Authorization", "Bearer " + request.getAccessToken())
                    .retrieve()
                    .body(Map.class);
        } catch (Exception e) {
            throw ApiException.unauthorized("Invalid Google access token");
        }

        if (userInfo == null || !userInfo.containsKey("email")) {
            throw ApiException.unauthorized("Invalid Google access token");
        }

        String googleId = (String) userInfo.get("sub");
        String email = (String) userInfo.get("email");
        String name = (String) userInfo.get("name");
        String picture = (String) userInfo.get("picture");

        User user = userRepository.findByEmail(email).orElse(null);

        if (user != null) {
            // Link Google account if not already linked
            if (user.getGoogleId() == null || user.getGoogleId().isEmpty()) {
                user.setGoogleId(googleId);
                if ("local".equals(user.getAuthProvider())) {
                    user.setAuthProvider("google");
                }
                user = userRepository.save(user);
            }
        } else {
            // Create new user with random password
            user = new User();
            user.setName(name);
            user.setEmail(email);
            user.setPassword(passwordEncoder.encode(UUID.randomUUID().toString()));
            user.setGoogleId(googleId);
            user.setAuthProvider("google");
            user.setAvatar(picture != null ? picture : "");
            user = userRepository.save(user);
        }

        if (!user.isActive()) {
            throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        }

        String token = jwtTokenProvider.generateToken(user.getId());
        return AuthResponse.of(token, user);
    }

    /**
     * Get current user profile (populated wishlist handled separately if needed).
     */
    public User getProfile(User currentUser) {
        return userRepository.findById(currentUser.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));
    }

    /**
     * Update user profile.
     */
    public User updateProfile(User currentUser, UpdateProfileRequest request) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        if (request.getName() != null) user.setName(request.getName());
        if (request.getPhone() != null) user.setPhone(request.getPhone());
        if (request.getAvatar() != null) user.setAvatar(request.getAvatar());
        if (request.getAddresses() != null) user.setAddresses(request.getAddresses());

        return userRepository.save(user);
    }

    /**
     * Change password.
     */
    public AuthResponse changePassword(User currentUser, ChangePasswordRequest request) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        // Need to re-fetch with password since @JsonIgnore prevents it from being in the principal
        // For password comparison, we query again
        User userWithPassword = userRepository.findById(user.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        // The password field is @JsonIgnore but it IS loaded from MongoDB
        if (userWithPassword.getPassword() == null ||
                !passwordEncoder.matches(request.getCurrentPassword(), userWithPassword.getPassword())) {
            throw ApiException.badRequest("Current password is incorrect");
        }

        userWithPassword.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(userWithPassword);

        String token = jwtTokenProvider.generateToken(user.getId());
        return new AuthResponse(true, token, null);
    }

    /**
     * Toggle wishlist — add/remove product ID.
     */
    public User toggleWishlist(User currentUser, String productId) {
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> ApiException.notFound("User not found"));

        if (user.getWishlist().contains(productId)) {
            user.getWishlist().remove(productId);
        } else {
            user.getWishlist().add(productId);
        }

        return userRepository.save(user);
    }

    /**
     * Toggle user active status (admin).
     */
    public User toggleUserActive(String targetUserId) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> ApiException.notFound("User not found"));

        if ("admin".equals(user.getRole())) {
            throw ApiException.badRequest("Cannot deactivate admin accounts");
        }

        user.setActive(!user.isActive());
        return userRepository.save(user);
    }

    /**
     * Change user role (admin).
     */
    public User updateUserRole(User currentUser, String targetUserId, String newRole) {
        if (!"user".equals(newRole) && !"admin".equals(newRole)) {
            throw ApiException.badRequest("Invalid role. Allowed values: user, admin");
        }
        if (currentUser.getId().equals(targetUserId)) {
            throw ApiException.badRequest("You cannot change your own role");
        }

        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> ApiException.notFound("User not found"));

        user.setRole(newRole);
        return userRepository.save(user);
    }

    /**
     * Update user info (admin).
     */
    public User updateUserInfo(String targetUserId, String name, String email, String phone) {
        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> ApiException.notFound("User not found"));

        // Check email duplication if email is being changed
        if (email != null && !email.trim().isEmpty() && !email.equals(user.getEmail())) {
            if (userRepository.findByEmail(email).isPresent()) {
                throw ApiException.badRequest("Email is already in use by another account");
            }
            user.setEmail(email);
        }

        if (name != null) user.setName(name);
        if (phone != null) user.setPhone(phone);

        return userRepository.save(user);
    }
}
