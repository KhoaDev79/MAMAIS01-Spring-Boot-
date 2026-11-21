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

    /** Proxy tin cậy: IP chính xác hoặc dải CIDR (vd. 10.0.0.0/8 của mạng Docker / load balancer). */
    private final java.util.List<Cidr> trustedProxies;

    public ClientIp(@Value("${security.trusted-proxies:}") Set<String> trustedProxies) {
        this.trustedProxies = trustedProxies.stream().map(String::trim).filter(s -> !s.isEmpty())
                .map(Cidr::parse).toList();
    }

    public String of(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        if (!trusted(remote)) return remote;
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded == null || forwarded.isBlank()) return remote;
        // Lấy IP sát proxy tin cậy nhất (phần tử cuối không phải proxy tin cậy) — phần đầu chuỗi khách tự thêm được
        String[] hops = forwarded.split(",");
        for (int i = hops.length - 1; i >= 0; i--) {
            String ip = hops[i].trim();
            if (!ip.isEmpty() && !trusted(ip)) return ip;
        }
        return remote;
    }

    private boolean trusted(String ip) {
        if (ip == null || trustedProxies.isEmpty()) return false;
        byte[] addr = Cidr.bytes(ip);
        if (addr == null) return false;
        for (Cidr c : trustedProxies) if (c.contains(addr)) return true;
        return false;
    }

    /** Dải địa chỉ IPv4 / IPv6 dạng "a.b.c.d/n" (không có "/n" = đúng 1 địa chỉ). */
    record Cidr(byte[] network, int prefix) {
        static Cidr parse(String s) {
            String[] parts = s.split("/", 2);
            byte[] net = bytes(parts[0].trim());
            if (net == null) throw new IllegalArgumentException("security.trusted-proxies: địa chỉ không hợp lệ: " + s);
            int prefix = parts.length == 2 ? Integer.parseInt(parts[1].trim()) : net.length * 8;
            return new Cidr(net, prefix);
        }

        /** Chỉ nhận chuỗi IP dạng số (không tra DNS). */
        static byte[] bytes(String ip) {
            if (ip == null || ip.isEmpty() || !ip.matches("[0-9a-fA-F:.]+")) return null;
            try {
                return java.net.InetAddress.getByName(ip).getAddress();
            } catch (java.net.UnknownHostException e) {
                return null;
            }
        }

        boolean contains(byte[] addr) {
            if (addr.length != network.length) return false;
            int full = prefix / 8, rest = prefix % 8;
            for (int i = 0; i < full; i++) if (addr[i] != network[i]) return false;
            if (rest == 0) return true;
            int mask = (0xFF << (8 - rest)) & 0xFF;
            return (addr[full] & mask) == (network[full] & mask);
        }
    }
}
