package com.mamais01.backend.common.cache;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.testcontainers.containers.GenericContainer;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cache cửa hàng trên Redis thật: hit / miss, bỏ cache theo phiên bản, không cache lỗi, Redis chết → vẫn trả dữ liệu. */
class CatalogCacheTest {

    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7.4.2-alpine").withExposedPorts(6379);
    static LettuceConnectionFactory up;
    static LettuceConnectionFactory down;

    @BeforeAll
    static void start() {
        REDIS.start();
        up = factory(REDIS.getHost(), REDIS.getMappedPort(6379));
        down = factory("127.0.0.1", 1); // cổng không có Redis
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

    static CatalogCache cache(LettuceConnectionFactory f) {
        StringRedisTemplate t = new StringRedisTemplate(f);
        t.afterPropertiesSet();
        return new CatalogCache(t, new ObjectMapper(), Duration.ofMinutes(10), true);
    }

    @Test
    void lanDauMiss_lanSauHit_noiDungGiongHet_thuTuThamSoKhongQuanTrong() {
        CatalogCache c = cache(up);
        AtomicInteger loads = new AtomicInteger();
        String q = "q" + System.nanoTime();
        var first = c.get("products", Map.of("search", q, "page", 1), () -> { loads.incrementAndGet(); return Map.of("price", 260000.0, "name", "Áo"); });
        var second = c.get("products", Map.of("page", 1, "search", q), () -> { loads.incrementAndGet(); return Map.of(); });
        assertThat(first.hit()).isFalse();
        assertThat(second.hit()).isTrue();
        assertThat(loads).hasValue(1);
        assertThat(second.body().toString()).contains("260000.0").contains("Áo");
        assertThat(c.get("products", Map.of("search", q, "page", 2), () -> Map.of("p", 2)).hit()).as("tham số khác → khóa khác").isFalse();
    }

    @Test
    void invalidate_boToanBoCacheCu() {
        CatalogCache c = cache(up);
        String q = "inv" + System.nanoTime();
        c.get("products", Map.of("q", q), () -> Map.of("v", 1));
        c.invalidate();
        var after = c.get("products", Map.of("q", q), () -> Map.of("v", 2));
        assertThat(after.hit()).isFalse();
        assertThat(after.body().toString()).contains("2");
    }

    @Test
    void loiCuaLoader_khongDuocCache() {
        CatalogCache c = cache(up);
        String q = "err" + System.nanoTime();
        assertThatThrownBy(() -> c.get("product-id", Map.of("id", q), () -> { throw new IllegalStateException("404"); }));
        assertThat(c.get("product-id", Map.of("id", q), () -> Map.of("ok", true)).hit()).isFalse();
    }

    @Test
    void redisChet_vanTraDuLieu_boQuaRedisTam30Giay_khongNemLoi() {
        CatalogCache c = cache(down);
        long t0 = System.currentTimeMillis();
        var r1 = c.get("products", Map.of("a", 1), () -> Map.of("from", "db"));
        assertThat(r1.hit()).isFalse();
        assertThat(r1.body().toString()).contains("db");
        assertThat(c.bypassing()).isTrue();
        long t1 = System.currentTimeMillis();
        for (int i = 0; i < 20; i++) c.get("products", Map.of("a", i), () -> Map.of("from", "db"));
        assertThat(System.currentTimeMillis() - t1).as("đã bỏ qua Redis: 20 request không phải chờ timeout").isLessThan(500);
        long t2 = System.currentTimeMillis();
        for (int i = 0; i < 10; i++) c.invalidate(); // không ném lỗi
        assertThat(System.currentTimeMillis() - t2).as("10 lần xóa cache khi Redis chết: không chờ timeout từng lần").isLessThan(300);
        assertThat(t1 - t0).as("request đầu chỉ chờ tối đa thời gian timeout").isLessThan(5000);
    }

    @Test
    void tatCache_luonDocCSDL() {
        StringRedisTemplate t = new StringRedisTemplate(up);
        t.afterPropertiesSet();
        CatalogCache off = new CatalogCache(t, new ObjectMapper(), Duration.ofMinutes(10), false);
        off.get("products", Map.of("x", 1), () -> Map.of());
        assertThat(off.get("products", Map.of("x", 1), () -> Map.of()).hit()).isFalse();
    }
}
