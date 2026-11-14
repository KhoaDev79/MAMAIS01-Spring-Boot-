package com.mamais01.backend.common.cache;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Supplier;

/**
 * Cache Redis cho dữ liệu CÔNG KHAI của cửa hàng: danh sách / chi tiết sản phẩm, sản phẩm nổi bật / liên quan, bộ sưu tập
 * (task 6.1). Lưu NGUYÊN nội dung JSON phản hồi → API trả về y hệt khi không có cache.
 *
 * <ul>
 *   <li><b>Xóa cache bằng số phiên bản:</b> khóa có dạng {@code cache:catalog:<phiên bản>:<tên>:<băm tham số>}. Có thay đổi
 *       (admin sửa sản phẩm / bộ sưu tập, tồn kho đổi khi đặt / hủy đơn...) → tăng phiên bản 1 lần (INCR) → toàn bộ cache cũ
 *       hết hiệu lực ngay, không phải dò xóa từng khóa; khóa cũ tự hết hạn theo TTL.</li>
 *   <li><b>Xóa sau khi commit:</b> thay đổi trong giao dịch → chỉ tăng phiên bản khi giao dịch thành công (tránh xóa cache
 *       rồi request khác nạp lại dữ liệu CŨ trước khi commit).</li>
 *   <li><b>Fail-open (6.3):</b> Redis lỗi → đọc thẳng CSDL, tạm bỏ qua Redis 30 giây (không bắt khách chờ timeout ở mọi
 *       request). Redis hoạt động lại → tăng phiên bản 1 lần vì có thể đã bỏ lỡ thay đổi trong lúc mất kết nối.</li>
 *   <li>Hết hạn sau {@code catalog.cache.ttl} (mặc định 10 phút) để phòng sót.</li>
 * </ul>
 */
@Component
public class CatalogCache {

    public record Result(Object body, boolean hit) {
    }

    static final String VERSION_KEY = "cache:catalog:version";
    private static final Logger log = LoggerFactory.getLogger(CatalogCache.class);
    private static final long BACKOFF_MS = 30_000;

    private final StringRedisTemplate redis;
    private final ObjectMapper json;
    private final Duration ttl;
    private final boolean enabled;

    private volatile long skipUntil = 0;
    private volatile boolean missedChanges = false;

    public CatalogCache(StringRedisTemplate redis, ObjectMapper json,
                        @Value("${catalog.cache.ttl:10m}") Duration ttl,
                        @Value("${catalog.cache.enabled:true}") boolean enabled) {
        this.redis = redis;
        this.json = json;
        this.ttl = ttl;
        this.enabled = enabled;
    }

    /** Lấy từ cache; chưa có → gọi {@code loader}, lưu kết quả. Lỗi của loader (404, 400...) không được cache. */
    public Result get(String name, Map<String, ?> params, Supplier<Object> loader) {
        if (!usable()) return new Result(loader.get(), false);
        String key;
        try {
            key = "cache:catalog:" + version() + ":" + name + ":" + hash(params);
            String cached = redis.opsForValue().get(key);
            if (cached != null) return new Result(json.readTree(cached), true);
        } catch (Exception e) {
            fail("đọc", e);
            return new Result(loader.get(), false);
        }
        Object body = loader.get();
        try {
            redis.opsForValue().set(key, json.writeValueAsString(body), ttl);
        } catch (Exception e) {
            fail("ghi", e);
        }
        return new Result(body, false);
    }

    /** Dữ liệu cửa hàng đã đổi → bỏ toàn bộ cache (sau khi giao dịch hiện tại commit, nếu có). */
    public void invalidate() {
        if (!enabled) return;
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    bump();
                }
            });
        } else {
            bump();
        }
    }

    private void bump() {
        if (System.currentTimeMillis() < skipUntil) {
            missedChanges = true; // Redis đang lỗi: không chờ timeout ở mỗi thay đổi, bù 1 lần khi Redis sống lại
            return;
        }
        try {
            redis.opsForValue().increment(VERSION_KEY);
        } catch (Exception e) {
            missedChanges = true; // Redis sống lại sẽ tăng phiên bản bù
            fail("xóa", e);
        }
    }

    private boolean usable() {
        if (!enabled) return false;
        if (System.currentTimeMillis() < skipUntil) return false;
        if (missedChanges) {
            try {
                redis.opsForValue().increment(VERSION_KEY);
                missedChanges = false;
                log.info("Cache cửa hàng: Redis hoạt động lại, bỏ cache cũ (có thể đã bỏ lỡ thay đổi)");
            } catch (Exception e) {
                fail("khôi phục", e);
                return false;
            }
        }
        return true;
    }

    private String version() {
        String v = redis.opsForValue().get(VERSION_KEY);
        return v == null ? "0" : v;
    }

    private void fail(String action, Exception e) {
        boolean first = System.currentTimeMillis() >= skipUntil;
        skipUntil = System.currentTimeMillis() + BACKOFF_MS;
        missedChanges = true;
        if (first) log.warn("Cache cửa hàng: lỗi {} Redis ({}), đọc thẳng CSDL trong 30 giây", action, e.getClass().getSimpleName());
    }

    static String hash(Map<String, ?> params) {
        StringBuilder sb = new StringBuilder();
        new TreeMap<>(params).forEach((k, v) -> { if (v != null) sb.append(k).append('=').append(v).append('&'); });
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(sb.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d, 0, 16);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /** Dùng cho test / quản trị: đã tạm bỏ qua Redis chưa. */
    public boolean bypassing() {
        return System.currentTimeMillis() < skipUntil;
    }
}
