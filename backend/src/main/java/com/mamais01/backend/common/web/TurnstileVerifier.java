package com.mamais01.backend.common.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/**
 * Xác minh "bạn là người thật" bằng Cloudflare Turnstile.
 * <p>
 * Trình duyệt giải widget Turnstile → nhận 1 token (dùng 1 lần, hạn ~5 phút) → gửi kèm request. Ở đây gửi token + Secret Key
 * ({@code TURNSTILE_SECRET_KEY}, chỉ ở server) lên Cloudflare siteverify và kiểm tra:
 * <ul>
 *   <li>{@code success = true} (token thật, chưa dùng, còn hạn),</li>
 *   <li>{@code action} đúng chỗ đang dùng (token lấy ở trang đăng nhập không đem sang đặt hàng được).</li>
 * </ul>
 * Chưa cấu hình secret → tắt (cho qua, ghi cảnh báo), giống đăng nhập Google: máy dev / test không cần Cloudflare.
 * Cloudflare không trả lời được (mạng lỗi, quá 5 giây) → cho qua và ghi log: không để sự cố của Cloudflare chặn khách
 * đặt hàng; giới hạn tần suất (PublicApiLimits, chống spam mã) vẫn chặn bot.
 */
@Component
public class TurnstileVerifier {

    /** Trả lời của Cloudflare siteverify (chỉ các trường cần dùng). */
    record Result(boolean success, String action, String[] errorCodes) {
    }

    /** Gọi Cloudflare (tách ra để test thay bằng bản giả). */
    interface SiteVerify {
        Result call(String secret, String token, String remoteIp) throws Exception;
    }

    public static final String ACTION_LOGIN = "login";
    public static final String ACTION_CHECKOUT = "checkout";

    static final String MISSING = "Vui lòng xác minh bạn không phải robot rồi thử lại";
    static final String FAILED = "Xác minh không thành công, vui lòng thử lại";

    private static final String URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
    private static final Logger log = LoggerFactory.getLogger(TurnstileVerifier.class);

    private final String secret;
    private final SiteVerify siteVerify;

    @Autowired
    public TurnstileVerifier(@Value("${security.turnstile.secret-key:}") String secret) {
        this(secret, cloudflare());
    }

    TurnstileVerifier(String secret, SiteVerify siteVerify) {
        this.secret = secret == null ? "" : secret.trim();
        this.siteVerify = siteVerify;
        if (this.secret.isEmpty()) log.warn("Chưa cấu hình TURNSTILE_SECRET_KEY → bỏ qua xác minh Turnstile");
    }

    public boolean isEnabled() {
        return !secret.isEmpty();
    }

    /**
     * Token không có / sai / hết hạn / đã dùng / sai action → 400 (frontend lấy token mới rồi thử lại).
     *
     * @param action   {@link #ACTION_LOGIN} hoặc {@link #ACTION_CHECKOUT} — phải trùng {@code action} của widget
     * @param remoteIp IP khách (Cloudflare dùng thêm để đánh giá), có thể null
     */
    public void verify(String token, String action, String remoteIp) {
        if (!isEnabled()) return;
        if (token == null || token.isBlank() || token.length() > 2048) throw ApiException.badRequest(MISSING);
        Result r;
        try {
            r = siteVerify.call(secret, token.trim(), remoteIp);
        } catch (Exception e) {
            log.warn("Không gọi được Cloudflare Turnstile, tạm cho qua: {}", e.getMessage());
            return;
        }
        if (r == null || !r.success()) {
            log.info("Turnstile từ chối ({}): {}", action, r == null ? "không có kết quả" : String.join(",", r.errorCodes()));
            throw ApiException.badRequest(FAILED);
        }
        if (action != null && !action.equals(r.action())) {
            log.info("Turnstile sai action: cần {}, nhận {}", action, r.action());
            throw ApiException.badRequest(FAILED);
        }
    }

    private static SiteVerify cloudflare() {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(5));
        RestClient client = RestClient.builder().requestFactory(factory).build();
        return (secret, token, remoteIp) -> {
            LinkedMultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("secret", secret);
            form.add("response", token);
            if (remoteIp != null && !remoteIp.isBlank()) form.add("remoteip", remoteIp);
            JsonNode body = client.post().uri(URL).contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form).retrieve().body(JsonNode.class);
            if (body == null) throw new IllegalStateException("Cloudflare trả về rỗng");
            String[] codes = new String[body.path("error-codes").size()];
            for (int i = 0; i < codes.length; i++) codes[i] = body.path("error-codes").get(i).asText();
            return new Result(body.path("success").asBoolean(false),
                    body.hasNonNull("action") ? body.get("action").asText() : null, codes);
        };
    }
}
