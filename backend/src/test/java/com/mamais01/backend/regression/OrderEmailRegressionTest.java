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
import org.springframework.mail.MailSendException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 5.7: email đơn hàng đi qua outbox — ghi cùng giao dịch, gửi SAU commit bởi job nền, lỗi máy chủ mail thì thử lại,
 * đơn bị hoàn lại thì không có email.
 */
class OrderEmailRegressionTest extends FullAppTestBase {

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

    private Product product() {
        Product p = new Product();
        p.setName("Áo Email");
        p.setSlug("ao-email-" + UUID.randomUUID());
        p.setPrice(210000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(10);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private static String orderJson(Product p, String email, String paymentMethod) {
        return """
                {"items":[{"product":"%s","name":"Áo","price":210000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"%s","phone":"0914000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"%s","couponCode":""}""".formatted(p.getId(), email, paymentMethod);
    }

    private Map<String, Object> event(String orderId, String type) {
        return jdbc.queryForMap("SELECT status, attempts, last_error FROM outbox_events WHERE aggregate_id = ? AND event_type = ? "
                + "ORDER BY id DESC LIMIT 1", orderId, type);
    }

    private long events(String type) {
        return jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE event_type = ?", Long.class, type);
    }

    @Test
    void datHang_emailGuiSauCommit_quaJobNen() throws Exception {
        String to = "khach" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        JsonNode o = call(body(post("/api/orders"), orderJson(product(), to, "cod")), 201).get("order");
        String id = o.get("_id").asText();
        String code = o.get("orderNumber").asText(); // email dùng mã DH… như website
        assertThat(code).startsWith("DH");

        assertThat(event(id, "OrderConfirmationEmail").get("status")).as("đã ghi sự kiện cùng giao dịch").isIn("PENDING", "PROCESSING", "DONE");
        publisher.publishBatch();
        verify(email, timeout(5000)).send(eq(to), eq("[MAMAÉ Atelier] Xác nhận đơn hàng " + code), contains("Áo Email"));
        verify(email, never()).sendEmail(anyString(), anyString(), anyString()); // không còn gửi trực tiếp
        assertThat(event(id, "OrderConfirmationEmail").get("status")).isEqualTo("DONE");

        // Admin xác nhận → email cập nhật trạng thái cũng qua outbox
        call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"confirmed\"}"), 200);
        publisher.publishBatch();
        verify(email, timeout(5000)).send(eq(to), eq("[MAMAÉ Atelier] Đơn hàng đã được xác nhận " + code), contains("đang chuẩn bị hàng"));
    }

    @Test
    void datHangBiHoan_khongCoEmailMa() throws Exception {
        long before = events("OrderConfirmationEmail");
        call(body(post("/api/orders"), orderJson(product(), "ma@mail.com", "bitcoin")), 400); // lỗi ở bước lưu đơn → hoàn lại
        assertThat(events("OrderConfirmationEmail")).isEqualTo(before);
        publisher.publishBatch();
        verify(email, never()).send(eq("ma@mail.com"), anyString(), anyString());
    }

    @Test
    void mayChuMailLoi_thuLaiSau_khongMatEmail() throws Exception {
        String to = "thulai" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        doThrow(new MailSendException("SMTP tạm lỗi")).when(email).send(eq(to), anyString(), anyString());
        String id = call(body(post("/api/orders"), orderJson(product(), to, "cod")), 201).get("order").get("_id").asText();

        publisher.publishBatch();
        Map<String, Object> failed = event(id, "OrderConfirmationEmail");
        assertThat(failed.get("status")).as("lỗi → chờ thử lại, không mất").isEqualTo("FAILED");
        assertThat((Integer) failed.get("attempts")).isEqualTo(1);
        assertThat((String) failed.get("last_error")).contains("SMTP tạm lỗi");

        // Máy chủ mail hoạt động lại; tới hạn thử lại → gửi được
        doNothing().when(email).send(eq(to), anyString(), anyString());
        jdbc.update("UPDATE outbox_events SET available_at = now() WHERE aggregate_id = ? AND event_type = 'OrderConfirmationEmail'", id);
        publisher.publishBatch();
        verify(email, timeout(5000).times(2)).send(eq(to), anyString(), anyString());
        assertThat(event(id, "OrderConfirmationEmail").get("status")).isEqualTo("DONE");
    }
}
