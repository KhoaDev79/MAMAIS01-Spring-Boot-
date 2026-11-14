package com.mamais01.backend.contract;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;
import com.mamais01.backend.security.JwtTokenProvider;
import org.bson.Document;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Kiểm tra hợp đồng API (API contract): cấu trúc JSON (tên trường + kiểu dữ liệu, KHÔNG có giá trị)
 * của các API chính phải giữ nguyên khi nâng cấp database.
 *
 * Chỉ gọi API ĐỌC (GET, và POST không ghi dữ liệu: validate coupon, tra đơn). Dùng database thật cấu hình trong backend/.env.
 *
 * Cách chạy:
 *   - Lưu mốc (baseline):  ./mvnw test -Dtest=ApiContractTest -Dcontract=update
 *   - So sánh với mốc:     ./mvnw test -Dtest=ApiContractTest -Dcontract=verify
 * Không chạy trong bộ test thường (cần database thật).
 */
@SpringBootTest(properties = {"chatbot.knowledge.enabled=false"})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@EnabledIfSystemProperty(named = "contract", matches = "update|verify")
class ApiContractTest {

    private static final Path BASELINE_DIR = Path.of("src/test/resources/api-contract");

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    @Autowired JwtTokenProvider jwt;
    private final ObjectMapper json = new ObjectMapper();

    private String adminToken;
    private String customerToken;
    private String productId;
    private String productSlug;
    private String customerOrderId;
    private String guestOrderId;
    private String couponCode;
    private String trackCode;
    private String trackPhone;

    private Map<String, Object> first(String sql) {
        return jdbc.queryForList(sql).stream().findFirst().orElse(null);
    }

    @BeforeAll
    void pickTestData() {
        // Tài khoản, mã giảm giá, đơn hàng: PostgreSQL là nguồn gốc (MongoDB users / coupons / orders đã lưu trữ ở 8.5)
        Map<String, Object> admin = first("SELECT id FROM users WHERE role = 'admin' AND is_active ORDER BY id LIMIT 1");
        Map<String, Object> customerOrder = first("SELECT id, user_id FROM orders WHERE NOT is_guest AND user_id IS NOT NULL ORDER BY id LIMIT 1");
        Map<String, Object> guestOrder = first("SELECT id FROM orders WHERE is_guest ORDER BY id LIMIT 1");
        Document product = mongo.getCollection("products").find(new Document("isActive", true)).first();
        Map<String, Object> coupon = first("SELECT code FROM coupons WHERE is_active ORDER BY id LIMIT 1");
        Map<String, Object> trackable = first("SELECT id, ship_phone FROM orders WHERE coalesce(ship_phone, '') <> '' ORDER BY id LIMIT 1");

        adminToken = admin == null ? null : jwt.generateToken(String.valueOf(admin.get("id")));
        if (customerOrder != null) {
            customerOrderId = String.valueOf(customerOrder.get("id"));
            customerToken = jwt.generateToken(String.valueOf(customerOrder.get("user_id")));
        }
        guestOrderId = guestOrder == null ? null : String.valueOf(guestOrder.get("id"));
        if (product != null) {
            productId = String.valueOf(product.get("_id"));
            productSlug = product.getString("slug");
        }
        couponCode = coupon == null ? null : String.valueOf(coupon.get("code"));
        if (trackable != null) {
            String id = String.valueOf(trackable.get("id"));
            trackCode = id.substring(id.length() - 8);
            trackPhone = String.valueOf(trackable.get("ship_phone"));
        }
    }

    @Test
    void apiContract() throws Exception {
        Map<String, MockHttpServletRequestBuilder> calls = new java.util.LinkedHashMap<>();

        // --- Công khai ---
        calls.put("products-list", get("/api/products").param("limit", "3"));
        calls.put("products-filtered", get("/api/products").param("limit", "3").param("sizes", "M")
                .param("availability", "in-stock").param("sort", "sold").param("order", "desc"));
        calls.put("products-featured", get("/api/products/featured"));
        calls.put("product-by-slug", get("/api/products/slug/" + productSlug));
        calls.put("product-by-id", get("/api/products/" + productId));
        calls.put("product-related", get("/api/products/" + productId + "/related"));
        calls.put("collections", get("/api/collections"));
        calls.put("coupon-validate-invalid", post("/api/coupons/validate").contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"KHONG_TON_TAI_123\",\"orderTotal\":1000000}"));
        if (couponCode != null) {
            calls.put("coupon-validate-valid", post("/api/coupons/validate").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"code\":\"" + couponCode + "\",\"orderTotal\":100000000}"));
        }
        calls.put("order-track-notfound", post("/api/orders/track").contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"ZZZZZZZZ\",\"phone\":\"0900000000\"}"));
        if (trackCode != null) {
            calls.put("order-track-found", post("/api/orders/track").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"code\":\"" + trackCode + "\",\"phone\":\"" + trackPhone + "\"}"));
        }

        // --- Khách đã đăng nhập ---
        if (customerToken != null) {
            calls.put("me", auth(get("/api/auth/me"), customerToken));
            calls.put("my-orders", auth(get("/api/orders/my").param("limit", "2"), customerToken));
            calls.put("order-detail-owner", auth(get("/api/orders/" + customerOrderId), customerToken));
        }

        // --- Admin ---
        if (adminToken != null) {
            calls.put("admin-users", auth(get("/api/auth/users").param("limit", "2"), adminToken));
            calls.put("admin-orders", auth(get("/api/admin/orders").param("limit", "2"), adminToken));
            calls.put("admin-orders-filtered", auth(get("/api/admin/orders").param("limit", "2").param("status", "pending"), adminToken));
            calls.put("admin-stats", auth(get("/api/admin/orders/stats"), adminToken));
            calls.put("admin-reports", auth(get("/api/admin/orders/reports").param("days", "30"), adminToken));
            calls.put("admin-coupons", auth(get("/api/admin/coupons"), adminToken));
            calls.put("admin-products", auth(get("/api/products").param("limit", "3").param("admin", "true"), adminToken));
            calls.put("order-detail-admin", auth(get("/api/orders/" + customerOrderId), adminToken));
            if (guestOrderId != null) {
                // Lỗi có sẵn #4: admin xem đơn khách vãng lai → hiện trả lỗi. Mốc ghi lại để thấy khi đã sửa.
                calls.put("order-detail-admin-guest", auth(get("/api/orders/" + guestOrderId), adminToken));
            }
        }

        List<String> differences = new ArrayList<>();
        Files.createDirectories(BASELINE_DIR);
        boolean update = "update".equals(System.getProperty("contract"));
        for (var call : calls.entrySet()) {
            MockHttpServletResponse res = mvc.perform(call.getValue()).andReturn().getResponse();
            ObjectNode snapshot = json.createObjectNode();
            snapshot.put("status", res.getStatus());
            String body = res.getContentAsString(StandardCharsets.UTF_8);
            snapshot.set("shape", body.isBlank() ? json.nullNode() : shapeOf(json.readTree(body)));
            Path file = BASELINE_DIR.resolve(call.getKey() + ".json");
            String pretty = json.writerWithDefaultPrettyPrinter().writeValueAsString(snapshot);
            if (update) {
                Files.writeString(file, pretty + "\n");
                System.out.println("CONTRACT saved " + call.getKey() + " (HTTP " + res.getStatus() + ")");
            } else if (!Files.exists(file)) {
                differences.add(call.getKey() + ": chưa có mốc");
            } else if (!compatible(json.readTree(Files.readString(file)), snapshot)) {
                differences.add(call.getKey() + ": khác mốc\n  mốc:    " + json.readTree(Files.readString(file))
                        + "\n  hiện tại: " + snapshot);
            } else {
                System.out.println("CONTRACT ok " + call.getKey());
            }
        }
        assertThat(differences).as("Cấu trúc JSON API thay đổi so với mốc").isEmpty();
    }

    private static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder req, String token) {
        return req.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
    }

    /** Thay giá trị bằng tên kiểu; mảng → gộp cấu trúc của mọi phần tử. Tên khóa được sắp xếp. */
    private JsonNode shapeOf(JsonNode node) {
        if (node.isObject()) {
            Map<String, JsonNode> fields = new TreeMap<>();
            Iterator<Map.Entry<String, JsonNode>> it = node.fields();
            while (it.hasNext()) {
                var e = it.next();
                fields.put(e.getKey(), shapeOf(e.getValue()));
            }
            ObjectNode out = json.createObjectNode();
            fields.forEach(out::set);
            return out;
        }
        if (node.isArray()) {
            JsonNode merged = null;
            for (JsonNode item : node) merged = merge(merged, shapeOf(item));
            return json.createArrayNode().add(merged == null ? TextNode.valueOf("empty") : merged);
        }
        if (node.isTextual()) return TextNode.valueOf("string");
        if (node.isNumber()) return TextNode.valueOf("number");
        if (node.isBoolean()) return TextNode.valueOf("boolean");
        return TextNode.valueOf("null");
    }

    /**
     * So mốc với hiện tại. Khắt khe về tên khóa và kiểu dữ liệu, nhưng mảng rỗng ("empty") khớp với mảng có phần tử:
     * ví dụ danh sách địa chỉ của khách mới nhất lúc rỗng lúc có — đó là do DỮ LIỆU, không phải API đổi cấu trúc.
     */
    static boolean compatible(JsonNode expected, JsonNode actual) {
        if (isEmptyMarker(expected) || isEmptyMarker(actual)) return true;
        if (expected.isObject() && actual.isObject()) {
            var expectedKeys = new java.util.TreeSet<String>();
            var actualKeys = new java.util.TreeSet<String>();
            expected.fieldNames().forEachRemaining(expectedKeys::add);
            actual.fieldNames().forEachRemaining(actualKeys::add);
            if (!expectedKeys.equals(actualKeys)) return false;
            for (String k : expectedKeys) if (!compatible(expected.get(k), actual.get(k))) return false;
            return true;
        }
        if (expected.isArray() && actual.isArray()) return compatible(expected.get(0), actual.get(0));
        return expected.equals(actual);
    }

    private static boolean isEmptyMarker(JsonNode n) {
        return n != null && n.isTextual() && "empty".equals(n.asText());
    }

    /** Gộp cấu trúc 2 phần tử mảng (khóa xuất hiện ở bất kỳ phần tử nào; kiểu khác nhau thì ghi "a|b"). */
    private JsonNode merge(JsonNode a, JsonNode b) {
        if (a == null || isEmptyMarker(a)) return b;   // mảng rỗng không làm "bẩn" cấu trúc phần tử
        if (isEmptyMarker(b)) return a;
        if (a.isObject() && b.isObject()) {
            Map<String, JsonNode> fields = new TreeMap<>();
            a.fields().forEachRemaining(e -> fields.put(e.getKey(), e.getValue()));
            b.fields().forEachRemaining(e -> fields.merge(e.getKey(), e.getValue(), this::merge));
            ObjectNode out = json.createObjectNode();
            fields.forEach(out::set);
            return out;
        }
        if (a.isArray() && b.isArray()) return json.createArrayNode().add(merge(a.get(0), b.get(0)));
        if (a.equals(b)) return a;
        if (a.asText().equals("null")) return b;
        if (b.asText().equals("null")) return a;
        var types = new java.util.TreeSet<>(List.of(a.asText().split("\\|")));
        types.addAll(List.of(b.asText().split("\\|")));
        return TextNode.valueOf(String.join("|", types));
    }
}
