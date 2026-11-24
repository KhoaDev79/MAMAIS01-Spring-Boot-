package com.mamais01.backend.common.ratelimit;

import com.mamais01.backend.common.web.ClientIp;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.testcontainers.containers.GenericContainer;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/** Giới hạn tần suất trên Redis thật: đúng số lần, nhiều mức, dùng chung giữa các máy chủ, song song, Redis chết, IP an toàn. */
class RateLimiterTest {

    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7.4.2-alpine").withExposedPorts(6379);
    static LettuceConnectionFactory up;
    static LettuceConnectionFactory down;

    @BeforeAll
    static void start() {
        REDIS.start();
        up = factory(REDIS.getHost(), REDIS.getMappedPort(6379));
        down = factory("127.0.0.1", 1);
    }

    @AfterAll
    static void stop() {
        up.destroy();
        down.destroy();
        REDIS.stop();
    }

    static LettuceConnectionFactory factory(String host, int port) {
        LettuceConnectionFactory f = new LettuceConnectionFactory(new RedisStandaloneConfiguration(host, port),
                LettuceClientConfiguration.builder().commandTimeout(Duration.ofMillis(500)).build());
        f.afterPropertiesSet();
        return f;
    }

    static StringRedisTemplate template(LettuceConnectionFactory f) {
        StringRedisTemplate t = new StringRedisTemplate(f);
        t.afterPropertiesSet();
        return t;
    }

    static final List<RateLimiter.Limit> CHAT = List.of(
            new RateLimiter.Limit("minute", Duration.ofMinutes(1), 3),
            new RateLimiter.Limit("day", Duration.ofDays(1), 5));

    private static String ip() {
        return "ip-" + UUID.randomUUID();
    }

    @Test
    void dungSoLan_moiMuc_lanBiTuChoiKhongTruLuot() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-11-14T03:00:10Z"));
        RateLimiter rl = new RateLimiter(template(up), new MutableClock(now));
        String ip = ip();
        for (int i = 0; i < 3; i++) assertThat(rl.check("chat", ip, CHAT).allowed()).isTrue();
        RateLimiter.Decision blocked = rl.check("chat", ip, CHAT);
        assertThat(blocked.allowed()).isFalse();
        assertThat(blocked.exceeded()).isEqualTo("minute");
        rl.check("chat", ip, CHAT); // bị chặn tiếp — không được trừ lượt trong ngày

        now.set(now.get().plusSeconds(60)); // phút mới
        assertThat(rl.check("chat", ip, CHAT).allowed()).isTrue();
        assertThat(rl.check("chat", ip, CHAT).allowed()).as("lượt thứ 5 trong ngày (2 lần bị chặn không tính)").isTrue();
        assertThat(rl.check("chat", ip, CHAT).exceeded()).isEqualTo("day");
        assertThat(rl.check("chat", ip(), CHAT).allowed()).as("khách khác không bị ảnh hưởng").isTrue();
    }

    @Test
    void choi60Giay_tinhTuLanGuiDau_khongPhaiTheoPhutDongHo() {
        // Lỗi cũ: cửa sổ chia theo phút đồng hồ → 03:00:59.9 rồi 03:01:00.1 là 2 phút khác nhau → gửi lại được sau 0,2 giây
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-11-14T03:00:59.900Z"));
        RateLimiter rl = new RateLimiter(template(up), new MutableClock(now));
        List<RateLimiter.Limit> cooldown = List.of(new RateLimiter.Limit("cooldown", Duration.ofSeconds(60), 1));
        String email = ip();
        assertThat(rl.check("pwd", email, cooldown).allowed()).isTrue();
        now.set(Instant.parse("2026-11-14T03:01:00.100Z"));
        assertThat(rl.check("pwd", email, cooldown).exceeded()).as("qua phút mới nhưng mới 0,2 giây").isEqualTo("cooldown");
        now.set(Instant.parse("2026-11-14T03:01:59.800Z"));
        assertThat(rl.check("pwd", email, cooldown).allowed()).as("59,9 giây: vẫn phải chờ").isFalse();
        now.set(Instant.parse("2026-11-14T03:01:59.900Z"));
        assertThat(rl.check("pwd", email, cooldown).allowed()).as("đủ 60 giây").isTrue();
    }

    @Test
    void ngayMoiTinhTheoGioVietNam() {
        // 16:59 UTC = 23:59 giờ VN ngày 14; 17:00 UTC = 00:00 giờ VN ngày 15 → lượt trong ngày được làm mới
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-11-14T16:55:00Z"));
        RateLimiter rl = new RateLimiter(template(up), new MutableClock(now));
        List<RateLimiter.Limit> day = List.of(new RateLimiter.Limit("day", Duration.ofDays(1), 2));
        String ip = ip();
        rl.check("chat", ip, day);
        rl.check("chat", ip, day);
        now.set(Instant.parse("2026-11-14T16:59:30Z"));
        assertThat(rl.check("chat", ip, day).allowed()).as("23:59 giờ VN: vẫn ngày cũ").isFalse();
        now.set(Instant.parse("2026-11-14T17:00:01Z"));
        assertThat(rl.check("chat", ip, day).allowed()).as("00:00 giờ VN: ngày mới").isTrue();
    }

    @Test
    void haiMayChuDungChung1BoDem_khoiDongLaiKhongMatLuot() {
        String ip = ip();
        RateLimiter server1 = new RateLimiter(template(up));
        RateLimiter server2 = new RateLimiter(template(up));
        server1.check("chat", ip, CHAT);
        server2.check("chat", ip, CHAT);
        RateLimiter restarted = new RateLimiter(template(up));
        assertThat(restarted.check("chat", ip, CHAT).allowed()).isTrue();
        assertThat(server1.check("chat", ip, CHAT).allowed()).as("3/phút đã dùng hết qua 3 'máy chủ'").isFalse();
    }

    @Test
    void hamMuoiRequestSongSong_khongVuotGioiHan() throws Exception {
        RateLimiter rl = new RateLimiter(template(up));
        String ip = ip();
        List<RateLimiter.Limit> limit = List.of(new RateLimiter.Limit("minute", Duration.ofMinutes(1), 7));
        ExecutorService pool = Executors.newFixedThreadPool(20);
        try {
            List<Callable<Boolean>> tasks = java.util.Collections.nCopies(20, () -> rl.check("events", ip, limit).allowed());
            long allowed = pool.invokeAll(tasks).stream().filter(f -> {
                try { return f.get(); } catch (Exception e) { throw new RuntimeException(e); }
            }).count();
            assertThat(allowed).isEqualTo(7);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void redisChet_vanChongSpamBangBoNho_khongChanNham() {
        RateLimiter rl = new RateLimiter(template(down));
        String ip = ip();
        for (int i = 0; i < 3; i++) assertThat(rl.check("chat", ip, CHAT).allowed()).isTrue();
        assertThat(rl.check("chat", ip, CHAT).allowed()).as("vẫn chặn khi vượt (đếm trong bộ nhớ)").isFalse();
        assertThat(rl.usingMemory()).isTrue();
        assertThat(rl.check("chat", ip(), CHAT).allowed()).as("khách khác vẫn dùng được").isTrue();
    }

    @Test
    void ipKhach_khongTinHeaderTuDat_chiTinProxyKhaiBao() {
        MockHttpServletRequest spoof = new MockHttpServletRequest();
        spoof.setRemoteAddr("203.0.113.5");
        spoof.addHeader("X-Forwarded-For", "1.2.3.4");
        assertThat(new ClientIp(Set.of()).of(spoof)).as("không có proxy tin cậy → bỏ qua header tự đặt").isEqualTo("203.0.113.5");

        MockHttpServletRequest viaProxy = new MockHttpServletRequest();
        viaProxy.setRemoteAddr("10.0.0.2");
        viaProxy.addHeader("X-Forwarded-For", "9.9.9.9, 198.51.100.7");
        assertThat(new ClientIp(Set.of("10.0.0.2")).of(viaProxy))
                .as("qua proxy tin cậy → lấy IP sát proxy nhất, không lấy phần khách tự thêm ở đầu").isEqualTo("198.51.100.7");
    }

    /** Đồng hồ điều khiển được cho test. */
    static final class MutableClock extends Clock {
        private final AtomicReference<Instant> now;

        MutableClock(AtomicReference<Instant> now) {
            this.now = now;
        }

        @Override
        public java.time.ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now.get();
        }
    }
}
