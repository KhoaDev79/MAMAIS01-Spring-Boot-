package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;

/**
 * Chống dò mật khẩu (A6): đếm số lần đăng nhập sai trong Redis theo email và theo địa chỉ IP.
 *
 * <ul>
 *   <li>Theo email: sai {@code maxPerEmail} lần (mặc định 5) trong {@code window} (15 phút) → khóa tạm email đó.</li>
 *   <li>Theo IP: ngưỡng cao hơn (mặc định 20) vì nhiều người có thể dùng chung một IP (wifi quán cà phê, công ty).</li>
 *   <li>Đăng nhập đúng → xóa bộ đếm của email đó.</li>
 *   <li>Redis lỗi → KHÔNG chặn ai (fail-open), chỉ ghi log; tạm bỏ qua Redis 30 giây để đăng nhập không bị chậm.</li>
 * </ul>
 * Khóa trong Redis dùng mã băm SHA-256 của email, không lưu email dạng chữ.
 */
@Service
public class LoginAttemptService {

    static final String LOCKED_MESSAGE = "Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút";
    private static final Logger log = LoggerFactory.getLogger(LoginAttemptService.class);
    private static final String PREFIX = "login:fail:";
    private static final long REDIS_BACKOFF_MS = 30_000;

    private final StringRedisTemplate redis;
    private final int maxPerEmail;
    private final int maxPerIp;
    private final Duration window;
    private volatile long redisSkipUntil;

    public LoginAttemptService(StringRedisTemplate redis,
                               @Value("${security.login-throttle.max-per-email:5}") int maxPerEmail,
                               @Value("${security.login-throttle.max-per-ip:20}") int maxPerIp,
                               @Value("${security.login-throttle.window:15m}") Duration window) {
        this.redis = redis;
        this.maxPerEmail = maxPerEmail;
        this.maxPerIp = maxPerIp;
        this.window = window;
    }

    /**
     * Gọi TRƯỚC khi kiểm tra mật khẩu: GIÀNH 1 lượt thử của email bằng INCR nguyên tử (đăng nhập đúng thì lượt được xóa).
     * Trước đây đọc bộ đếm rồi mới tăng khi sai → 30 request gửi song song đều đọc thấy 0 và cùng được thử mật khẩu.
     * Ném 429 khi email đã hết lượt hoặc IP đang bị khóa tạm.
     */
    public void checkAllowed(String email, String ip) {
        if (ip != null && count(ipKey(ip)) >= maxPerIp) {
            log.info("Chặn đăng nhập tạm thời do IP sai quá nhiều lần");
            throw ApiException.tooManyRequests(LOCKED_MESSAGE);
        }
        Long attempts = increment(emailKey(email));
        if (attempts != null && attempts > maxPerEmail) {
            log.info("Chặn đăng nhập tạm thời do sai quá nhiều lần");
            throw ApiException.tooManyRequests(LOCKED_MESSAGE);
        }
    }

    /** Ghi nhận 1 lần đăng nhập sai (lượt của email đã được tính ở {@link #checkAllowed}). */
    public void recordFailure(String email, String ip) {
        if (ip != null) increment(ipKey(ip));
    }

    /** Đăng nhập đúng: xóa bộ đếm của email (bộ đếm IP tự hết hạn, tránh 1 tài khoản đúng "rửa" bộ đếm cho cả IP). */
    public void recordSuccess(String email) {
        redisCall(() -> redis.delete(emailKey(email)), null);
    }

    private long count(String key) {
        String value = redisCall(() -> redis.opsForValue().get(key), null);
        try {
            return value == null ? 0 : Long.parseLong(value);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private Long increment(String key) {
        return redisCall(() -> {
            Long n = redis.opsForValue().increment(key);
            // Cửa sổ cố định tính từ lần sai đầu tiên; đặt lại hạn nếu vì lý do nào đó khóa chưa có hạn
            if (n != null && (n == 1 || Long.valueOf(-1).equals(redis.getExpire(key)))) {
                redis.expire(key, window);
            }
            return n;
        }, null);
    }

    /** Gọi Redis an toàn: lỗi thì trả giá trị mặc định (không chặn đăng nhập) và tạm ngưng gọi Redis một lúc. */
    private <T> T redisCall(java.util.function.Supplier<T> call, T fallback) {
        if (System.currentTimeMillis() < redisSkipUntil) return fallback;
        try {
            return call.get();
        } catch (RuntimeException e) {
            redisSkipUntil = System.currentTimeMillis() + REDIS_BACKOFF_MS;
            log.warn("Redis không phản hồi, tạm tắt chống dò mật khẩu trong {} giây: {}", REDIS_BACKOFF_MS / 1000, e.getMessage());
            return fallback;
        }
    }

    private static String emailKey(String email) {
        return PREFIX + "email:" + sha256(email == null ? "" : email.trim().toLowerCase());
    }

    private static String ipKey(String ip) {
        return PREFIX + "ip:" + ip;
    }

    private static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
