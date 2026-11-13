package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {
    @NotBlank(message = "Please provide name")
    @Size(max = 100, message = "Họ tên quá dài (tối đa 100 ký tự)")
    private String name;

    @NotBlank(message = "Please provide email")
    @Email
    @Size(max = 255, message = "Email quá dài (tối đa 255 ký tự)")
    private String email;

    @NotBlank(message = "Please provide password")
    @Size(min = 6, message = "Password must be at least 6 characters")
    @Size(max = 72, message = "Mật khẩu quá dài (tối đa 72 ký tự không dấu)")
    private String password;
}
