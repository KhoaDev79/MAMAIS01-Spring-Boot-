package com.mamais01.backend.dto.auth;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Đăng nhập Google, gửi 1 trong 2:
 * <ul>
 *   <li>{@code code}: mã dùng 1 lần từ popup Google (luồng Authorization Code — nút "Tiếp tục với Google" của website);
 *       backend đổi lấy ID token bằng Client Secret,</li>
 *   <li>{@code credential}: ID token (nút / One Tap chính thức của Google, app di động).</li>
 * </ul>
 */
@Data
public class GoogleLoginRequest {
    @Size(max = 2048, message = "Mã đăng nhập Google không hợp lệ")
    private String code;

    @Size(max = 4096, message = "Mã đăng nhập Google không hợp lệ")
    private String credential;

    @AssertTrue(message = "Thiếu thông tin đăng nhập Google")
    public boolean isPresent() {
        return (code != null && !code.isBlank()) || (credential != null && !credential.isBlank());
    }
}
