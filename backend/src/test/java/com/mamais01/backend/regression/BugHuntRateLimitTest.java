package com.mamais01.backend.regression;

import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * SĂN BUG — giới hạn tần suất API công khai với NGƯỠNG THẬT (ứng dụng riêng, mỗi test dùng 1 IP giả riêng).
 */
class BugHuntRateLimitTest extends FullAppTestBase {

    /** Ngưỡng THẬT (đè ngưỡng nâng cao của FullAppTestBase) + mô phỏng triển khai sau reverse proxy 127.0.0.0/8 (CIDR). */
    @org.springframework.test.context.DynamicPropertySource
    static void realLimits(org.springframework.test.context.DynamicPropertyRegistry r) {
        r.add("security.rate-limit.order-create.per-10min", () -> "10");
        r.add("security.rate-limit.order-create.per-day", () -> "50");
        r.add("security.rate-limit.order-track.per-10min", () -> "20");
        r.add("security.rate-limit.coupon-validate.per-10min", () -> "30");
        r.add("security.trusted-proxies", () -> "127.0.0.0/8");
        r.add("security.login-code.send-per-ip-hour", () -> "20");
    }

    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;

    private static MockHttpServletRequestBuilder from(MockHttpServletRequestBuilder req, String ip) {
        return req.with(r -> { r.setRemoteAddr(ip); return r; });
    }

    private static String ip() {
        return "10." + ThreadLocalRandom.current().nextInt(256) + "." + ThreadLocalRandom.current().nextInt(256) + "."
                + (1 + ThreadLocalRandom.current().nextInt(250));
    }

    private int status(MockHttpServletRequestBuilder req) throws Exception {
        return mvc.perform(req).andReturn().getResponse().getStatus();
    }

    @Test
    @DisplayName("B13 tra cứu đơn có giới hạn tần suất (chống dò mã đơn)")
    void b13_traCuu_coRateLimit() throws Exception {
        String ip = ip();
        List<Integer> seen = new ArrayList<>();
        for (int i = 0; i < 60; i++) {
            seen.add(status(from(body(post("/api/orders/track"),
                    "{\"code\":\"DH000000" + String.format("%04d", i) + "\",\"phone\":\"0912345678\"}"), ip)));
        }
        assertThat(seen).as("60 lần dò mã liên tiếp từ 1 IP").contains(429);
        assertThat(seen.subList(0, 20)).as("20 lần đầu (khách thật) không bị chặn").doesNotContain(429);
    }

    @Test
    @DisplayName("B14 đặt hàng có giới hạn tần suất (chống bot giữ hàng)")
    void b14_datHang_coRateLimit() throws Exception {
        Product p = new Product();
        p.setName("Áo RL");
        p.setSlug("ao-rl-" + UUID.randomUUID());
        p.setCategory("TEES");
        p.setPrice(100000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(1000);
        p.setVariants(new ArrayList<>(List.of(v)));
        p = products.save(p);
        inventory.syncVariantsFromAdmin(p.getId(), p.getVariants(), "admin");
        String ip = ip();
        List<Integer> seen = new ArrayList<>();
        for (int i = 0; i < 40; i++) {
            String phone = "09" + String.format("%08d", ThreadLocalRandom.current().nextInt(100_000_000));
            seen.add(status(from(body(post("/api/orders"), """
                    {"items":[{"product":"%s","name":"Áo","price":100000,"size":"M","qty":1}],
                     "shippingInfo":{"fullName":"K","email":"","phone":"%s","street":"1","ward":"P1","province":"HCM"},
                     "paymentMethod":"cod","couponCode":""}""".formatted(p.getId(), phone)), ip)));
        }
        assertThat(seen).as("40 đơn COD liên tiếp từ 1 IP").contains(429);
        assertThat(seen.subList(0, 10)).as("10 đơn đầu vẫn đặt được").containsOnly(201);
    }

    @Test
    @DisplayName("B15 kiểm tra mã giảm giá có giới hạn tần suất (chống dò mã)")
    void b15_validateCoupon_coRateLimit() throws Exception {
        String ip = ip();
        List<Integer> seen = new ArrayList<>();
        for (int i = 0; i < 60; i++) {
            seen.add(status(from(body(post("/api/coupons/validate"), "{\"code\":\"DO" + i + "\",\"orderTotal\":500000}"), ip)));
        }
        assertThat(seen).contains(429);
    }

    @Test
    @DisplayName("B35 sau proxy: giới hạn tính theo IP thật (X-Forwarded-For) — 1 IP spam không khóa khách khác")
    void b35_rateLimit_theoIpThat() throws Exception {
        List<Integer> spam = new ArrayList<>();
        for (int i = 0; i < 25; i++) {
            spam.add(status(body(post("/api/auth/email-code"), "{\"email\":\"" + uniqueEmail() + "\"}")
                    .header("X-Forwarded-For", "1.1.1.1")));
        }
        assertThat(spam).as("IP spam bị chặn").contains(429);
        int other = status(body(post("/api/auth/email-code"), "{\"email\":\"" + uniqueEmail() + "\"}")
                .header("X-Forwarded-For", "2.2.2.2"));
        assertThat(other).as("khách khác (IP 2.2.2.2) sau cùng proxy").isEqualTo(200);
        // Kẻ gian tự thêm IP giả ở đầu chuỗi vẫn bị tính theo IP thật do proxy ghi (phần tử cuối)
        int spoofed = status(body(post("/api/auth/email-code"), "{\"email\":\"" + uniqueEmail() + "\"}")
                .header("X-Forwarded-For", "9.9.9.9, 1.1.1.1"));
        assertThat(spoofed).as("giả IP ở đầu X-Forwarded-For không lách được").isEqualTo(429);
    }
}
