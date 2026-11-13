package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class ChangePasswordRequest {
    @NotBlank(message = "Current password is required")
    @Size(max = 256, message = "Mật khẩu quá dài")
    private String currentPassword;

    @NotBlank(message = "New password is required")
    @Size(min = 6, message = "Password must be at least 6 characters")
    @Size(max = 72, message = "Mật khẩu quá dài (tối đa 72 ký tự không dấu)")
    private String newPassword;
}
