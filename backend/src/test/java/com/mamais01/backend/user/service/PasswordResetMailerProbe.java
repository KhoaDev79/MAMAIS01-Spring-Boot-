package com.mamais01.backend.user.service;

/** Cho test ở package khác gọi hàm dựng email mã (package-private). */
public class PasswordResetMailerProbe {
    public String code(String code) {
        return new PasswordResetMailer(null).codeEmail("[MAMAIS01] Mã đăng nhập: " + code, "Mã đăng nhập", "Xin chào,",
                "Mã đăng nhập MAMAIS01 của bạn là:", code, java.util.List.of(), "Bỏ qua nếu không phải bạn.");
    }
}
