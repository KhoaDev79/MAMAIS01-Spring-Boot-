package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class LoginRequest {
    @NotBlank(message = "Please provide email")
    @Email
    @Size(max = 255, message = "Email quá dài (tối đa 255 ký tự)")
    private String email;

    @NotBlank(message = "Please provide password")
    @Size(max = 256, message = "Mật khẩu quá dài")
    private String password;
}
