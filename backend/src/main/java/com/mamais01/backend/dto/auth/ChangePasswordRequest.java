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
    @Size(min = 8, message = "Mật khẩu cần ít nhất 8 ký tự")
    @Size(max = 72, message = "Mật khẩu quá dài (tối đa 72 ký tự không dấu)")
    private String newPassword;
}
