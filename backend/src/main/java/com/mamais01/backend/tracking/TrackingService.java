package com.mamais01.backend.tracking;

import com.fasterxml.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Nhận, kiểm tra và lưu sự kiện tracking.
 *
 * Dữ liệu đến từ trình duyệt nên KHÔNG tin tưởng: chỉ nhận sự kiện trong danh sách cho phép,
 * giới hạn số lượng / độ dài, bỏ các giá trị không phải chuỗi / số / boolean.
 */
@Service
public class TrackingService {

    private static final Logger log = LoggerFactory.getLogger(TrackingService.class);

    /** Các sự kiện giao diện được phép gửi lên. */
    public static final Set<String> CLIENT_EVENTS = Set.of(
            "page_view", "view_product", "search", "add_to_cart", "remove_from_cart",
            "begin_checkout", "purchase", "chat_open", "chat_message",
            "rec_impression", "rec_click"); // gợi ý ở giỏ hàng / thanh toán: hiển thị, bấm xem

    public static final int MAX_EVENTS_PER_BATCH = 50;
    private static final int MAX_PROPERTIES = 15;
    private static final int MAX_STRING = 200;
    private static final Duration RETENTION = Duration.ofDays(180);
    private static final Pattern ID_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{8,64}$");
    private static final Pattern KEY_PATTERN = Pattern.compile("^[A-Za-z][A-Za-z0-9_]{0,39}$");

    private final MongoTemplate mongoTemplate;

    public TrackingService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    /** Tạo index: tự xóa dữ liệu cũ (TTL) và tăng tốc truy vấn thống kê. Lỗi ở đây không ảnh hưởng website. */
    @EventListener(ApplicationReadyEvent.class)
    public void ensureIndexes() {
        try {
            var ops = mongoTemplate.indexOps(TrackingEvent.class);
            ops.createIndex(new Index().on("createdAt", Sort.Direction.ASC).expire(RETENTION).named("ttl_createdAt"));
            ops.createIndex(new Index().on("event", Sort.Direction.ASC).on("createdAt", Sort.Direction.ASC).named("event_createdAt"));
        } catch (Exception e) {
            log.warn("[tracking] Không tạo được index: {}", e.getMessage());
        }
    }

    /**
     * Lưu một lô sự kiện từ trình duyệt.
     *
     * @param events danh sách sự kiện (JSON)
     * @param userId id người dùng lấy từ JWT (null nếu chưa đăng nhập) — không lấy từ dữ liệu client gửi
     * @return số sự kiện hợp lệ đã lưu
     */
    public int saveClientEvents(JsonNode events, String userId) {
        if (events == null || !events.isArray()) return 0;
        Instant now = Instant.now();
        List<TrackingEvent> valid = new ArrayList<>();
        for (JsonNode node : events) {
            if (valid.size() >= MAX_EVENTS_PER_BATCH) break;
            String name = node.path("event").asText("");
            String anonymousId = node.path("anonymousId").asText("");
            String sessionId = node.path("sessionId").asText("");
            if (!CLIENT_EVENTS.contains(name) || !ID_PATTERN.matcher(anonymousId).matches()
                    || !ID_PATTERN.matcher(sessionId).matches()) {
                continue;
            }
            TrackingEvent e = new TrackingEvent();
            e.setEvent(name);
            e.setSource("client");
            e.setAnonymousId(anonymousId);
            e.setSessionId(sessionId);
            e.setUserId(userId);
            e.setPath(cleanPath(node.path("path").asText("")));
            e.setProperties(cleanProperties(node.path("properties")));
            e.setClientTime(parseTime(node.path("timestamp").asText(null)));
            e.setCreatedAt(now);
            valid.add(e);
        }
        if (!valid.isEmpty()) mongoTemplate.insertAll(valid);
        return valid.size();
    }

    /** Backend tự ghi sự kiện (ví dụ thống kê chatbot). Chạy nền, lỗi không ảnh hưởng luồng chính. */
    @Async
    public void recordServerEvent(String name, Map<String, Object> properties,
                                  String anonymousId, String sessionId, String userId) {
        try {
            TrackingEvent e = new TrackingEvent();
            e.setEvent(name);
            e.setSource("server");
            e.setAnonymousId(anonymousId != null && ID_PATTERN.matcher(anonymousId).matches() ? anonymousId : null);
            e.setSessionId(sessionId != null && ID_PATTERN.matcher(sessionId).matches() ? sessionId : null);
            e.setUserId(userId);
            e.setProperties(properties);
            e.setCreatedAt(Instant.now());
            mongoTemplate.insert(e);
        } catch (Exception ex) {
            log.warn("[tracking] Không ghi được sự kiện {}: {}", name, ex.getMessage());
        }
    }

    private static String cleanPath(String path) {
        if (path == null || !path.startsWith("/")) return null;
        int q = path.indexOf('?'); // bỏ query string (có thể chứa dữ liệu cá nhân)
        String p = q >= 0 ? path.substring(0, q) : path;
        return p.length() > 300 ? p.substring(0, 300) : p;
    }

    private static Map<String, Object> cleanProperties(JsonNode node) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (node == null || !node.isObject()) return result;
        Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
        while (fields.hasNext() && result.size() < MAX_PROPERTIES) {
            Map.Entry<String, JsonNode> f = fields.next();
            if (!KEY_PATTERN.matcher(f.getKey()).matches()) continue;
            JsonNode v = f.getValue();
            if (v.isTextual()) {
                String s = v.asText().trim();
                result.put(f.getKey(), s.length() > MAX_STRING ? s.substring(0, MAX_STRING) : s);
            } else if (v.isNumber()) {
                result.put(f.getKey(), v.isIntegralNumber() ? (Object) v.asLong() : (Object) v.asDouble());
            } else if (v.isBoolean()) {
                result.put(f.getKey(), v.asBoolean());
            }
        }
        return result;
    }

    private static Instant parseTime(String value) {
        if (value == null) return null;
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException e) {
            return null;
        }
    }
}
