package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mamais01.backend.security.JwtTokenProvider;
import com.mamais01.backend.service.EmailService;
import com.mamais01.backend.user.service.GoogleIdentityClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.Iterator;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Nền chung cho test hồi quy chạy CẢ ỨNG DỤNG qua HTTP (bộ lọc JWT, phân quyền, validate, xử lý lỗi)
 * với PostgreSQL + Redis + MongoDB thật trong container.
 *
 * Container khởi động MỘT lần cho mọi lớp test hồi quy (singleton) và cấu hình giống hệt nhau
 * → Spring dùng lại cùng 1 ứng dụng, chạy nhanh. Không gọi Google / gửi email / gọi Gemini thật.
 */
@SpringBootTest(properties = {
        "spring.ai.google.genai.api-key=",            // tắt chatbot (không gọi Gemini)
        "spring.ai.google.genai.embedding.api-key=",
        "chatbot.knowledge.enabled=false",
        "security.turnstile.secret-key=",             // tắt Cloudflare Turnstile (backend/.env máy dev có thể đặt key test)
        "jwt.secret=regression-secret-regression-secret-0123456789abcdef",
        "jwt.expiration=3600000",
        "security.login-throttle.max-per-ip=1000",    // nhiều kịch bản dùng chung IP 127.0.0.1; ngưỡng theo email vẫn là 5
        // Giới hạn API công khai: các kịch bản đặt hàng / tra đơn / thử mã dùng chung 127.0.0.1 → nâng ngưỡng
        // (BugHuntRateLimitTest kiểm tra ngưỡng thật với cấu hình riêng)
        "security.rate-limit.order-create.per-10min=100000",
        "security.rate-limit.order-create.per-day=100000",
        "security.rate-limit.order-track.per-10min=100000",
        "security.rate-limit.coupon-validate.per-10min=100000",
        "security.login-code.send-per-ip-hour=100000",
        "security.login-code.verify-per-ip-hour=100000"
})
@AutoConfigureMockMvc
abstract class FullAppTestBase {

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16.8-alpine");
    static final GenericContainer<?> REDIS = new GenericContainer<>("redis:7.4.2-alpine").withExposedPorts(6379);
    static final MongoDBContainer MONGO = new MongoDBContainer("mongo:7.0.14");

    static {
        POSTGRES.start();
        REDIS.start();
        MONGO.start();
    }

    @DynamicPropertySource
    static void stores(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("spring.flyway.url", POSTGRES::getJdbcUrl);
        r.add("spring.flyway.user", POSTGRES::getUsername);
        r.add("spring.flyway.password", POSTGRES::getPassword);
        r.add("spring.data.redis.host", REDIS::getHost);
        r.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        r.add("spring.data.redis.password", () -> "");
        r.add("spring.data.mongodb.uri", () -> MONGO.getReplicaSetUrl("mamais01_test"));
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JwtTokenProvider jwt;
    @MockitoBean GoogleIdentityClient google;
    @MockitoBean EmailService email;

    @Autowired org.springframework.data.redis.core.StringRedisTemplate baseRedis;
    private static final java.util.regex.Pattern SUBJECT_CODE = java.util.regex.Pattern.compile("(\\d{6})");

    /**
     * Đăng ký như khách thật: POST /register (202, gửi mã) → lấy mã 6 số trong email (giả lập) → /email-code/verify.
     * Trả về JSON đăng nhập { success, token, user, newAccount } — thay cho kiểu cũ "đăng ký là có token ngay".
     */
    JsonNode registerJson(String registerBody) throws Exception {
        call(body(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/auth/register"), registerBody), 202);
        String to = json.readTree(registerBody).get("email").asText().trim().toLowerCase();
        org.mockito.ArgumentCaptor<String> subject = org.mockito.ArgumentCaptor.forClass(String.class);
        org.mockito.Mockito.verify(email, org.mockito.Mockito.timeout(5000).atLeastOnce())
                .send(org.mockito.ArgumentMatchers.eq(to), subject.capture(), org.mockito.ArgumentMatchers.anyString());
        java.util.regex.Matcher m = SUBJECT_CODE.matcher(subject.getValue());
        assertThat(m.find()).as("email xác nhận có mã 6 số").isTrue();
        JsonNode res = call(body(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/auth/email-code/verify"),
                "{\"email\":\"" + to + "\",\"code\":\"" + m.group(1) + "\"}"), 200);
        try { // bỏ thời gian chờ gửi lại mã của email này (kịch bản sau có thể gửi mã tiếp cho cùng email)
            var keys = baseRedis.keys("rl2:login-code-email:*" + to);
            if (keys != null && !keys.isEmpty()) baseRedis.delete(keys);
        } catch (RuntimeException ignored) { /* Redis tắt trong vài kịch bản */ }
        return res;
    }

    static String uniqueEmail() {
        return "rg" + UUID.randomUUID().toString().substring(0, 8) + "@mail.com";
    }

    JsonNode call(MockHttpServletRequestBuilder req, int expectedStatus) throws Exception {
        MvcResult res = mvc.perform(req).andReturn();
        assertThat(res.getResponse().getStatus()).as(req.toString() + " → " + res.getResponse().getContentAsString())
                .isEqualTo(expectedStatus);
        String body = res.getResponse().getContentAsString();
        return body.isEmpty() ? json.createObjectNode() : json.readTree(body);
    }

    static MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder req, String content) {
        return req.contentType(MediaType.APPLICATION_JSON).content(content);
    }

    static MockHttpServletRequestBuilder auth(MockHttpServletRequestBuilder req, String token) {
        return req.header("Authorization", "Bearer " + token);
    }

    static Set<String> keys(JsonNode node) {
        Set<String> k = new TreeSet<>();
        for (Iterator<String> it = node.fieldNames(); it.hasNext(); ) k.add(it.next());
        return k;
    }
}
