package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {
    @NotBlank(message = "Please provide email")
    @Email
    private String email;

    @NotBlank(message = "Please provide password")
    private String password;
}
