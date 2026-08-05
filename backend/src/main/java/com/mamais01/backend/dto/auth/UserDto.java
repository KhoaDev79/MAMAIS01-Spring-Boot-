package com.mamais01.backend.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import java.util.List;

/**
 * User DTO returned to frontend.
 * Matches the existing response shape:
 * { _id, name, email, role, avatar, wishlist }
 */
@Data
public class UserDto {
    @JsonProperty("_id")
    private String id;
    private String name;
    private String email;
    private String role;
    private String avatar;
    private List<String> wishlist;

    public static UserDto fromUser(com.mamais01.backend.model.User user) {
        UserDto dto = new UserDto();
        dto.setId(user.getId());
        dto.setName(user.getName());
        dto.setEmail(user.getEmail());
        dto.setRole(user.getRole());
        dto.setAvatar(user.getAvatar());
        dto.setWishlist(user.getWishlist());
        return dto;
    }
}
