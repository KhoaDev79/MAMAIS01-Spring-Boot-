package com.mamais01.backend.tracking;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Sở thích của 1 khách, rút ra từ hành vi đã ghi (chỉ có khi khách ĐỒNG Ý cookie phân tích — tracker không ghi nếu từ chối).
 *
 * <p>Mỗi sản phẩm khách đã xem / thêm giỏ trong {@link #WINDOW} được 1 điểm quan tâm:
 * xem = 1, thêm giỏ = 3, nhân hệ số "nguội dần" theo thời gian (sau {@link #HALF_LIFE_DAYS} ngày còn một nửa) —
 * thao tác gần đây nói lên gu hiện tại rõ hơn thao tác cũ.
 *
 * <p>Nhận diện: userId lấy từ JWT (không tin client) và / hoặc anonymousId của trình duyệt (ngẫu nhiên, client giữ).
 */
@Service
public class ShopperProfileService {

    private static final Logger log = LoggerFactory.getLogger(ShopperProfileService.class);

    static final Duration WINDOW = Duration.ofDays(30);
    static final double HALF_LIFE_DAYS = 7;
    private static final int MAX_EVENTS = 300;
    private static final Pattern ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");
    private static final Map<String, Double> EVENT_WEIGHT = Map.of("view_product", 1.0, "add_to_cart", 3.0);

    private final MongoTemplate mongo;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public ShopperProfileService(MongoTemplate mongo) {
        this(mongo, Clock.systemUTC());
    }

    ShopperProfileService(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    /** Index để đọc nhanh lịch sử của 1 khách (theo người dùng / theo trình duyệt). */
    @EventListener(ApplicationReadyEvent.class)
    public void ensureIndexes() {
        try {
            var ops = mongo.indexOps(TrackingEvent.class);
            ops.createIndex(new Index().on("userId", Sort.Direction.ASC).on("createdAt", Sort.Direction.DESC).sparse().named("user_createdAt"));
            ops.createIndex(new Index().on("anonymousId", Sort.Direction.ASC).on("createdAt", Sort.Direction.DESC).named("anon_createdAt"));
        } catch (Exception e) {
            log.warn("[profile] Không tạo được index: {}", e.getMessage());
        }
    }

    /** id sản phẩm → điểm quan tâm (> 0). Rỗng nếu không nhận diện được khách / chưa có lịch sử / Mongo lỗi. */
    public Map<String, Double> productInterest(String userId, String anonymousId) {
        List<Criteria> who = new ArrayList<>();
        if (userId != null && !userId.isBlank()) who.add(Criteria.where("userId").is(userId));
        if (anonymousId != null && ID_PATTERN.matcher(anonymousId).matches()) who.add(Criteria.where("anonymousId").is(anonymousId));
        if (who.isEmpty()) return Map.of();

        Instant now = clock.instant();
        Query q = new Query(new Criteria().andOperator(
                new Criteria().orOperator(who.toArray(new Criteria[0])),
                Criteria.where("event").in(EVENT_WEIGHT.keySet()),
                Criteria.where("createdAt").gte(now.minus(WINDOW))))
                .with(Sort.by(Sort.Direction.DESC, "createdAt"))
                .limit(MAX_EVENTS);
        q.fields().include("event").include("createdAt").include("properties.productId");

        try {
            Map<String, Double> out = new HashMap<>();
            for (Document d : mongo.find(q, Document.class, mongo.getCollectionName(TrackingEvent.class))) {
                Object props = d.get("properties");
                Object pid = props instanceof Document p ? p.get("productId") : null;
                if (!(pid instanceof String id) || id.isBlank()) continue;
                out.merge(id, weight(d.getString("event"), d.getDate("createdAt"), now), Double::sum);
            }
            return out;
        } catch (Exception e) {
            log.warn("[profile] Không đọc được lịch sử khách: {}", e.getMessage());
            return Map.of();
        }
    }

    static double weight(String event, java.util.Date at, Instant now) {
        double base = EVENT_WEIGHT.getOrDefault(event, 0.0);
        if (at == null) return base;
        double days = Math.max(0, Duration.between(at.toInstant(), now).toMinutes() / 1440.0);
        return base * Math.pow(0.5, days / HALF_LIFE_DAYS);
    }
}
