package com.mamais01.backend.user.dto;

import java.time.Instant;
import java.util.List;

/**
 * Dữ liệu 1 tài khoản dùng khi chuyển từ MongoDB sang PostgreSQL (và để đối chiếu sau khi chuyển).
 * So sánh bằng equals: 2 bản ghi bằng nhau nghĩa là dữ liệu đã chuyển đúng.
 */
public record UserImportRecord(
        String id,
        String name,
        String email,
        String passwordHash,
        String role,
        String avatar,
        String phone,
        boolean active,
        String googleId,
        String authProvider,
        String resetPasswordToken,
        Instant resetPasswordExpire,
        List<Address> addresses,
        List<String> wishlist,
        Instant createdAt,
        Instant updatedAt) {

    public record Address(String fullName, String phone, String street, String ward, String district,
                          String province, boolean isDefault) {}
}
