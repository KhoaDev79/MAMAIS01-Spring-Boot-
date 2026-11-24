package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Task 5.6: chống tạo đơn trùng bằng Idempotency-Key (A1) và admin tìm đơn theo mã / SĐT / tên / email / mã giảm giá (#8). */
class IdempotencyAndSearchRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;
    @Autowired OrderStore store;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private Product product(double price, int stock) {
        Product p = new Product();
        p.setName("Áo Chống Trùng");
        p.setSlug("ao-ct-" + UUID.randomUUID());
        p.setPrice(price);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private String customer(String name) throws Exception {
        return registerJson(
                "{\"name\":\"" + name + "\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}").get("token").asText();
    }

    private static String orderJson(Product p, int qty, String phone, String name, String coupon) {
        return """
                {"items":[{"product":"%s","name":"Áo","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"%s","email":"","phone":"%s","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s"}""".formatted(p.getId(), p.getPrice().longValue(), qty, name, phone, coupon);
    }

    private MvcResult place(String token, String json, String key) throws Exception {
        var req = body(post("/api/orders"), json);
        if (token != null) req = auth(req, token);
        if (key != null) req = req.header("Idempotency-Key", key);
        return mvc.perform(req).andReturn();
    }

    private static String key() {
        return UUID.randomUUID().toString().replace("-", "");
    }

    private long ordersOf(String productId) {
        return jdbc.queryForObject("SELECT count(DISTINCT order_id) FROM order_items WHERE product_id = ?", Long.class, productId);
    }

    @Test
    void bamDatHang2Lan_cungKhoa_chi1Don_tru1LanKho_1LuotMa() throws Exception {
        Product p = product(200000, 10);
        String code = "CT" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"isActive\":true,\"perUserLimit\":null}"), 201);
        String token = customer("Khách Trùng");
        String payload = orderJson(p, 2, "0913000001", "Khách Trùng", code);
        String k = key();

        MvcResult first = place(token, payload, k);
        MvcResult again = place(token, payload, k);
        assertThat(first.getResponse().getStatus()).isEqualTo(201);
        assertThat(again.getResponse().getStatus()).as("gửi lại trả đúng kết quả cũ").isEqualTo(201);
        assertThat(first.getResponse().getHeader("Idempotent-Replayed")).isEqualTo("false");
        assertThat(again.getResponse().getHeader("Idempotent-Replayed")).isEqualTo("true");
        String id1 = json.readTree(first.getResponse().getContentAsString()).get("order").get("_id").asText();
        String id2 = json.readTree(again.getResponse().getContentAsString()).get("order").get("_id").asText();
        assertThat(id2).isEqualTo(id1);
        assertThat(ordersOf(p.getId())).isEqualTo(1);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(8);
        assertThat(jdbc.queryForObject("SELECT used_count FROM coupons WHERE code = ?", Integer.class, code)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT order_id FROM idempotency_keys WHERE key = ?", String.class, k)).isEqualTo(id1);

        // Khóa mới = lần đặt mới (khách thực sự muốn mua thêm)
        assertThat(place(token, orderJson(p, 1, "0913000001", "Khách Trùng", ""), key()).getResponse().getStatus()).isEqualTo(201);
        assertThat(ordersOf(p.getId())).isEqualTo(2);
    }

    @Test
    void cungKhoa_noiDungKhac_hoacNguoiKhac_422_khongTaoDon() throws Exception {
        Product p = product(150000, 10);
        String token = customer("Khách A");
        String k = key();
        assertThat(place(token, orderJson(p, 1, "0913000002", "Khách A", ""), k).getResponse().getStatus()).isEqualTo(201);

        MvcResult changed = place(token, orderJson(p, 3, "0913000002", "Khách A", ""), k);
        assertThat(changed.getResponse().getStatus()).isEqualTo(422);
        assertThat(changed.getResponse().getContentAsString()).contains("nội dung khác");
        MvcResult stolen = place(customer("Khách B"), orderJson(p, 1, "0913000002", "Khách A", ""), k);
        assertThat(stolen.getResponse().getStatus()).as("khóa của người khác không xem được đơn của họ").isEqualTo(422);
        assertThat(stolen.getResponse().getContentAsString()).doesNotContain("\"_id\"");
        MvcResult guest = place(null, orderJson(p, 1, "0913000002", "Khách A", ""), k);
        assertThat(guest.getResponse().getStatus()).isEqualTo(422);

        assertThat(ordersOf(p.getId())).isEqualTo(1);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(9);
        assertThat(place(token, orderJson(p, 1, "0913000002", "Khách A", ""), "ngan").getResponse().getStatus())
                .as("khóa sai định dạng").isEqualTo(400);
        assertThat(place(token, orderJson(p, 1, "0913000002", "Khách A", ""), null).getResponse().getStatus())
                .as("không gửi khóa → vẫn đặt được như trước").isEqualTo(201);
    }

    @Test
    void lanDauBiTuChoi_khoaChuaBiTieu_suaGioRoiGuiLaiCungKhoaDuoc() throws Exception {
        Product p = product(120000, 1);
        String token = customer("Khách C");
        String k = key();
        assertThat(place(token, orderJson(p, 2, "0913000003", "Khách C", ""), k).getResponse().getStatus())
                .as("không đủ hàng").isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM idempotency_keys WHERE key = ?", Long.class, k)).isZero();
        assertThat(place(token, orderJson(p, 1, "0913000003", "Khách C", ""), k).getResponse().getStatus()).isEqualTo(201);
    }

    @Test
    void sauRequestCungKhoaGuiDongThoi_chi1Don() throws Exception {
        Product p = product(100000, 20);
        String payload = orderJson(p, 1, "0913000004", "Khách Vãng Lai", "");
        String k = key();
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            List<Callable<MvcResult>> tasks = new ArrayList<>();
            for (int i = 0; i < 6; i++) tasks.add(() -> place(null, payload, k));
            Set<String> ids = new HashSet<>();
            int created = 0;
            for (Future<MvcResult> f : pool.invokeAll(tasks)) {
                MvcResult r = f.get();
                assertThat(r.getResponse().getStatus()).as(r.getResponse().getContentAsString()).isEqualTo(201);
                ids.add(json.readTree(r.getResponse().getContentAsString()).get("order").get("_id").asText());
                if ("false".equals(r.getResponse().getHeader("Idempotent-Replayed"))) created++;
            }
            assertThat(ids).as("mọi request nhận cùng 1 đơn").hasSize(1);
            assertThat(created).as("chỉ 1 request thật sự tạo đơn").isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
        assertThat(ordersOf(p.getId())).isEqualTo(1);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(19);
    }

    @Test
    void khoaHetHan_duocDon() {
        jdbc.update("INSERT INTO idempotency_keys (key, owner, request_hash, expires_at) VALUES (?, 'u', 'h', now() - interval '1 hour')",
                "old-" + key());
        assertThat(store.purgeExpiredIdempotencyKeys()).isGreaterThanOrEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM idempotency_keys WHERE expires_at < now()", Long.class)).isZero();
    }

    @Test
    void adminTimDon_theoMa_maDH_SDT_ten_email_maGiamGia_ketHopTrangThai() throws Exception {
        Product p = product(180000, 10);
        String tag = UUID.randomUUID().toString().substring(0, 6);
        String name = "Phạm Thị Tìm" + tag;
        String phone = "0987" + String.format("%06d", new java.util.Random().nextInt(1_000_000));
        String payload = orderJson(p, 1, phone, name, "").replace("\"email\":\"\"", "\"email\":\"tim" + tag + "@mail.com\"");
        JsonNode o = call(auth(body(post("/api/orders"), payload), customer(name)), 201).get("order");
        String id = o.get("_id").asText();
        String number = jdbc.queryForObject("SELECT order_number FROM orders WHERE id = ?", String.class, id);

        for (String q : List.of("#" + id.substring(16).toUpperCase(), number.toLowerCase(), name.toLowerCase(), "tim" + tag + "@MAIL",
                "+84" + phone.substring(1), phone.substring(phone.length() - 6))) {
            JsonNode found = call(auth(get("/api/admin/orders").param("search", q).param("limit", "100"), adminToken), 200).get("orders");
            assertThat(found).as("tìm theo '" + q + "'").anySatisfy(x -> assertThat(x.get("_id").asText()).isEqualTo(id));
        }
        assertThat(call(auth(get("/api/admin/orders").param("search", name).param("status", "cancelled"), adminToken), 200).get("orders"))
                .as("kết hợp lọc trạng thái").isEmpty();
        // Chữ số nằm trong tên / email KHÔNG được so như SĐT (lỗi cũ: "khách" + 6 số cuối SĐT vẫn ra đơn này)
        assertThat(call(auth(get("/api/admin/orders").param("search", "khach" + phone.substring(phone.length() - 6)).param("limit", "100"),
                adminToken), 200).get("orders"))
                .as("chữ + số không phải SĐT").noneSatisfy(x -> assertThat(x.get("_id").asText()).isEqualTo(id));
        assertThat(call(auth(get("/api/admin/orders").param("search", "%_%"), adminToken), 200).get("orders"))
                .as("ký tự đặc biệt không thành wildcard").isEmpty();
    }
}
