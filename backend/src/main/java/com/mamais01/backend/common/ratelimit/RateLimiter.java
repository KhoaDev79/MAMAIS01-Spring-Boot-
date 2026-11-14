package com.mamais01.backend.common.ratelimit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Giới hạn tần suất dùng chung (task 6.2, lỗi #9) — đếm trên Redis: mọi máy chủ dùng chung 1 bộ đếm, khởi động lại không
 * mất lượt đã dùng (trước đây đếm trong RAM: restart là reset, 2 máy chủ là gấp đôi lượt).
 *
 * <ul>
 *   <li>Cửa sổ cố định (phút / ngày...): khóa {@code rl:<nhóm>:<tên mức>:<số thứ tự cửa sổ>:<khách>}, tự hết hạn.</li>
 *   <li>Kiểm tra MỌI mức rồi mới cộng, trong 1 script Lua nguyên tử: vượt bất kỳ mức nào → từ chối và KHÔNG trừ lượt
 *       (khách bị chặn phút này không mất lượt trong ngày); nhiều request song song không vượt quá giới hạn.</li>
 *   <li>Redis lỗi → tạm đếm trong RAM của máy chủ này (vẫn chống spam, không chặn nhầm ai), bỏ qua Redis 30 giây.</li>
 * </ul>
 */
@Component
public class RateLimiter {

    /** 1 mức giới hạn: tối đa {@code max} lần trong mỗi cửa sổ {@code window}. */
    public record Limit(String name, Duration window, int max) {
    }

    /** Kết quả: được phép, hoặc tên mức bị vượt. */
    public record Decision(boolean allowed, String exceeded) {
        static final Decision OK = new Decision(true, null);
    }

    private static final Logger log = LoggerFactory.getLogger(RateLimiter.class);
    private static final long BACKOFF_MS = 30_000;

    /** KEYS = khóa từng mức; ARGV = [max1, ttl1, max2, ttl2...]. Trả 0 nếu được phép, i (1-based) nếu vượt mức thứ i. */
    private static final DefaultRedisScript<Long> SCRIPT = new DefaultRedisScript<>("""
            for i, key in ipairs(KEYS) do
              local count = tonumber(redis.call('GET', key) or '0')
              if count >= tonumber(ARGV[i * 2 - 1]) then return i end
            end
            for i, key in ipairs(KEYS) do
              local c = redis.call('INCR', key)
              if c == 1 then redis.call('PEXPIRE', key, ARGV[i * 2]) end
            end
            return 0
            """, Long.class);

    private final StringRedisTemplate redis;
    private final Clock clock;
    /** Dự phòng khi Redis lỗi: khóa cửa sổ → [số lần, thời điểm hết hạn]. */
    private final Map<String, long[]> memory = new ConcurrentHashMap<>();
    /** Cửa sổ tính theo giờ Việt Nam: "mỗi ngày" reset lúc 0h giờ VN (không phải 7h sáng = 0h UTC). */
    private static final long VN_OFFSET_MS = Duration.ofHours(7).toMillis();
    private volatile long skipRedisUntil = 0;

    @org.springframework.beans.factory.annotation.Autowired
    public RateLimiter(StringRedisTemplate redis) {
        this(redis, Clock.systemUTC());
    }

    RateLimiter(StringRedisTemplate redis, Clock clock) {
        this.redis = redis;
        this.clock = clock;
    }

    public Decision check(String group, String client, List<Limit> limits) {
        long now = clock.millis();
        List<String> keys = new ArrayList<>();
        List<String> args = new ArrayList<>();
        for (Limit l : limits) {
            long w = l.window().toMillis();
            long local = now + VN_OFFSET_MS;
            keys.add("rl:" + group + ":" + l.name() + ":" + (local / w) + ":" + client);
            args.add(String.valueOf(l.max()));
            args.add(String.valueOf(w - (local % w) + 1000)); // hết hạn khi cửa sổ kết thúc (+1 giây cho chắc)
        }
        if (now >= skipRedisUntil) {
            try {
                Long r = redis.execute(SCRIPT, keys, args.toArray());
                return r == null || r == 0 ? Decision.OK : new Decision(false, limits.get(r.intValue() - 1).name());
            } catch (Exception e) {
                skipRedisUntil = now + BACKOFF_MS;
                log.warn("Giới hạn tần suất: Redis lỗi ({}), tạm đếm trong bộ nhớ 30 giây", e.getClass().getSimpleName());
            }
        }
        return inMemory(keys, args, limits, now);
    }

    private synchronized Decision inMemory(List<String> keys, List<String> args, List<Limit> limits, long now) {
        for (int i = 0; i < keys.size(); i++) {
            long[] e = memory.get(keys.get(i));
            if (e != null && e[1] > now && e[0] >= limits.get(i).max()) return new Decision(false, limits.get(i).name());
        }
        for (int i = 0; i < keys.size(); i++) {
            long expires = now + Long.parseLong(args.get(i * 2 + 1));
            memory.compute(keys.get(i), (k, e) -> e == null || e[1] <= now ? new long[]{1, expires} : new long[]{e[0] + 1, e[1]});
        }
        return Decision.OK;
    }

    /** Dọn bộ đếm dự phòng đã hết hạn (chỉ có dữ liệu khi Redis từng lỗi). */
    @Scheduled(fixedDelay = 600_000)
    public void cleanupMemory() {
        long now = clock.millis();
        memory.values().removeIf(e -> e[1] <= now);
    }

    /** Dùng cho test: đang tạm bỏ qua Redis không. */
    boolean usingMemory() {
        return clock.millis() < skipRedisUntil;
    }
}
