package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class GoogleLoginRequest {
    @NotBlank(message = "No access token provided")
    @Size(max = 4096, message = "Mã đăng nhập Google không hợp lệ")
    private String accessToken;
}
