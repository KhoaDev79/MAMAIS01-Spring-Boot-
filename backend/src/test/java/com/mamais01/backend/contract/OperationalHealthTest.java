package com.mamais01.backend.contract;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mamais01.backend.security.JwtTokenProvider;
import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/**
 * Kiểm tra vận hành trên môi trường thật (PostgreSQL + MongoDB + Redis đang chạy):
 * ADMIN xem được chi tiết health của từng kho dữ liệu, khách chỉ thấy UP/DOWN.
 * Chạy: ./mvnw test -Dtest=OperationalHealthTest -Dcontract=verify
 */
@SpringBootTest(properties = {"chatbot.knowledge.enabled=false"})
@AutoConfigureMockMvc
@EnabledIfSystemProperty(named = "contract", matches = "update|verify")
class OperationalHealthTest {

    @Autowired MockMvc mvc;
    @Autowired MongoTemplate mongo;
    @Autowired JwtTokenProvider jwt;
    @Autowired org.springframework.context.ApplicationContext context;
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void adminThayChiTiet_khachChiThayTrangThai() throws Exception {
        Document admin = mongo.getCollection("users").find(new Document("role", "admin").append("isActive", true)).first();
        assertThat(admin).isNotNull();
        String token = jwt.generateToken(String.valueOf(admin.get("_id")));

        JsonNode adminView = json.readTree(mvc.perform(get("/actuator/health")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
        System.out.println("HEALTH admin: status=" + adminView.path("status").asText()
                + " db=" + adminView.at("/components/db/status").asText()
                + " (" + adminView.at("/components/db/details/database").asText() + ")"
                + " mongo=" + adminView.at("/components/mongo/status").asText()
                + " redis=" + adminView.at("/components/redis/status").asText()
                + " (" + adminView.at("/components/redis/details/version").asText() + ")");
        assertThat(adminView.at("/components/db/status").asText()).isEqualTo("UP");
        assertThat(adminView.at("/components/db/details/database").asText()).isEqualTo("PostgreSQL");
        assertThat(adminView.at("/components/mongo/status").asText()).isEqualTo("UP");
        assertThat(adminView.at("/components/redis/status").asText()).isEqualTo("UP");
        assertThat(adminView.has("components")).isTrue();

        JsonNode guestView = json.readTree(mvc.perform(get("/actuator/health"))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertThat(guestView.has("components")).as("khách không được thấy chi tiết").isFalse();
        assertThat(guestView.path("status").asText()).isEqualTo("UP");
    }

    @Test
    void mongoAuditingVanHoatDong() {
        // @EnableMongoAuditing đã chuyển từ class main sang MongoConfig: ngày tạo / sửa của document MongoDB vẫn được tự điền
        assertThat(context.containsBean("mongoAuditingHandler")).isTrue();
    }
}
