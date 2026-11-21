package com.mamais01.backend.user.service;

import com.mamais01.backend.exception.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A6: chống dò mật khẩu trên Redis thật (Testcontainers). */
@Testcontainers
class LoginAttemptServiceTest {

    @Container
    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7.4.2-alpine").withExposedPorts(6379);

    private StringRedisTemplate redis;

    private static StringRedisTemplate template(String host, int port) {
        LettuceConnectionFactory f = new LettuceConnectionFactory(new RedisStandaloneConfiguration(host, port),
                LettuceClientConfiguration.builder().commandTimeout(Duration.ofMillis(500)).build());
        f.afterPropertiesSet();
        StringRedisTemplate t = new StringRedisTemplate(f);
        t.afterPropertiesSet();
        return t;
    }

    @BeforeEach
    void setUp() {
        redis = template(REDIS.getHost(), REDIS.getMappedPort(6379));
        redis.getConnectionFactory().getConnection().serverCommands().flushAll();
    }

    private LoginAttemptService service(int perEmail, int perIp, Duration window) {
        return new LoginAttemptService(redis, perEmail, perIp, window);
    }

    private static void assertLocked(Runnable r) {
        assertThatThrownBy(r::run).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).getStatus().value()).isEqualTo(429))
                .hasMessage("Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút");
    }

    @Test
    void sai5Lan_lanThu6BiChan_emailKhacKhongAnhHuong() {
        LoginAttemptService s = service(5, 20, Duration.ofMinutes(15));
        for (int i = 0; i < 5; i++) {
            s.checkAllowed("a@mail.com", "1.1.1.1");
            s.recordFailure("a@mail.com", "1.1.1.1");
        }
        assertLocked(() -> s.checkAllowed("A@Mail.com ", "9.9.9.9")); // khác hoa thường / IP vẫn bị chặn theo email
        assertThatCode(() -> s.checkAllowed("b@mail.com", "1.1.1.1")).doesNotThrowAnyException();

        Long ttl = redis.getExpire(redis.keys("login:fail:email:*").iterator().next());
        assertThat(ttl).as("bộ đếm tự hết hạn sau 15 phút").isBetween(14 * 60L, 15 * 60L);
        assertThat(redis.keys("*")).as("không lưu email dạng chữ trong Redis").noneMatch(k -> k.contains("mail.com"));
    }

    @Test
    void dangNhapDung_xoaBoDemEmail() {
        LoginAttemptService s = service(5, 20, Duration.ofMinutes(15));
        for (int i = 0; i < 4; i++) { s.checkAllowed("a@mail.com", "1.1.1.1"); s.recordFailure("a@mail.com", "1.1.1.1"); }
        s.recordSuccess("a@mail.com");
        for (int i = 0; i < 4; i++) { s.checkAllowed("a@mail.com", "1.1.1.1"); s.recordFailure("a@mail.com", "1.1.1.1"); }
        assertThatCode(() -> s.checkAllowed("a@mail.com", "1.1.1.1")).doesNotThrowAnyException();
    }

    @Test
    void doNhieuEmailTuMotIp_biChanTheoIp() {
        LoginAttemptService s = service(5, 20, Duration.ofMinutes(15));
        for (int i = 0; i < 20; i++) s.recordFailure("nguoi" + i + "@mail.com", "6.6.6.6");
        assertLocked(() -> s.checkAllowed("moi@mail.com", "6.6.6.6"));
        assertThatCode(() -> s.checkAllowed("moi@mail.com", "7.7.7.7")).doesNotThrowAnyException();
    }

    @Test
    void hetThoiGianKhoa_duocThuLai() throws InterruptedException {
        LoginAttemptService s = service(2, 20, Duration.ofSeconds(1));
        s.checkAllowed("a@mail.com", null);
        s.checkAllowed("a@mail.com", null);
        assertLocked(() -> s.checkAllowed("a@mail.com", null));
        Thread.sleep(1500);
        assertThatCode(() -> s.checkAllowed("a@mail.com", null)).doesNotThrowAnyException();
    }

    @Test
    void thuSongSong_khongVuotQuaSoLuot() throws Exception {
        LoginAttemptService s = service(5, 1000, Duration.ofMinutes(15));
        var pool = java.util.concurrent.Executors.newFixedThreadPool(16);
        var allowed = new java.util.concurrent.atomic.AtomicInteger();
        var tasks = new java.util.ArrayList<java.util.concurrent.Callable<Void>>();
        for (int i = 0; i < 40; i++) tasks.add(() -> {
            try { s.checkAllowed("song@mail.com", "1.1.1.1"); allowed.incrementAndGet(); } catch (ApiException ignored) { }
            return null;
        });
        pool.invokeAll(tasks);
        pool.shutdown();
        assertThat(allowed.get()).as("40 lần thử song song chỉ được 5 lần kiểm tra mật khẩu").isEqualTo(5);
    }

    @Test
    void redisLoi_khongChanAi_failOpen() {
        LoginAttemptService s = new LoginAttemptService(template("localhost", 1), 5, 20, Duration.ofMinutes(15));
        for (int i = 0; i < 10; i++) s.recordFailure("a@mail.com", "1.1.1.1");
        assertThatCode(() -> s.checkAllowed("a@mail.com", "1.1.1.1")).doesNotThrowAnyException();
        assertThatCode(() -> s.recordSuccess("a@mail.com")).doesNotThrowAnyException();
    }
}
