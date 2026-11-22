package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.common.outbox.OutboxPublisher;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Link tra cứu vận chuyển SPX: admin dán link sau khi tạo vận đơn trên SPX → lưu vào đơn, khách thấy ở trang Tra cứu đơn
 * và trong email "Đang giao". Chỉ nhận link https của SPX; chỉ gắn cho đơn đã xác nhận / đang giao / đã giao.
 */
class TrackingLinkRegressionTest extends FullAppTestBase {

    static final String LINK = "https://spx.vn/track?SPXVN061234567890";

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;
    @Autowired OutboxPublisher publisher;

    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
        doNothing().when(email).send(anyString(), anyString(), anyString());
        clearInvocations(email);
    }

    private JsonNode order(String to, String paymentMethod) throws Exception {
        Product p = new Product();
        p.setName("Áo Vận Chuyển");
        p.setSlug("ao-vc-" + UUID.randomUUID());
        p.setPrice(210000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(10);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return call(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":210000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"%s","phone":"0914000002","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"%s","couponCode":""}""".formatted(saved.getId(), to, paymentMethod)), 201).get("order");
    }

    private JsonNode status(String id, String status) throws Exception {
        return call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"" + status + "\"}"), 200);
    }

    private JsonNode tracking(String id, String json, int expected) throws Exception {
        return call(body(auth(put("/api/admin/orders/" + id + "/tracking"), adminToken), json), expected);
    }

    @Test
    void ganLink_donDaXacNhan_chuyenDangGiao_emailVaTraCuuCoLink() throws Exception {
        String to = "vc" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        JsonNode o = order(to, "cod");
        String id = o.get("_id").asText();
        String code = o.get("orderNumber").asText();

        // Đơn chờ xác nhận: chưa gắn được
        tracking(id, "{\"trackingUrl\":\"" + LINK + "\"}", 400);
        status(id, "confirmed");

        JsonNode saved = tracking(id, "{\"trackingUrl\":\"" + LINK + "\",\"trackingNumber\":\"spxvn061234567890\",\"notify\":true}", 200)
                .get("order");
        assertThat(saved.get("orderStatus").asText()).isEqualTo("shipping");
        assertThat(saved.get("trackingUrl").asText()).isEqualTo(LINK);
        assertThat(saved.get("trackingNumber").asText()).isEqualTo("SPXVN061234567890");
        assertThat(jdbc.queryForObject("SELECT tracking_url FROM orders WHERE id = ?", String.class, id)).isEqualTo(LINK);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ? AND to_status = 'shipping'",
                Long.class, id)).isEqualTo(1L);

        publisher.publishBatch();
        verify(email, timeout(5000)).send(eq(to), eq("[MAMAÉ Atelier] Đơn hàng đang được giao " + code), contains(LINK));

        // Tra cứu đơn (khách vãng lai): có link + mã vận đơn
        JsonNode found = call(body(post("/api/orders/track"), "{\"code\":\"" + code + "\",\"phone\":\"0914000002\"}"), 200);
        JsonNode t = found.has("order") ? found.get("order") : found;
        assertThat(t.get("trackingUrl").asText()).isEqualTo(LINK);
        assertThat(t.get("trackingNumber").asText()).isEqualTo("SPXVN061234567890");
    }

    @Test
    void doiLink_donDangGiao_guiLaiEmail_khongNotifyThiKhongGui() throws Exception {
        String to = "vc" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        String id = order(to, "cod").get("_id").asText();
        status(id, "confirmed");
        status(id, "shipping");
        publisher.publishBatch();
        clearInvocations(email);

        // Không tick "gửi email": chỉ lưu
        tracking(id, "{\"trackingUrl\":\"" + LINK + "\"}", 200);
        publisher.publishBatch();
        verify(email, never()).send(eq(to), anyString(), contains(LINK));

        // Tick "gửi email": khách nhận lại email "Đang giao" có link mới
        String link2 = "https://spx.vn/track?SPXVN069999999999";
        tracking(id, "{\"trackingUrl\":\"" + link2 + "\",\"notify\":true}", 200);
        publisher.publishBatch();
        verify(email, timeout(5000)).send(eq(to), contains("Đơn hàng đang được giao"), contains(link2));

        // Gỡ link
        JsonNode cleared = tracking(id, "{\"trackingUrl\":\"\"}", 200).get("order");
        assertThat(cleared.get("trackingUrl").isNull()).isTrue();
    }

    @Test
    void linkSai_biTuChoi() throws Exception {
        String id = order("x@mail.com", "cod").get("_id").asText();
        status(id, "confirmed");
        for (String bad : List.of("http://spx.vn/track?X", "https://spx.vn.evil.com/track", "https://evil.com/?spx.vn",
                "javascript:alert(1)", "https://user@spx.vn/track", "khong-phai-link")) {
            tracking(id, "{\"trackingUrl\":\"" + bad + "\"}", 400);
        }
        tracking(id, "{\"trackingUrl\":\"" + LINK + "\",\"trackingNumber\":\"có dấu cách\"}", 400);
        // Tên miền con của SPX được nhận
        tracking(id, "{\"trackingUrl\":\"https://www.spx.vn/track?SPXVN1\"}", 200);
        assertThat(jdbc.queryForObject("SELECT order_status FROM orders WHERE id = ?", String.class, id)).isEqualTo("confirmed");
    }

    @Test
    void donChuyenKhoanChuaTra_notifyBiChan_linkKhongLuu() throws Exception {
        String id = order("ck@mail.com", "bank_transfer").get("_id").asText();
        status(id, "confirmed");
        tracking(id, "{\"trackingUrl\":\"" + LINK + "\",\"notify\":true}", 400);
        assertThat(jdbc.queryForObject("SELECT tracking_url FROM orders WHERE id = ?", String.class, id)).isNull();
    }

    @Test
    void khongPhaiAdmin_khongGanDuoc() throws Exception {
        String id = order("kh@mail.com", "cod").get("_id").asText();
        call(body(put("/api/admin/orders/" + id + "/tracking"), "{\"trackingUrl\":\"" + LINK + "\"}"), 401);
    }
}
