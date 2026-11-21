package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/** { credential: "<ID token Google>" } — nhận từ nút "Sign in with Google" (Google Identity Services). */
@Data
public class GoogleLoginRequest {
    @NotBlank(message = "Thiếu thông tin đăng nhập Google")
    @Size(max = 4096, message = "Mã đăng nhập Google không hợp lệ")
    private String credential;
}
