package com.mamais01.backend.user.service;

import com.mamais01.backend.common.ratelimit.RateLimiter;
import com.mamais01.backend.dto.auth.AuthResponse;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.security.JwtTokenProvider;
import com.mamais01.backend.user.entity.UserEntity;
import com.mamais01.backend.user.repository.UserJpaRepository;
import org.bson.types.ObjectId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Đăng nhập không mật khẩu: nhập email → nhận mã 6 số → nhập mã là đăng nhập. Email chưa có tài khoản: khách nhập
 * họ tên trước (bước "Hoàn tất đăng ký", lưu kèm mã trong {@code login_codes}), nhập đúng mã thì tài khoản được tạo
 * với họ tên đó.
 *
 * <ul>
 *   <li>Mã có hiệu lực 10 phút, dùng 1 lần; gửi mã mới thì mã cũ mất hiệu lực. Lưu dạng băm BCrypt trong bảng
 *       {@code login_codes}, không lưu số thật.</li>
 *   <li>Nhập sai 5 lần thì mã bị hủy. Gửi lại sau 60 giây, tối đa 5 lần / giờ / email; giới hạn theo IP.</li>
 *   <li>Tài khoản bị khóa: không gửi mã (vẫn báo như đã gửi) và không đăng nhập được.</li>
 *   <li>Ô "Nhận tin ưu đãi" chỉ BẬT đồng ý (lưu thời điểm), không bao giờ tự tắt.</li>
 * </ul>
 * Mã gửi trực tiếp (chạy nền) sau khi lưu xong, không qua outbox (outbox lưu nội dung dạng chữ thường).
 */
@Service
public class EmailCodeLoginService {

    private static final Logger log = LoggerFactory.getLogger(EmailCodeLoginService.class);
    static final Duration CODE_TTL = Duration.ofMinutes(10);
    static final int MAX_ATTEMPTS = 5;
    public static final String SENT = "Mã đăng nhập gồm 6 số đã được gửi tới email của bạn. Mã có hiệu lực trong 10 phút.";
    private static final String INVALID = "Mã không đúng hoặc đã hết hạn. Vui lòng gửi lại mã mới.";
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    private final JdbcTemplate jdbc;
    private final UserJpaRepository users;
    private final UserAccountService accounts;
    private final PasswordEncoder encoder;
    private final JwtTokenProvider jwt;
    private final RateLimiter limiter;
    private final PasswordResetMailer mailer;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    @org.springframework.beans.factory.annotation.Autowired
    public EmailCodeLoginService(JdbcTemplate jdbc, UserJpaRepository users, UserAccountService accounts, PasswordEncoder encoder,
                                 JwtTokenProvider jwt, RateLimiter limiter, PasswordResetMailer mailer) {
        this(jdbc, users, accounts, encoder, jwt, limiter, mailer, Clock.systemUTC());
    }

    EmailCodeLoginService(JdbcTemplate jdbc, UserJpaRepository users, UserAccountService accounts, PasswordEncoder encoder,
                          JwtTokenProvider jwt, RateLimiter limiter, PasswordResetMailer mailer, Clock clock) {
        this.jdbc = jdbc;
        this.users = users;
        this.accounts = accounts;
        this.encoder = encoder;
        this.jwt = jwt;
        this.limiter = limiter;
        this.mailer = mailer;
        this.clock = clock;
    }

    /**
     * Kiểm tra email đã có tài khoản chưa (để biết có cần bước nhập họ tên). Giới hạn theo IP để không bị dùng
     * dò hàng loạt xem email nào có tài khoản.
     */
    @Transactional(readOnly = true)
    public boolean emailExists(String rawEmail, String clientIp) {
        if (!limiter.check("login-check-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), 30))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
        }
        String email = normalize(rawEmail);
        if (email.isEmpty() || !EMAIL.matcher(email).matches()) return false;
        return users.findByEmail(email).isPresent();
    }

    /** Bước 1: gửi mã đăng nhập tới email (có hoặc chưa có tài khoản). */
    @Transactional
    public void requestCode(String rawEmail, String clientIp) {
        requestCode(rawEmail, null, null, clientIp);
    }

    /** Bước 1 (mở rộng): gửi mã, kèm họ tên cho người mới đăng ký. */
    @Transactional
    public void requestCode(String rawEmail, String firstName, String lastName, String clientIp) {
        String email = normalize(rawEmail);
        if (email.length() > 254 || !EMAIL.matcher(email).matches()) throw ApiException.badRequest("Vui lòng nhập email hợp lệ");

        RateLimiter.Decision byEmail = limiter.check("login-code-email", email, List.of(
                new RateLimiter.Limit("cooldown", Duration.ofSeconds(60), 1),
                new RateLimiter.Limit("hour", Duration.ofHours(1), 5)));
        if (!byEmail.allowed()) {
            throw ApiException.tooManyRequests("cooldown".equals(byEmail.exceeded())
                    ? "Vui lòng đợi 60 giây trước khi gửi lại mã."
                    : "Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau 1 giờ.");
        }
        if (!limiter.check("login-code-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), 20))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã yêu cầu quá nhiều lần. Vui lòng thử lại sau.");
        }

        UserEntity user = users.findByEmail(email).orElse(null);
        if (user != null && !user.isActive()) return; // tài khoản bị khóa: không gửi, nhưng báo như đã gửi

        // Cắt gọn họ tên (nếu có) — chỉ lưu cho user mới
        String safeFirst = firstName != null ? firstName.trim() : null;
        String safeLast  = lastName  != null ? lastName.trim()  : null;
        if (safeFirst != null && safeFirst.length() > 50) safeFirst = safeFirst.substring(0, 50);
        if (safeLast  != null && safeLast.length()  > 50) safeLast  = safeLast.substring(0, 50);

        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        jdbc.update("""
                INSERT INTO login_codes (email, code_hash, expires_at, attempts, created_at, first_name, last_name)
                VALUES (?, ?, ?, 0, now(), ?, ?)
                ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
                                                  attempts = 0, created_at = now(),
                                                  first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name
                """, email, encoder.encode(code), Timestamp.from(Instant.now(clock).plus(CODE_TTL)), safeFirst, safeLast);

        String name = user == null ? (buildFullName(safeLast, safeFirst)) : user.getName();
        boolean newAccount = user == null;
        afterCommit(() -> mailer.sendLoginCode(email, name, code, newAccount));
    }

    /** Bước 2: kiểm tra mã → đăng nhập (tạo tài khoản nếu email chưa có). */
    @Transactional(noRollbackFor = ApiException.class) // nhập sai vẫn phải lưu số lần sai
    public AuthResponse verify(String rawEmail, String code, boolean marketingOptIn, String clientIp) {
        if (!limiter.check("login-code-verify-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), 30))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
        }
        String email = normalize(rawEmail);
        List<PendingCode> rows = jdbc.query(
                "SELECT code_hash, expires_at, attempts, first_name, last_name FROM login_codes WHERE email = ? FOR UPDATE",
                (rs, i) -> new PendingCode(rs.getString("code_hash"), rs.getTimestamp("expires_at").toInstant(), rs.getInt("attempts"),
                        rs.getString("first_name"), rs.getString("last_name")),
                email);
        if (rows.isEmpty()) throw ApiException.badRequest(INVALID);
        PendingCode pending = rows.get(0);

        if (Instant.now(clock).isAfter(pending.expiresAt())) {
            deleteCode(email);
            throw ApiException.badRequest("Mã đã hết hạn. Vui lòng gửi lại mã mới.");
        }
        String c = code == null ? "" : code.trim();
        if (!c.matches("\\d{6}") || !encoder.matches(c, pending.codeHash())) {
            int attempts = pending.attempts() + 1;
            if (attempts >= MAX_ATTEMPTS) {
                deleteCode(email);
                throw ApiException.badRequest("Bạn đã nhập sai " + MAX_ATTEMPTS + " lần, mã đã bị hủy. Vui lòng gửi lại mã mới.");
            }
            jdbc.update("UPDATE login_codes SET attempts = ? WHERE email = ?", attempts, email);
            throw ApiException.badRequest("Mã không đúng. Bạn còn " + (MAX_ATTEMPTS - attempts) + " lần thử.");
        }
        deleteCode(email); // mã chỉ dùng 1 lần (họ tên đã đọc sẵn trong `pending` ở trên)

        UserEntity user = users.findByEmail(email)
                .orElseGet(() -> createAccount(email, buildFullName(pending.lastName(), pending.firstName())));
        if (!user.isActive()) throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        if (marketingOptIn && !user.isMarketingOptIn()) {
            user.setMarketingOptIn(true);
            user.setMarketingOptInAt(Instant.now(clock));
            users.save(user);
        }
        return AuthResponse.of(jwt.generateToken(user.getId()), accounts.toView(user));
    }

    /** Dọn mã đã hết hạn quá 1 ngày (mỗi giờ). */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 600_000)
    public void purgeExpired() {
        try {
            jdbc.update("DELETE FROM login_codes WHERE expires_at < now() - interval '1 day'");
        } catch (Exception e) {
            log.warn("[login-code] Dọn mã hết hạn thất bại: {}", e.getMessage());
        }
    }

    /** `fullName`: họ tên khách nhập ở bước "Hoàn tất đăng ký"; trống thì tạm lấy từ email. */
    private UserEntity createAccount(String email, String fullName) {
        String name = fullName == null || fullName.isBlank() ? nameFromEmail(email) : fullName;

        UserEntity user = new UserEntity();
        user.setId(new ObjectId().toHexString());
        user.setName(name);
        user.setEmail(email);
        user.setPasswordHash(encoder.encode(UUID.randomUUID().toString())); // chưa có mật khẩu thật
        user.setAuthProvider(UserEntity.PROVIDER_EMAIL);
        try {
            return users.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            // 2 yêu cầu cùng lúc cho cùng 1 email: lấy tài khoản vừa được tạo
            return users.findByEmail(email).orElseThrow(() -> e);
        }
    }

    /** Ghép họ + tên theo kiểu tiếng Việt: "Họ Tên". */
    static String buildFullName(String lastName, String firstName) {
        String l = lastName  != null ? lastName.trim()  : "";
        String f = firstName != null ? firstName.trim() : "";
        String full = (l + " " + f).trim();
        return full.isEmpty() ? null : full;
    }

    /** Tên tạm từ phần trước @ (khách sửa lại trong trang tài khoản). */
    static String nameFromEmail(String email) {
        String local = email.substring(0, email.indexOf('@')).replaceAll("[._+\\-]+", " ").trim();
        if (local.isEmpty()) local = "Khách";
        String name = Character.toUpperCase(local.charAt(0)) + local.substring(1);
        return name.length() > 50 ? name.substring(0, 50) : name;
    }

    private void deleteCode(String email) {
        jdbc.update("DELETE FROM login_codes WHERE email = ?", email);
    }

    private record PendingCode(String codeHash, Instant expiresAt, int attempts, String firstName, String lastName) {}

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
