package com.mamais01.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Tài khoản dạng dữ liệu API / người dùng đang đăng nhập (principal), giữ nguyên JSON trả cho frontend.
 * Dữ liệu thật nằm ở PostgreSQL (module user, {@code UserEntity}); lấy qua {@code UserAccountService}.
 * Không còn là document MongoDB (bộ sưu tập users cũ chỉ còn dùng làm nguồn chuyển dữ liệu).
 */
@Data
public class User {

    @JsonProperty("_id")
    private String id;

    private String name;

    private String email;

    @JsonIgnore
    private String password;

    /** Lần đổi mật khẩu gần nhất — chỉ dùng nội bộ để từ chối JWT cũ, không trả ra API. */
    @JsonIgnore
    private java.time.Instant passwordChangedAt;

    private String role = "user"; // "user" | "admin"

    private String avatar = "";

    private String phone = "";

    /** Ngày sinh dạng yyyy-MM-dd (9.1); null = chưa cập nhật. */
    private java.time.LocalDate birthDate;

    /** male | female | other | undisclosed (9.1); null = chưa cập nhật. */
    private String gender;

    private List<Address> addresses = new ArrayList<>();

    private List<String> wishlist = new ArrayList<>();

    @JsonProperty("isActive")
    private boolean isActive = true;

    @JsonIgnore
    private String resetPasswordToken;

    @JsonIgnore
    private Instant resetPasswordExpire;

    private String googleId;

    private String authProvider = "local"; // "local" | "google"

    private Instant createdAt;

    private Instant updatedAt;
}
