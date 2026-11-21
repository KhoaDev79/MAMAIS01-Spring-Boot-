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
    /** Giới hạn theo IP (cấu hình được; test nâng ngưỡng vì mọi kịch bản dùng chung 127.0.0.1). */
    private int sendPerIpHour = 20;
    private int verifyPerIpHour = 30;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void limits(@org.springframework.beans.factory.annotation.Value("${security.login-code.send-per-ip-hour:20}") int sendPerIpHour,
                @org.springframework.beans.factory.annotation.Value("${security.login-code.verify-per-ip-hour:30}") int verifyPerIpHour) {
        this.sendPerIpHour = sendPerIpHour;
        this.verifyPerIpHour = verifyPerIpHour;
    }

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
     * KHÔNG còn cho biết email đã có tài khoản hay chưa (trước đây ai cũng dò được email nào là khách của shop).
     * Giữ đường dẫn cho giao diện cũ: luôn trả "chưa có" → giao diện cũ hỏi họ tên rồi gửi mã như bình thường
     * (email đã có tài khoản thì họ tên bị bỏ qua). Giao diện mới hỏi họ tên SAU khi nhập đúng mã.
     */
    public boolean emailExists(String rawEmail, String clientIp) {
        return false;
    }

    /** Bước 1: gửi mã đăng nhập tới email (có hoặc chưa có tài khoản). */
    @Transactional
    public void requestCode(String rawEmail, String clientIp) {
        requestCode(rawEmail, null, null, clientIp);
    }

    /** Bước 1 (mở rộng): gửi mã, kèm họ tên cho người mới đăng ký. */
    @Transactional
    public void requestCode(String rawEmail, String firstName, String lastName, String clientIp) {
        requestCode(rawEmail, firstName, lastName, null, clientIp);
    }

    /**
     * Đăng ký bằng mật khẩu (/api/auth/register): KHÔNG tạo tài khoản ngay. Lưu họ tên + mật khẩu đã băm kèm mã gửi về
     * email; nhập đúng mã (/email-code/verify) thì tài khoản được tạo với mật khẩu đó. Email đã có tài khoản → chỉ gửi mã
     * đăng nhập thường (mật khẩu tạm bị bỏ). Người gọi luôn nhận cùng 1 câu trả lời → không dò được email nào đã đăng ký.
     */
    @Transactional
    public void requestRegistration(String rawEmail, String fullName, String rawPassword, String clientIp) {
        if (rawPassword == null || rawPassword.length() < 8 || rawPassword.length() > 72) {
            throw ApiException.badRequest("Mật khẩu cần từ 8 đến 72 ký tự");
        }
        String email = normalize(rawEmail);
        boolean exists = EMAIL.matcher(email).matches() && users.findByEmail(email).isPresent();
        requestCode(rawEmail, fullName, null, exists ? null : encoder.encode(rawPassword), clientIp);
    }

    private void requestCode(String rawEmail, String firstName, String lastName, String passwordHash, String clientIp) {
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
        if (!limiter.check("login-code-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), sendPerIpHour))).allowed()) {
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
                INSERT INTO login_codes (email, code_hash, expires_at, attempts, created_at, first_name, last_name, password_hash)
                VALUES (?, ?, ?, 0, now(), ?, ?, ?)
                ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
                                                  attempts = 0, created_at = now(),
                                                  first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name,
                                                  password_hash = EXCLUDED.password_hash
                """, email, encoder.encode(code), Timestamp.from(Instant.now(clock).plus(CODE_TTL)), safeFirst, safeLast,
                user == null ? passwordHash : null);

        String name = user == null ? (buildFullName(safeLast, safeFirst)) : user.getName();
        boolean newAccount = user == null;
        afterCommit(() -> mailer.sendLoginCode(email, name, code, newAccount));
    }

    /** Bước 2: kiểm tra mã → đăng nhập (tạo tài khoản nếu email chưa có). */
    @Transactional(noRollbackFor = ApiException.class) // nhập sai vẫn phải lưu số lần sai
    public AuthResponse verify(String rawEmail, String code, boolean marketingOptIn, String clientIp) {
        if (!limiter.check("login-code-verify-ip", ipKey(clientIp), List.of(new RateLimiter.Limit("hour", Duration.ofHours(1), verifyPerIpHour))).allowed()) {
            throw ApiException.tooManyRequests("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
        }
        String email = normalize(rawEmail);
        List<PendingCode> rows = jdbc.query(
                "SELECT code_hash, expires_at, attempts, first_name, last_name, password_hash FROM login_codes WHERE email = ? FOR UPDATE",
                (rs, i) -> new PendingCode(rs.getString("code_hash"), rs.getTimestamp("expires_at").toInstant(), rs.getInt("attempts"),
                        rs.getString("first_name"), rs.getString("last_name"), rs.getString("password_hash")),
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

        UserEntity existing = users.findByEmail(email).orElse(null);
        if (existing != null && !existing.isEmailVerified()) {
            existing.markEmailVerified(encoder.encode(UUID.randomUUID().toString())); // vừa chứng minh chủ email
            users.save(existing);
        }
        boolean newAccount = existing == null;
        UserEntity user = existing != null ? existing
                : createAccount(email, buildFullName(pending.lastName(), pending.firstName()), pending.passwordHash());
        if (!user.isActive()) throw ApiException.forbidden("Account has been deactivated. Please contact support.");
        if (marketingOptIn && !user.isMarketingOptIn()) {
            user.setMarketingOptIn(true);
            user.setMarketingOptInAt(Instant.now(clock));
            users.save(user);
        }
        AuthResponse res = AuthResponse.of(jwt.generateToken(user.getId(), user.getPasswordChangedAt()), accounts.toView(user));
        res.setNewAccount(newAccount); // giao diện hỏi họ tên SAU khi chủ email đã nhập đúng mã
        return res;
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
    private UserEntity createAccount(String email, String fullName, String passwordHash) {
        String name = fullName == null || fullName.isBlank() ? nameFromEmail(email) : fullName;

        UserEntity user = new UserEntity();
        user.setId(new ObjectId().toHexString());
        user.setName(name);
        user.setEmail(email);
        user.setEmailVerified(true); // tạo khi nhập đúng mã gửi tới email
        if (passwordHash != null) {
            // Đăng ký bằng mật khẩu, nay đã xác minh chủ email bằng mã → tài khoản mật khẩu
            user.setPasswordHash(passwordHash);
            user.setAuthProvider(UserEntity.PROVIDER_LOCAL);
        } else {
            user.setPasswordHash(encoder.encode(UUID.randomUUID().toString())); // chưa có mật khẩu thật
            user.setAuthProvider(UserEntity.PROVIDER_EMAIL);
        }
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

    private record PendingCode(String codeHash, Instant expiresAt, int attempts, String firstName, String lastName, String passwordHash) {}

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
