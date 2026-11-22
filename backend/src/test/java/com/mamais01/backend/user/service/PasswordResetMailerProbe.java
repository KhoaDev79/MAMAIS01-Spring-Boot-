package com.mamais01.backend.user.service;

/** Cho test ở package khác gọi hàm dựng email mã (package-private). */
public class PasswordResetMailerProbe {
    public String code(String code) {
        return new PasswordResetMailer(null).codeEmail("[MAMAÉ Atelier] Mã đăng nhập: " + code, "Mã đăng nhập", "Xin chào,",
                "Mã đăng nhập MAMAÉ Atelier của bạn là:", code, java.util.List.of(), "Bỏ qua nếu không phải bạn.");
    }
}
