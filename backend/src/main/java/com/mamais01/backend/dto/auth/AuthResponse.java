package com.mamais01.backend.dto.auth;

import lombok.AllArgsConstructor;
import lombok.Data;

/**
 * Auth response matching the existing format:
 * { success: true, token: "...", user: { _id, name, email, role, avatar, wishlist } }
 */
@Data
@AllArgsConstructor
public class AuthResponse {
    private boolean success;
    private String token;
    private UserDto user;

    /** Chỉ có ở /email-code/verify: true = tài khoản vừa được tạo (giao diện hỏi họ tên). Các API khác không trả trường này. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private Boolean newAccount;

    public AuthResponse(boolean success, String token, UserDto user) {
        this(success, token, user, null);
    }

    public static AuthResponse of(String token, com.mamais01.backend.model.User user) {
        return new AuthResponse(true, token, UserDto.fromUser(user));
    }
}
