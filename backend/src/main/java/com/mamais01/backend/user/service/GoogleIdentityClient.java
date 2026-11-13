package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

/**
 * Xác minh access token Google (frontend lấy bằng @react-oauth/google) qua Google userinfo API.
 * Tách riêng để: đặt thời gian chờ (Google chậm không làm treo đăng nhập), kiểm thử được (giả lập Google),
 * và gom các quy tắc an toàn về một chỗ.
 */
@Component
public class GoogleIdentityClient {

    /** Thông tin tài khoản Google đã được Google xác nhận. */
    public record GoogleProfile(String googleId, String email, String name, String picture) {
    }

    private static final int TIMEOUT_MS = 5_000;

    private final RestClient rest;
    private final String userInfoUrl;

    @org.springframework.beans.factory.annotation.Autowired
    public GoogleIdentityClient(RestClient.Builder builder,
                                @Value("${auth.google.userinfo-url:https://www.googleapis.com/oauth2/v3/userinfo}") String userInfoUrl) {
        this(builder.requestFactory(timeouts()).build(), userInfoUrl);
    }

    /** Dùng trong test: truyền sẵn RestClient (ví dụ gắn với máy chủ Google giả lập). */
    GoogleIdentityClient(RestClient rest, String userInfoUrl) {
        this.rest = rest;
        this.userInfoUrl = userInfoUrl;
    }

    private static SimpleClientHttpRequestFactory timeouts() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(TIMEOUT_MS);
        factory.setReadTimeout(TIMEOUT_MS);
        return factory;
    }

    /**
     * Lấy hồ sơ Google từ access token. Token sai / hết hạn / Google lỗi → 401 "Invalid Google access token".
     * Email Google CHƯA xác minh → 401: nếu không chặn, kẻ gian có thể tạo tài khoản Google bằng email của người khác
     * (chưa xác minh) rồi được liên kết thẳng vào tài khoản sẵn có của người đó trên shop (chiếm tài khoản).
     */
    @SuppressWarnings("unchecked")
    public GoogleProfile fetchProfile(String accessToken) {
        Map<String, Object> info;
        try {
            info = rest.get()
                    .uri(userInfoUrl)
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve()
                    .body(Map.class);
        } catch (Exception e) {
            throw ApiException.unauthorized("Invalid Google access token");
        }
        if (info == null || !(info.get("email") instanceof String email) || email.isBlank()
                || !(info.get("sub") instanceof String sub) || sub.isBlank()) {
            throw ApiException.unauthorized("Invalid Google access token");
        }
        Object verified = info.get("email_verified");
        if (Boolean.FALSE.equals(verified) || "false".equals(verified)) {
            throw ApiException.unauthorized("Email Google chưa được xác minh");
        }
        return new GoogleProfile(sub, email, (String) info.get("name"), (String) info.get("picture"));
    }
}
