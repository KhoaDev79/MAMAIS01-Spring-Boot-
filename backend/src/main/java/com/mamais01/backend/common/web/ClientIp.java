package com.mamais01.backend.common.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Set;

/**
 * IP của khách để giới hạn tần suất (lỗi #9). Header {@code X-Forwarded-For} do người gọi TỰ ĐẶT được → trước đây kẻ spam
 * đổi header mỗi lần là vượt giới hạn. Nay chỉ tin header khi request đến từ proxy khai báo trong
 * {@code security.trusted-proxies} (IP chính xác của reverse proxy / load balancer khi triển khai thật); mặc định không tin
 * ai → dùng IP của kết nối (giống đăng nhập).
 */
@Component
public class ClientIp {

    private final Set<String> trustedProxies;

    public ClientIp(@Value("${security.trusted-proxies:}") Set<String> trustedProxies) {
        this.trustedProxies = trustedProxies.stream().map(String::trim).filter(s -> !s.isEmpty())
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
    }

    public String of(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        if (!trustedProxies.contains(remote)) return remote;
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || forwarded.isBlank()) return remote;
        // Lấy IP sát proxy tin cậy nhất (phần tử cuối không phải proxy tin cậy) — phần đầu chuỗi khách tự thêm được
        String[] hops = forwarded.split(",");
        for (int i = hops.length - 1; i >= 0; i--) {
            String ip = hops[i].trim();
            if (!ip.isEmpty() && !trustedProxies.contains(ip)) return ip;
        }
        return remote;
    }
}
