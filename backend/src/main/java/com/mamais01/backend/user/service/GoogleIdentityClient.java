package com.mamais01.backend.user.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.mamais01.backend.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

/**
 * Đăng nhập Google chuẩn "Sign in with Google" (Google Identity Services): trình duyệt nhận ID TOKEN (JWT do Google ký)
 * và gửi lên; backend xác minh bằng thư viện chính thức {@link GoogleIdTokenVerifier}:
 * <ul>
 *   <li>chữ ký RSA hợp lệ theo khóa công khai của Google (thư viện tự tải + cache khóa),</li>
 *   <li>{@code aud} = Client ID của CHÍNH shop (cấu hình {@code GOOGLE_CLIENT_ID}) — token Google cấp cho app khác bị
 *       từ chối. Trước đây backend nhận access token rồi gọi userinfo: app bên thứ ba có access token của nạn nhân là
 *       đăng nhập được shop dưới tên nạn nhân,</li>
 *   <li>{@code iss} là accounts.google.com, token còn hạn,</li>
 *   <li>email đã được Google xác minh ({@code email_verified = true}, thiếu cũng coi như CHƯA xác minh).</li>
 * </ul>
 * Không cần Client Secret. Chưa cấu hình Client ID → đăng nhập Google tắt (503), các cách đăng nhập khác vẫn chạy.
 */
@Component
public class GoogleIdentityClient {

    /** Thông tin tài khoản Google đã được Google xác nhận. */
    public record GoogleProfile(String googleId, String email, String name, String picture) {
    }

    /** Lớp xác minh token (tách ra để test thay bằng bản giả). */
    interface TokenVerifier {
        GoogleIdToken verify(String idToken) throws Exception;
    }

    private static final Logger log = LoggerFactory.getLogger(GoogleIdentityClient.class);

    private final List<String> clientIds;
    private final TokenVerifier verifier;

    @org.springframework.beans.factory.annotation.Autowired
    public GoogleIdentityClient(@Value("${auth.google.client-ids:}") String clientIds) {
        this(parse(clientIds), null);
    }

    /** Dùng trong test: truyền sẵn bộ xác minh. */
    GoogleIdentityClient(List<String> clientIds, TokenVerifier verifier) {
        this.clientIds = clientIds;
        if (verifier != null || clientIds.isEmpty()) {
            this.verifier = verifier;
        } else {
            GoogleIdTokenVerifier google = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                    .setAudience(clientIds)
                    .build();
            this.verifier = google::verify;
        }
        if (clientIds.isEmpty()) log.warn("Chưa cấu hình GOOGLE_CLIENT_ID → đăng nhập Google đang tắt");
    }

    private static List<String> parse(String raw) {
        return raw == null ? List.of() : Arrays.stream(raw.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public boolean isEnabled() {
        return !clientIds.isEmpty();
    }

    /**
     * Xác minh ID token Google → hồ sơ. Token sai / hết hạn / cấp cho app khác → 401 "Invalid Google credential".
     * Email chưa được Google xác minh → 401: nếu không chặn, kẻ gian tạo tài khoản Google bằng email người khác (chưa xác
     * minh) rồi được liên kết thẳng vào tài khoản của người đó trên shop.
     */
    public GoogleProfile fetchProfile(String idToken) {
        if (!isEnabled()) throw new ApiException("Đăng nhập Google tạm thời chưa khả dụng, vui lòng dùng cách đăng nhập khác",
                org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE);
        GoogleIdToken token;
        try {
            token = verifier.verify(idToken);
        } catch (Exception e) {
            // Lỗi tải khóa công khai Google / token sai định dạng
            log.warn("Xác minh ID token Google thất bại: {}", e.getMessage());
            throw ApiException.unauthorized("Invalid Google credential");
        }
        if (token == null) throw ApiException.unauthorized("Invalid Google credential"); // chữ ký / aud / iss / hạn sai
        return toProfile(token.getPayload());
    }

    static GoogleProfile toProfile(GoogleIdToken.Payload p) {
        String email = p.getEmail();
        String sub = p.getSubject();
        if (email == null || email.isBlank() || sub == null || sub.isBlank()) {
            throw ApiException.unauthorized("Invalid Google credential");
        }
        if (!Boolean.TRUE.equals(p.getEmailVerified())) {
            throw ApiException.unauthorized("Email Google chưa được xác minh");
        }
        return new GoogleProfile(sub, email, (String) p.get("name"), (String) p.get("picture"));
    }
}
