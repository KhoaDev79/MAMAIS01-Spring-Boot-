package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Vận đơn (SPX mô phỏng): tạo khi đơn chuyển sang "đang giao" — qua nút "Tạo vận đơn", dropdown trạng thái hay tạo hàng
 * loạt đều cùng kết quả; gọi lại không sinh mã mới; đơn bị chặn (chưa xác nhận, chuyển khoản chưa trả) không có mã;
 * khách tra cứu thấy mã.
 */
class ShipmentRegressionTest extends FullAppTestBase {

    private static final String TRACKING = "^SPXVN\\d{12}$";

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;
    private String customerToken;
    private Product product;

    @BeforeEach
    void setUp() throws Exception {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
        customerToken = registerJson("{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();

        Product p = new Product();
        p.setName("Áo Vận Đơn");
        p.setSlug("ao-van-don-" + UUID.randomUUID());
        p.setCategory("TEES");
        p.setPrice(300000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(50);
        p.setVariants(new ArrayList<>(List.of(v)));
        product = products.save(p);
        inventory.syncVariantsFromAdmin(product.getId(), product.getVariants(), "admin");
    }

    private String order(String paymentMethod, String phone) throws Exception {
        String json = """
                {"items":[{"product":"%s","name":"Áo","image":"https://img","price":300000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"khach@mail.com","phone":"%s","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"%s","couponCode":""}""".formatted(product.getId(), phone, paymentMethod);
        return call(auth(body(post("/api/orders"), json), customerToken), 201).get("order").get("_id").asText();
    }

    private JsonNode setStatus(String id, String status, int expected) throws Exception {
        return call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"" + status + "\"}"), expected);
    }

    private JsonNode ship(String id, int expected) throws Exception {
        return call(auth(post("/api/admin/orders/" + id + "/shipment"), adminToken), expected);
    }

    private String dbTracking(String id) {
        return jdbc.queryForObject("SELECT tracking_number FROM orders WHERE id = ?", String.class, id);
    }

    @Test
    void taoVanDon_chuyenDangGiao_goiLaiGiuMa_traCuuThayMa() throws Exception {
        String id = order("cod", "0913000001");
        setStatus(id, "confirmed", 200);

        JsonNode shipped = ship(id, 200).get("order");
        String code = shipped.get("trackingNumber").asText();
        assertThat(code).matches(TRACKING);
        assertThat(shipped.get("orderStatus").asText()).isEqualTo("shipping");
        assertThat(shipped.get("carrier").asText()).isEqualTo("spx");
        assertThat(shipped.get("shippedAt").isNull()).isFalse();
        assertThat(dbTracking(id)).isEqualTo(code);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ? AND note LIKE ?",
                Long.class, id, "%" + code + "%")).as("lịch sử ghi mã vận đơn").isEqualTo(1);

        // Bấm lại → cùng mã, không ghi thêm lịch sử
        assertThat(ship(id, 200).get("order").get("trackingNumber").asText()).isEqualTo(code);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ?", Long.class, id))
                .isEqualTo(3); // tạo đơn, xác nhận, đang giao

        // Khách tra cứu bằng mã đơn + SĐT thấy mã vận đơn
        JsonNode tracked = call(body(post("/api/orders/track"),
                "{\"code\":\"" + id.substring(16) + "\",\"phone\":\"0913000001\"}"), 200).get("order");
        assertThat(tracked.get("trackingNumber").asText()).isEqualTo(code);
        assertThat(tracked.get("carrier").asText()).isEqualTo("spx");

        // Giao xong vẫn giữ mã
        assertThat(setStatus(id, "completed", 200).get("order").get("trackingNumber").asText()).isEqualTo(code);
    }

    @Test
    void doiQuaDropdown_cungSinhMa() throws Exception {
        String id = order("cod", "0913000002");
        setStatus(id, "confirmed", 200);
        assertThat(setStatus(id, "shipping", 200).get("order").get("trackingNumber").asText()).matches(TRACKING);
    }

    @Test
    void donBiChan_khongCoMa() throws Exception {
        // Chưa xác nhận
        String pending = order("cod", "0913000003");
        ship(pending, 400);
        assertThat(dbTracking(pending)).isNull();

        // Chuyển khoản chưa nhận tiền → chưa được giao
        String bank = order("bank_transfer", "0913000004");
        setStatus(bank, "confirmed", 200);
        ship(bank, 400);
        assertThat(dbTracking(bank)).isNull();
        assertThat(jdbc.queryForObject("SELECT order_status FROM orders WHERE id = ?", String.class, bank)).isEqualTo("confirmed");

        // Đơn đã hủy
        String cancelled = order("cod", "0913000005");
        setStatus(cancelled, "cancelled", 200);
        ship(cancelled, 400);
        assertThat(dbTracking(cancelled)).isNull();
    }

    @Test
    void donDangGiaoChuaCoMa_boSungMa_khongDoiTrangThai() throws Exception {
        String id = order("cod", "0913000006");
        setStatus(id, "confirmed", 200);
        // Đơn cũ: đã "đang giao" từ trước khi có tính năng vận đơn
        jdbc.update("UPDATE orders SET order_status = 'shipping' WHERE id = ?", id);
        long history = jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ?", Long.class, id);

        JsonNode o = ship(id, 200).get("order");
        assertThat(o.get("trackingNumber").asText()).matches(TRACKING);
        assertThat(o.get("orderStatus").asText()).isEqualTo("shipping");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ?", Long.class, id))
                .isEqualTo(history);
    }

    @Test
    void hangLoat_donLoiKhongAnhHuongDonKhac() throws Exception {
        String a = order("cod", "0913000007");
        String b = order("cod", "0913000008");
        String notConfirmed = order("cod", "0913000009");
        setStatus(a, "confirmed", 200);
        setStatus(b, "confirmed", 200);

        JsonNode res = call(body(auth(post("/api/admin/orders/shipments"), adminToken),
                "{\"ids\":[\"" + a + "\",\"" + notConfirmed + "\",\"" + b + "\",\"" + a + "\"]}"), 200);
        assertThat(res.get("created").asInt()).isEqualTo(2);
        JsonNode results = res.get("results");
        assertThat(results).as("bỏ đơn trùng").hasSize(3);
        assertThat(results.get(0).get("ok").asBoolean()).isTrue();
        assertThat(results.get(0).get("trackingNumber").asText()).matches(TRACKING);
        assertThat(results.get(1).get("ok").asBoolean()).isFalse();
        assertThat(results.get(1).get("message").asText()).contains("đã xác nhận");
        assertThat(results.get(2).get("ok").asBoolean()).isTrue();
        assertThat(results.get(0).get("trackingNumber").asText()).isNotEqualTo(results.get(2).get("trackingNumber").asText());
        assertThat(dbTracking(notConfirmed)).isNull();

        call(body(auth(post("/api/admin/orders/shipments"), adminToken), "{\"ids\":[]}"), 400);
    }

    @Test
    void khachKhongGoiDuoc() throws Exception {
        String id = order("cod", "0913000010");
        call(auth(post("/api/admin/orders/" + id + "/shipment"), customerToken), 403);
    }
}
