package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RegisterRequest {
    @NotBlank(message = "Please provide name")
    private String name;

    @NotBlank(message = "Please provide email")
    @Email
    private String email;

    @NotBlank(message = "Please provide password")
    @Size(min = 6, message = "Password must be at least 6 characters")
    private String password;
}
