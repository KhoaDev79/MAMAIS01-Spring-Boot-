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
 *   <li>Cửa sổ NGẮN (&lt; 1 giờ: chờ 60 giây, mỗi phút, mỗi 10 phút): tính từ LẦN GỌI ĐẦU TIÊN của khách — khóa
 *       {@code rl2:<nhóm>:<tên mức>:<khách>} lưu số lần + thời điểm bắt đầu. Trước đây cửa sổ ngắn cũng chia theo phút
 *       trên đồng hồ → gọi lúc 10:00:59.9 rồi 10:01:00.1 là 2 phút khác nhau: "chờ 60 giây" chỉ còn 0,2 giây.</li>
 *   <li>Cửa sổ DÀI (giờ / ngày): theo lịch, khóa {@code rl2:<nhóm>:<tên mức>:<số thứ tự cửa sổ>:<khách>} — "mỗi ngày"
 *       làm mới lúc 0h giờ Việt Nam.</li>
 *   <li>Thời điểm "bây giờ" do ứng dụng gửi vào script (không dùng đồng hồ Redis) → test đổi giờ được; Redis tự xóa
 *       khóa khi hết hạn.</li>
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

    /** Cửa sổ ngắn hơn mức này tính từ lần gọi đầu tiên; dài hơn (giờ, ngày) tính theo lịch. */
    static final Duration ROLLING_BELOW = Duration.ofHours(1);

    /**
     * KEYS = khóa từng mức (hash: c = số lần, s = thời điểm bắt đầu, ms).
     * ARGV = [bây giờ, max1, ttl1, cửaSổ1, max2, ttl2, cửaSổ2...]; cửaSổ = 0 với cửa sổ theo lịch (khóa đã chứa số thứ tự
     * cửa sổ). Trả 0 nếu được phép, i (1-based) nếu vượt mức thứ i.
     */
    private static final DefaultRedisScript<Long> SCRIPT = new DefaultRedisScript<>("""
            local now = tonumber(ARGV[1])
            local function current(key, w)
              local c = tonumber(redis.call('HGET', key, 'c') or '0')
              if c > 0 and w > 0 and now - tonumber(redis.call('HGET', key, 's') or '0') >= w then return 0 end
              return c
            end
            for i, key in ipairs(KEYS) do
              if current(key, tonumber(ARGV[i * 3 + 1])) >= tonumber(ARGV[i * 3 - 1]) then return i end
            end
            for i, key in ipairs(KEYS) do
              if current(key, tonumber(ARGV[i * 3 + 1])) == 0 then
                redis.call('HSET', key, 'c', 1, 's', now)
                redis.call('PEXPIRE', key, ARGV[i * 3])
              else
                redis.call('HINCRBY', key, 'c', 1)
              end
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
        long[] expires = new long[limits.size()]; // ms tới khi khóa hết hạn (bộ đếm dự phòng trong RAM dùng)
        args.add(String.valueOf(now));
        for (int i = 0; i < limits.size(); i++) {
            Limit l = limits.get(i);
            long w = l.window().toMillis();
            boolean rolling = l.window().compareTo(ROLLING_BELOW) < 0;
            long local = now + VN_OFFSET_MS;
            keys.add("rl2:" + group + ":" + l.name() + ":" + (rolling ? "" : (local / w) + ":") + client);
            expires[i] = rolling ? w : w - (local % w); // ngắn: từ lần đầu; theo lịch: tới hết cửa sổ
            args.add(String.valueOf(l.max()));
            args.add(String.valueOf(expires[i] + 1000)); // Redis tự xóa khóa (+1 giây cho chắc)
            args.add(String.valueOf(rolling ? w : 0));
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
        return inMemory(keys, expires, limits, now);
    }

    private synchronized Decision inMemory(List<String> keys, long[] ttl, List<Limit> limits, long now) {
        for (int i = 0; i < keys.size(); i++) {
            long[] e = memory.get(keys.get(i));
            if (e != null && e[1] > now && e[0] >= limits.get(i).max()) return new Decision(false, limits.get(i).name());
        }
        for (int i = 0; i < keys.size(); i++) {
            long expires = now + ttl[i];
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
