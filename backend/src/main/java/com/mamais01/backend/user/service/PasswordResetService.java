package com.mamais01.backend.user.service;

import com.mamais01.backend.common.outbox.OutboxService;
import com.mamais01.backend.common.ratelimit.RateLimiter;
import com.mamais01.backend.dto.auth.AuthResponse;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.security.JwtTokenProvider;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.repository.UserJpaRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Quên mật khẩu bằng mã 6 số gửi qua email (docs/viec-con-lai.md mục 5.4).
 *
 * <ul>
 *   <li>Mã có hiệu lực 10 phút, dùng 1 lần; gửi mã mới thì mã cũ mất hiệu lực. Lưu dạng băm BCrypt, không lưu số thật.</li>
 *   <li>Nhập sai tối đa 5 lần thì mã bị hủy. Gửi lại sau 60 giây, tối đa 5 lần / giờ / email; giới hạn theo IP.</li>
 *   <li>Luôn báo cùng 1 câu dù email có tồn tại hay không. Tài khoản bị khóa không nhận mã.</li>
 *   <li>Đổi xong: đăng nhập luôn, đăng xuất mọi thiết bị khác ({@code password_changed_at}), gửi email báo đổi mật khẩu.</li>
 * </ul>
 */
@Service
public class PasswordResetService {

    public static final String CHANGED_EVENT = "PasswordChangedEmail";
    static final Duration CODE_TTL = Duration.ofMinutes(10);
    static final int MAX_ATTEMPTS = 5;
    static final int MIN_PASSWORD = 8;
    private static final int BCRYPT_MAX_BYTES = 72;
    public static final String GENERIC_SENT = "Nếu email đã đăng ký, mã xác nhận gồm 6 số đã được gửi. Mã có hiệu lực trong 10 phút.";
    private static final String INVALID = "Mã xác nhận không đúng hoặc đã hết hạn. Vui lòng gửi lại mã mới.";

    private final UserJpaRepository users;
    private final UserAccountService accounts;
    private final PasswordEncoder encoder;
    private final JwtTokenProvider jwt;
    private final RateLimiter limiter;
    private final PasswordResetMailer mailer;
    private final OutboxService outbox;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    @org.springframework.beans.factory.annotation.Autowired
    public PasswordResetService(UserJpaRepository users, UserAccountService accounts, PasswordEncoder encoder,
                                JwtTokenProvider jwt, RateLimiter limiter, PasswordResetMailer mailer, OutboxService outbox) {
        this(users, accounts, encoder, jwt, limiter, mailer, outbox, Clock.systemUTC());
    }

    PasswordResetService(UserJpaRepository users, UserAccountService accounts, PasswordEncoder encoder, JwtTokenProvider jwt,
                         RateLimiter limiter, PasswordResetMailer mailer, OutboxService outbox, Clock clock) {
        this.users = users;
        this.accounts = accounts;
        this.encoder = encoder;
        this.jwt = jwt;
        this.limiter = limiter;
        this.mailer = mailer;
        this.outbox = outbox;
        this.clock = clock;
    }

    /** Bước 1: gửi mã. Luôn kết thúc bình thường (trừ khi vượt giới hạn) để không lộ email nào đã đăng ký. */
    @Transactional
    public void requestCode(String rawEmail, String clientIp) {
        String email = normalize(rawEmail);
        if (email.isEmpty() || email.length() > 254 || !email.contains("@")) throw ApiException.badRequest("Vui lòng nhập email hợp lệ");

        // Giới hạn tính cho MỌI email (kể cả chưa đăng ký) → phản hồi giống nhau, không dò được
        RateLimiter.Decision byEmail = limiter.check("pwd-reset-email", email, List.of(
                new RateLimiter.Limit("cooldown", Duration.ofSeconds(60), 1),
                new RateLimiter.Limit("hour", Duration.ofHours(1), 5)));
        if (!byEmail.allowed()) {
            throw ApiException.tooManyRequests("cooldown".equals(byEmail.exceeded())
                    ? "Vui lòng đợi 60 giây trước khi gửi lại mã."
                    : "Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau 1 giờ.");
        }
        if (!limiter.check("pwd-reset-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), 20))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.");
        }

        UserEntity user = users.findByEmail(email).orElse(null);
        if (user == null || !user.isActive()) return; // không gửi, nhưng báo như đã gửi

        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        user.setResetPasswordToken(encoder.encode(code));
        user.setResetPasswordExpire(Instant.now(clock).plus(CODE_TTL));
        user.setResetPasswordAttempts(0);
        users.save(user);

        String to = user.getEmail();
        String name = user.getName();
        boolean google = UserEntity.PROVIDER_GOOGLE.equals(user.getAuthProvider());
        afterCommit(() -> mailer.sendCode(to, name, code, google));
    }

    /** Bước 2: kiểm tra mã + đặt mật khẩu mới → đăng nhập luôn. */
    @Transactional(noRollbackFor = ApiException.class) // nhập sai vẫn phải lưu số lần sai
    public AuthResponse resetPassword(String rawEmail, String code, String newPassword, String clientIp) {
        if (!limiter.check("pwd-reset-verify-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), 30))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
        }
        String email = normalize(rawEmail);
        UserEntity user = users.findByEmail(email).orElse(null);
        if (user == null || !user.isActive() || user.getResetPasswordToken() == null || user.getResetPasswordExpire() == null) {
            throw ApiException.badRequest(INVALID);
        }
        if (Instant.now(clock).isAfter(user.getResetPasswordExpire())) {
            clearCode(user);
            throw ApiException.badRequest("Mã xác nhận đã hết hạn. Vui lòng gửi lại mã mới.");
        }
        String c = code == null ? "" : code.trim();
        if (!c.matches("\\d{6}") || !encoder.matches(c, user.getResetPasswordToken())) {
            int attempts = user.getResetPasswordAttempts() + 1;
            if (attempts >= MAX_ATTEMPTS) {
                clearCode(user);
                throw ApiException.badRequest("Bạn đã nhập sai " + MAX_ATTEMPTS + " lần, mã đã bị hủy. Vui lòng gửi lại mã mới.");
            }
            user.setResetPasswordAttempts(attempts);
            users.save(user);
            throw ApiException.badRequest("Mã xác nhận không đúng. Bạn còn " + (MAX_ATTEMPTS - attempts) + " lần thử.");
        }

        // Mã đúng → kiểm tra mật khẩu mới (mã vẫn còn hiệu lực nếu mật khẩu chưa hợp lệ, khách sửa lại được)
        if (newPassword == null || newPassword.length() < MIN_PASSWORD) {
            throw ApiException.badRequest("Mật khẩu mới cần ít nhất " + MIN_PASSWORD + " ký tự");
        }
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw ApiException.badRequest("Mật khẩu quá dài (tối đa 72 ký tự không dấu)");
        }
        if (user.getPasswordHash() != null && encoder.matches(newPassword, user.getPasswordHash())) {
            throw ApiException.badRequest("Mật khẩu mới phải khác mật khẩu cũ");
        }

        user.setPasswordHash(encoder.encode(newPassword));
        // Tài khoản tạo bằng mã email vừa đặt mật khẩu lần đầu → thành tài khoản email + mật khẩu
        if (UserEntity.PROVIDER_EMAIL.equals(user.getAuthProvider())) user.setAuthProvider(UserEntity.PROVIDER_LOCAL);
        user.setPasswordChangedAt(Instant.now(clock).truncatedTo(java.time.temporal.ChronoUnit.MILLIS)); // mọi phiên đăng nhập cũ hết tác dụng
        clearCode(user);
        outbox.enqueue("user", user.getId(), CHANGED_EVENT, Map.of());
        return AuthResponse.of(jwt.generateToken(user.getId(), user.getPasswordChangedAt()), accounts.toView(user));
    }

    private void clearCode(UserEntity user) {
        user.setResetPasswordToken(null);
        user.setResetPasswordExpire(null);
        user.setResetPasswordAttempts(0);
        users.save(user);
    }

    private static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private static String ipKey(String ip) {
        return ip == null || ip.isBlank() ? "unknown" : ip;
    }

    private static void afterCommit(Runnable task) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }
}
