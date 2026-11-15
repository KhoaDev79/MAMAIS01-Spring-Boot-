package com.mamais01.backend.tracking;

import com.mongodb.client.MongoCollection;
import org.bson.BsonValue;
import org.bson.Document;
import org.bson.conversions.Bson;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.mongodb.client.model.Filters.and;
import static com.mongodb.client.model.Filters.eq;
import static com.mongodb.client.model.Filters.gte;

/** Tổng hợp dữ liệu tracking cho trang Analytics của admin. */
@Service
public class TrackingAnalyticsService {

    private static final String COLLECTION = "tracking_events";
    private static final String TIMEZONE = "Asia/Ho_Chi_Minh";

    /** Các bước của phễu mua hàng (đếm số phiên có sự kiện ở mỗi bước). */
    private static final List<String[]> FUNNEL = List.of(
            new String[]{"view_product", "Xem sản phẩm"},
            new String[]{"add_to_cart", "Thêm vào giỏ"},
            new String[]{"begin_checkout", "Bắt đầu thanh toán"},
            new String[]{"purchase", "Đặt hàng thành công"});

    private final MongoTemplate mongoTemplate;

    public TrackingAnalyticsService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    public Map<String, Object> overview(int days) {
        int period = Math.max(1, Math.min(days, 90));
        Date since = Date.from(Instant.now().minus(Duration.ofDays(period)));
        MongoCollection<Document> events = mongoTemplate.getCollection(COLLECTION);
        Bson client = and(eq("source", "client"), gte("createdAt", since));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("days", period);

        // Tổng quan
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("visitors", distinctCount(events, "anonymousId", client));
        summary.put("sessions", distinctCount(events, "sessionId", client));
        summary.put("pageViews", events.countDocuments(and(client, eq("event", "page_view"))));
        summary.put("purchases", events.countDocuments(and(client, eq("event", "purchase"))));
        result.put("summary", summary);

        // Phễu chuyển đổi
        List<Map<String, Object>> funnel = new ArrayList<>();
        for (String[] step : FUNNEL) {
            funnel.add(Map.of("event", step[0], "label", step[1],
                    "sessions", distinctCount(events, "sessionId", and(client, eq("event", step[0])))));
        }
        result.put("funnel", funnel);

        // Lượt xem trang và khách truy cập theo ngày
        result.put("daily", aggregate(events, List.of(
                new Document("$match", new Document("source", "client").append("event", "page_view")
                        .append("createdAt", new Document("$gte", since))),
                new Document("$group", new Document("_id", new Document("$dateToString",
                        new Document("format", "%Y-%m-%d").append("date", "$createdAt").append("timezone", TIMEZONE)))
                        .append("pageViews", new Document("$sum", 1))
                        .append("visitorSet", new Document("$addToSet", "$anonymousId"))),
                new Document("$project", new Document("_id", 0).append("date", "$_id").append("pageViews", 1)
                        .append("visitors", new Document("$size", "$visitorSet"))),
                new Document("$sort", new Document("date", 1)))));

        // Sản phẩm được xem / thêm vào giỏ nhiều nhất
        result.put("topProducts", aggregate(events, List.of(
                new Document("$match", new Document("source", "client")
                        .append("event", new Document("$in", List.of("view_product", "add_to_cart")))
                        .append("properties.productId", new Document("$exists", true))
                        .append("createdAt", new Document("$gte", since))),
                new Document("$group", new Document("_id", "$properties.productId")
                        .append("name", new Document("$last", "$properties.name"))
                        .append("views", new Document("$sum", new Document("$cond", List.of(new Document("$eq", List.of("$event", "view_product")), 1, 0))))
                        .append("addToCart", new Document("$sum", new Document("$cond", List.of(new Document("$eq", List.of("$event", "add_to_cart")), 1, 0))))),
                new Document("$sort", new Document("views", -1).append("addToCart", -1)),
                new Document("$limit", 10),
                new Document("$project", new Document("_id", 0).append("productId", "$_id").append("name", 1)
                        .append("views", 1).append("addToCart", 1)))));

        // Từ khóa tìm kiếm phổ biến
        result.put("topSearches", aggregate(events, List.of(
                new Document("$match", new Document("source", "client").append("event", "search")
                        .append("createdAt", new Document("$gte", since))),
                new Document("$group", new Document("_id", new Document("$toLower", "$properties.query"))
                        .append("count", new Document("$sum", 1))),
                new Document("$match", new Document("_id", new Document("$nin", java.util.Arrays.asList(null, "")))),
                new Document("$sort", new Document("count", -1)),
                new Document("$limit", 10),
                new Document("$project", new Document("_id", 0).append("query", "$_id").append("count", 1)))));

        result.put("chatbot", chatbotStats(events, client, since));
        return result;
    }

    private Map<String, Object> chatbotStats(MongoCollection<Document> events, Bson client, Date since) {
        Map<String, Object> chat = new LinkedHashMap<>();
        chat.put("openSessions", distinctCount(events, "sessionId", and(client, eq("event", "chat_open"))));
        chat.put("messages", events.countDocuments(and(client, eq("event", "chat_message"))));
        chat.put("addToCartFromChat", events.countDocuments(and(client, eq("event", "add_to_cart"), eq("properties.source", "chatbot"))));

        // Sự kiện do backend ghi sau mỗi câu trả lời (không chứa nội dung tin nhắn)
        Bson responses = and(eq("source", "server"), eq("event", "chat_response"), gte("createdAt", since));
        long total = events.countDocuments(responses);
        chat.put("responses", total);
        chat.put("fallbackResponses", events.countDocuments(and(responses, eq("properties.fallback", true))));
        chat.put("errorResponses", events.countDocuments(and(responses, eq("properties.error", true))));
        chat.put("ragResponses", events.countDocuments(and(responses, eq("properties.rag", true))));

        List<Document> avg = aggregate(events, List.of(
                new Document("$match", new Document("source", "server").append("event", "chat_response")
                        .append("createdAt", new Document("$gte", since))),
                new Document("$group", new Document("_id", null).append("avg", new Document("$avg", "$properties.durationMs")))));
        chat.put("avgDurationMs", avg.isEmpty() || avg.get(0).get("avg") == null ? 0 : Math.round(((Number) avg.get(0).get("avg")).doubleValue()));

        chat.put("toolUsage", aggregate(events, List.of(
                new Document("$match", new Document("source", "server").append("event", "chat_response")
                        .append("createdAt", new Document("$gte", since))),
                new Document("$unwind", "$properties.tools"),
                new Document("$group", new Document("_id", "$properties.tools").append("count", new Document("$sum", 1))),
                new Document("$sort", new Document("count", -1)),
                new Document("$project", new Document("_id", 0).append("tool", "$_id").append("count", 1)))));
        return chat;
    }

    private static long distinctCount(MongoCollection<Document> events, String field, Bson filter) {
        Set<BsonValue> values = new HashSet<>();
        for (BsonValue v : events.distinct(field, filter, BsonValue.class)) {
            if (v != null && !v.isNull()) values.add(v);
        }
        return values.size();
    }

    /**
     * "Most searched" công khai ở ô tìm kiếm: từ khóa được NHIỀU KHÁCH KHÁC NHAU tìm nhất {@code days} ngày gần đây (chỉ từ
     * khách đã đồng ý cookie; cần ≥ {@code minCount} khách). Bỏ từ khóa quá ngắn / quá dài và mọi từ khóa có dáng số điện thoại / email (không lộ dữ liệu cá nhân lên trang).
     */
    public List<String> popularSearches(int days, int limit, int minCount) {
        Date since = Date.from(Instant.now().minus(Duration.ofDays(Math.max(1, Math.min(days, 90)))));
        List<Document> rows = aggregate(mongoTemplate.getCollection(COLLECTION), List.of(
                new Document("$match", new Document("source", "client").append("event", "search")
                        .append("createdAt", new Document("$gte", since))),
                new Document("$group", new Document("_id", new Document("$toLower",
                        new Document("$trim", new Document("input", "$properties.query"))))
                        .append("visitors", new Document("$addToSet", "$anonymousId"))),
                // Đếm SỐ KHÁCH khác nhau đã tìm (1 người tìm đi tìm lại không đẩy được từ khóa lên)
                new Document("$project", new Document("count", new Document("$size", "$visitors"))),
                new Document("$match", new Document("count", new Document("$gte", minCount))),
                new Document("$sort", new Document("count", -1)),
                new Document("$limit", limit * 3)));
        List<String> out = new ArrayList<>();
        for (Document d : rows) {
            String q = d.getString("_id");
            if (isPublicSearchTerm(q)) out.add(q);
            if (out.size() == limit) break;
        }
        return out;
    }

    /** Từ khóa được phép hiện công khai: 2–40 ký tự, không có chuỗi ≥ 5 chữ số, không có @ (số điện thoại, email, mã đơn…). */
    static boolean isPublicSearchTerm(String q) {
        return q != null && q.length() >= 2 && q.length() <= 40 && !q.contains("@") && !q.matches(".*\\d{5,}.*");
    }

    private static List<Document> aggregate(MongoCollection<Document> events, List<Document> pipeline) {
        return events.aggregate(pipeline).into(new ArrayList<>());
    }
}
