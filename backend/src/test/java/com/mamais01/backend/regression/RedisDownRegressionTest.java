package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 6.3 — cả ứng dụng chạy khi KHÔNG có Redis (trỏ tới cổng không có Redis): xem cửa hàng, đăng ký / đăng nhập
 * (kể cả sai mật khẩu), tracking, admin sửa sản phẩm, đặt / hủy đơn, health readiness — tất cả vẫn chạy, và sau lần lỗi
 * đầu các thao tác KHÔNG phải chờ timeout Redis nữa.
 */
class RedisDownRegressionTest extends FullAppTestBase {

    @DynamicPropertySource
    static void noRedis(DynamicPropertyRegistry r) {
        r.add("spring.data.redis.host", () -> "127.0.0.1");
        r.add("spring.data.redis.port", () -> 1);
    }

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;

    private long timed(Runnable r) {
        long t = System.currentTimeMillis();
        r.run();
        return System.currentTimeMillis() - t;
    }

    @Test
    void khongCoRedis_moiLuongChinhVanChay_khongChoTimeoutLapLai() throws Exception {
        String adminId = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(adminId, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        String admin = jwt.generateToken(adminId);
        Product p = new Product();
        p.setName("Áo Không Redis");
        p.setSlug("ao-khong-redis-" + UUID.randomUUID());
        p.setPrice(100000.0);
        p.setDescription("x");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(5);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");

        // Lần đầu chạm Redis ở mỗi thành phần: chờ tối đa thời gian timeout rồi chuyển sang chế độ không Redis
        call(get("/api/products").param("limit", "5"), 200);
        String email = uniqueEmail();
        String token = call(body(post("/api/auth/register"), "{\"name\":\"Khách\",\"email\":\"" + email + "\",\"password\":\"MatKhau#123\"}"), 201)
                .get("token").asText();
        call(body(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"Sai#12345\"}"), 401);
        call(body(post("/api/events"), "{\"events\":[]}"), 202);

        // Từ đây: mọi thao tác chạy bình thường và nhanh (đã bỏ qua Redis)
        long[] t = new long[1];
        t[0] += timed(() -> { try {
            call(get("/api/products/" + saved.getId()), 200);
            call(get("/api/collections"), 200);
            call(body(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"Sai#12345\"}"), 401);
            call(body(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"MatKhau#123\"}"), 200);
            call(body(post("/api/events"), "{\"events\":[]}"), 202);
            call(body(auth(put("/api/products/" + saved.getId()), admin), "{\"price\":90000}"), 200);
        } catch (Exception e) { throw new RuntimeException(e); } });
        JsonNode o = call(auth(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":90000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0917000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(saved.getId())), token), 201).get("order");
        assertThat(inventory.getStock(saved.getId(), "M")).isEqualTo(4);
        t[0] += timed(() -> { try {
            call(body(auth(put("/api/admin/orders/" + o.get("_id").asText() + "/status"), admin), "{\"orderStatus\":\"cancelled\"}"), 200);
        } catch (Exception e) { throw new RuntimeException(e); } });
        assertThat(inventory.getStock(saved.getId(), "M")).isEqualTo(5);
        assertThat(t[0]).as("7 thao tác sau lần lỗi đầu: không chờ timeout Redis (mỗi lần 500ms)").isLessThan(3000);

        JsonNode product = call(get("/api/products/" + saved.getId()), 200).get("product");
        assertThat(product.get("price").asDouble()).as("không có cache → luôn dữ liệu mới").isEqualTo(90000.0);
        assertThat(mvc.perform(get("/actuator/health/readiness")).andReturn().getResponse().getStatus())
                .as("Docker không coi backend là hỏng khi Redis mất").isEqualTo(200);
        assertThat(mvc.perform(post("/api/events").contentType(MediaType.APPLICATION_JSON).content("{\"events\":[]}"))
                .andReturn().getResponse().getStatus()).isEqualTo(202);
    }
}
