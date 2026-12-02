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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Task 7.3 — admin xem sự kiện lỗi và gửi lại (thay cho chạy SQL tay như sự cố Gmail 14/11): email hết lượt thử →
 * hiện trên trang quản trị kèm lý do → sửa nguyên nhân → bấm gửi lại → email đi thật. Chỉ admin dùng được.
 */
class OutboxAdminRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired OutboxPublisher publisher;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private String placeOrder(String to) throws Exception {
        Product p = new Product();
        p.setName("Áo Gửi Lại");
        p.setSlug("ao-gui-lai-" + UUID.randomUUID());
        p.setPrice(100000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(5);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return call(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":100000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"%s","phone":"0919000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(saved.getId(), to)), 201).get("order").get("_id").asText();
    }

    /**
     * Chạy publisher tới khi các sự kiện của test đạt trạng thái mong muốn. Mỗi lượt chỉ nhận 50 sự kiện cũ nhất,
     * mà các test khác (dùng chung CSDL) cũng để lại sự kiện → 1 lượt có thể chưa tới sự kiện của test này.
     */
    private void publishUntil(String status, long... ids) {
        for (int i = 0; i < 50; i++) {
            publisher.publishBatch();
            boolean done = true;
            for (long id : ids) {
                done &= status.equals(jdbc.queryForObject("SELECT status FROM outbox_events WHERE id = ?", String.class, id));
            }
            if (done) return;
        }
    }

    private long eventId(String orderId) {
        return jdbc.queryForObject("SELECT id FROM outbox_events WHERE aggregate_id = ? AND event_type = 'OrderConfirmationEmail'",
                Long.class, orderId);
    }

    private JsonNode row(long id) throws Exception {
        for (JsonNode e : call(auth(get("/api/admin/outbox"), adminToken), 200).get("events")) {
            if (e.get("id").asLong() == id) return e;
        }
        return null;
    }

    @Test
    void emailHetLuotThu_hienLyDo_adminGuiLai_emailDiThat() throws Exception {
        String to = "gl" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        doThrow(new MailSendException("Authentication failed")).when(email).send(eq(to), anyString(), anyString());
        String orderId = placeOrder(to);
        long id = eventId(orderId);
        publishUntil("FAILED", id);
        jdbc.update("UPDATE outbox_events SET attempts = 10 WHERE id = ?", id); // mô phỏng đã hết 10 lượt tự thử lại

        JsonNode r = row(id);
        assertThat(r).isNotNull();
        assertThat(r.get("label").asText()).isEqualTo("Email xác nhận đơn hàng");
        assertThat(r.get("ref").asText()).isEqualTo("#" + orderId.substring(16).toUpperCase());
        assertThat(r.get("gaveUp").asBoolean()).isTrue();
        assertThat(r.get("lastError").asText()).contains("Authentication failed");

        // Sửa nguyên nhân (mật khẩu email) → gửi lại
        doNothing().when(email).send(eq(to), anyString(), anyString());
        call(auth(post("/api/admin/outbox/" + id + "/retry"), adminToken), 200);
        assertThat(jdbc.queryForObject("SELECT attempts FROM outbox_events WHERE id = ?", Integer.class, id)).isZero();
        publishUntil("DONE", id);
        verify(email, timeout(5000).times(2)).send(eq(to), anyString(), anyString());
        assertThat(jdbc.queryForObject("SELECT status FROM outbox_events WHERE id = ?", String.class, id)).isEqualTo("DONE");
        assertThat(row(id)).as("đã xong → không còn trong danh sách").isNull();
        assertThat(call(auth(post("/api/admin/outbox/" + id + "/retry"), adminToken), 400).get("message").asText())
                .contains("không ở trạng thái lỗi");
    }

    @Test
    void guiLaiTatCa_vaChiAdminDuocDung() throws Exception {
        String to = "all" + UUID.randomUUID().toString().substring(0, 6) + "@mail.com";
        doThrow(new MailSendException("SMTP down")).when(email).send(eq(to), anyString(), anyString());
        long a = eventId(placeOrder(to));
        long b = eventId(placeOrder(to));
        publishUntil("FAILED", a, b);
        doNothing().when(email).send(eq(to), anyString(), anyString());
        assertThat(call(auth(post("/api/admin/outbox/retry-failed"), adminToken), 200).get("requeued").asInt()).isGreaterThanOrEqualTo(2);
        publishUntil("DONE", a, b);
        assertThat(jdbc.queryForList("SELECT status FROM outbox_events WHERE id IN (?, ?)", String.class, a, b)).containsOnly("DONE");

        String customer = registerJson( "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail()
                + "\",\"password\":\"MatKhau#123\"}").get("token").asText();
        assertThat(mvc.perform(auth(get("/api/admin/outbox"), customer)).andReturn().getResponse().getStatus()).isEqualTo(403);
        assertThat(mvc.perform(post("/api/admin/outbox/retry-failed")).andReturn().getResponse().getStatus()).isIn(401, 403);
    }
}
