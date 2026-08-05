package com.mamais01.backend.dto.auth;

import com.mamais01.backend.model.Address;
import lombok.Data;

import java.util.List;

/**
 * Request DTO for updating user profile (PUT /api/auth/me).
 */
@Data
public class UpdateProfileRequest {
    private String name;
    private String phone;
    private String avatar;
    private List<Address> addresses;
}
