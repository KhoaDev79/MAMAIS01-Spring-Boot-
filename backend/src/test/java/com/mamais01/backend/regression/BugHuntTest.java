package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.common.outbox.OutboxPublisher;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.GoogleIdentityClient;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * SĂN BUG: mỗi test mô tả HÀNH VI ĐÚNG của một web bán hàng production.
 * Test ĐỎ = bug đã xác nhận. Test XANH = nghi vấn khi đọc code không đúng (loại khỏi danh sách bug).
 * Không sửa code sản phẩm trong file này.
 */
class BugHuntTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;
    @Autowired OutboxPublisher publisher;
    @Autowired org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;

    private String adminId;
    private String adminToken;

    @BeforeEach
    void admin() {
        adminId = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(adminId, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(adminId);
    }

    // ------------------------------------------------------------------ helpers

    private Product product(double price, int stock) {
        Product p = new Product();
        p.setName("Áo Săn Bug");
        p.setSlug("ao-bughunt-" + UUID.randomUUID());
        p.setCategory("TEES");
        p.setPrice(price);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private JsonNode register(String mail, String password) throws Exception {
        return registerJson(
                "{\"name\":\"Khách\",\"email\":\"" + mail + "\",\"password\":\"" + password + "\"}");
    }

    private String customer() throws Exception {
        return register(uniqueEmail(), "MatKhau#123").get("token").asText();
    }

    private static String phone() {
        return "09" + String.format("%08d", ThreadLocalRandom.current().nextInt(100_000_000));
    }

    private static String orderJson(Product p, int qty, String phone, String coupon) {
        return orderJson(p, qty, "Khách", phone, "1 Lê Lợi", "khach@mail.com", "", coupon, "cod");
    }

    private static String orderJson(Product p, int qty, String name, String phone, String street, String mail, String note,
                                    String coupon, String pay) {
        return """
                {"items":[{"product":"%s","name":"Áo","image":"https://img","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"%s","email":"%s","phone":"%s","street":"%s","ward":"P1","province":"HCM","note":"%s"},
                 "paymentMethod":"%s","couponCode":"%s"}"""
                .formatted(p.getId(), p.getPrice().longValue(), qty, name, mail, phone, street, note, pay, coupon);
    }

    private int status(MockHttpServletRequestBuilder req) throws Exception {
        return mvc.perform(req).andReturn().getResponse().getStatus();
    }

    private JsonNode placeGuest(Product p) throws Exception {
        return call(body(post("/api/orders"), orderJson(p, 1, phone(), "")), 201).get("order");
    }

    private JsonNode setStatus(String id, String json, int expected) throws Exception {
        return call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), json), expected);
    }

    private List<MvcResult> concurrently(List<MockHttpServletRequestBuilder> requests) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(requests.size());
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Future<MvcResult>> futures = new ArrayList<>();
            for (var r : requests) futures.add(pool.submit(() -> { go.await(); return mvc.perform(r).andReturn(); }));
            go.countDown();
            List<MvcResult> out = new ArrayList<>();
            for (var f : futures) out.add(f.get(60, TimeUnit.SECONDS));
            return out;
        } finally {
            pool.shutdownNow();
        }
    }

    private static List<Integer> codes(List<MvcResult> r) {
        return r.stream().map(x -> x.getResponse().getStatus()).sorted().toList();
    }

    // ================================================================== 1. Phân quyền

    @Test
    @DisplayName("B01 user thường KHÔNG được tạo sản phẩm")
    void b01_userThuong_khongDuocTaoSanPham() throws Exception {
        int s = status(body(auth(post("/api/products"), customer()),
                "{\"name\":\"Hack\",\"price\":1,\"category\":\"TEES\",\"variants\":[{\"size\":\"M\",\"stock\":1}]}"));
        assertThat(s).as("POST /api/products bằng token khách").isIn(401, 403);
    }

    @Test
    @DisplayName("B02 user thường KHÔNG được sửa giá sản phẩm")
    void b02_userThuong_khongDuocSuaSanPham() throws Exception {
        Product p = product(300000, 5);
        int s = status(body(auth(put("/api/products/" + p.getId()), customer()), "{\"price\":1000}"));
        assertThat(s).as("PUT /api/products/{id} bằng token khách").isIn(401, 403);
    }

    @Test
    @DisplayName("B03 user thường KHÔNG được xóa sản phẩm")
    void b03_userThuong_khongDuocXoaSanPham() throws Exception {
        Product p = product(300000, 5);
        int s = status(auth(delete("/api/products/" + p.getId()), customer()));
        assertThat(s).as("DELETE /api/products/{id} bằng token khách").isIn(401, 403);
    }

    @Test
    @DisplayName("B04 user thường KHÔNG được tạo/sửa bộ sưu tập")
    void b04_userThuong_khongDuocTaoBoSuuTap() throws Exception {
        int s = status(body(auth(post("/api/collections"), customer()),
                "{\"title\":\"Hack\",\"imageUrl\":\"https://img\",\"isActive\":true}"));
        assertThat(s).as("POST /api/collections bằng token khách").isIn(401, 403);
    }

    @Test
    @DisplayName("B05 khách ẩn danh KHÔNG thấy sản phẩm đã ẩn qua ?admin=true")
    void b05_anDanh_khongThaySanPhamAn() throws Exception {
        Product p = product(300000, 5);
        p.setActive(false);
        products.save(p);
        String bodyText = mvc.perform(get("/api/products").param("admin", "true").param("limit", "100"))
                .andReturn().getResponse().getContentAsString();
        assertThat(bodyText).as("sản phẩm inactive lộ ra cho khách ẩn danh").doesNotContain(p.getId());
    }

    @Test
    @DisplayName("B06 request không token vào API cần đăng nhập trả 401 (không phải 403)")
    void b06_khongToken_tra401() throws Exception {
        assertThat(status(get("/api/orders/my"))).isEqualTo(401);
    }

    // ================================================================== 2. Đơn khách vãng lai

    @Test
    @DisplayName("B07 khách ẩn danh KHÔNG gắn được đơn vào tài khoản người khác")
    void b07_guest_khongGanDonVaoUserKhac() throws Exception {
        String victimToken = customer();
        String victimId = call(auth(get("/api/auth/me"), victimToken), 200).get("user").get("_id").asText();
        Product p = product(100000, 5);
        String json = orderJson(p, 1, phone(), "").replaceFirst("\\{", "{\"user\":\"" + victimId + "\",");
        int s = status(body(post("/api/orders"), json));
        JsonNode mine = call(auth(get("/api/orders/my"), victimToken), 200).get("orders");
        assertThat(mine).as("đơn ẩn danh (HTTP " + s + ") xuất hiện trong 'đơn của tôi' của nạn nhân").isEmpty();
    }

    @Test
    @DisplayName("B08 đơn thiếu họ tên / SĐT / địa chỉ bị từ chối")
    void b08_donThieuThongTinGiaoHang_biTuChoi() throws Exception {
        Product p = product(100000, 5);
        int s = status(body(post("/api/orders"), orderJson(p, 1, "", "", "", "", "", "", "cod")));
        assertThat(s).as("đơn không tên/SĐT/địa chỉ").isEqualTo(400);
    }

    @Test
    @DisplayName("B09 SĐT không hợp lệ ('abc') bị từ chối")
    void b09_sdtKhongHopLe_biTuChoi() throws Exception {
        Product p = product(100000, 5);
        int s = status(body(post("/api/orders"), orderJson(p, 1, "Khách", "abc", "1 Lê Lợi", "", "", "", "cod")));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B10 email sai định dạng bị từ chối")
    void b10_emailKhongHopLe_biTuChoi() throws Exception {
        Product p = product(100000, 5);
        int s = status(body(post("/api/orders"), orderJson(p, 1, "Khách", phone(), "1 Lê Lợi", "khong-phai-email", "", "", "cod")));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B11 số lượng <= 0 bị từ chối")
    void b11_soLuongAm_biTuChoi() throws Exception {
        Product p = product(100000, 5);
        assertThat(status(body(post("/api/orders"), orderJson(p, 0, phone(), "")))).isEqualTo(400);
        assertThat(status(body(post("/api/orders"), orderJson(p, -3, phone(), "")))).isEqualTo(400);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(5);
    }

    @Test
    @DisplayName("B12 khách tra cứu được đơn khi SĐT lưu có dấu cách")
    void b12_traCuu_sdtCoDauCach() throws Exception {
        Product p = product(100000, 5);
        String raw = "0912 " + String.format("%03d", ThreadLocalRandom.current().nextInt(1000)) + " "
                + String.format("%03d", ThreadLocalRandom.current().nextInt(1000));
        JsonNode o = call(body(post("/api/orders"), orderJson(p, 1, raw, "")), 201).get("order");
        String code = o.get("orderNumber").asText();
        int s = status(body(post("/api/orders/track"), "{\"code\":\"" + code + "\",\"phone\":\"" + raw.replace(" ", "") + "\"}"));
        assertThat(s).as("tra đơn bằng SĐT viết liền").isEqualTo(200);
    }

    @Test
    @DisplayName("B16 cùng Idempotency-Key nhưng đổi email → không được trả lại đơn cũ")
    void b16_idempotency_doiEmail() throws Exception {
        Product p = product(100000, 5);
        String key = UUID.randomUUID().toString().replace("-", "");
        String ph = phone();
        JsonNode first = call(body(post("/api/orders"), orderJson(p, 1, "Khách", ph, "1 Lê Lợi", "a@mail.com", "", "", "cod"))
                .header("Idempotency-Key", key), 201).get("order");
        MvcResult r = mvc.perform(body(post("/api/orders"), orderJson(p, 1, "Khách", ph, "1 Lê Lợi", "b@mail.com", "", "", "cod"))
                .header("Idempotency-Key", key)).andReturn();
        String second = r.getResponse().getContentAsString();
        boolean replayedOld = r.getResponse().getStatus() < 300 && second.contains(first.get("_id").asText());
        assertThat(replayedOld).as("khóa cũ + email mới lại trả đơn gửi về a@mail.com").isFalse();
    }

    // ================================================================== 3. Email

    @Test
    @DisplayName("B17 nội dung khách nhập (ghi chú, tên) được escape trong email xác nhận")
    void b17_emailXacNhan_escapeHtml() throws Exception {
        Product p = product(100000, 5);
        String to = uniqueEmail();
        clearInvocations(email);
        call(body(post("/api/orders"), orderJson(p, 1, "<b>X</b>", phone(), "1 Lê Lợi", to,
                "<a href=\\\"https://evil.example\\\">Nhan qua</a>", "", "cod")), 201);
        while (publisher.publishBatch() > 0) { /* hết outbox */ }
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(email, timeout(5000).atLeastOnce()).send(eq(to), anyString(), html.capture());
        assertThat(html.getValue()).as("HTML khách nhập được chèn thẳng vào email của shop")
                .doesNotContain("<a href=\"https://evil.example\"").doesNotContain("<b>X</b>");
    }

    // ================================================================== 4. Kho

    @Test
    @DisplayName("B18 admin lưu form sản phẩm cũ (chỉ đổi giá) KHÔNG được ghi đè tồn kho đã bán")
    void b18_adminSuaGia_khongGhiDeTonKho() throws Exception {
        JsonNode created = call(body(auth(post("/api/products"), adminToken), """
                {"name":"Áo Kho %s","price":200000,"description":"x","category":"TEES","variants":[{"size":"M","stock":10}]}"""
                .formatted(UUID.randomUUID().toString().substring(0, 6))), 201).get("product");
        String id = created.get("_id").asText();
        Product p = products.findById(id).orElseThrow();
        // khách mua 3 cái trong lúc admin đang mở form (form vẫn hiện stock 10)
        call(body(post("/api/orders"), orderJson(p, 3, phone(), "")), 201);
        assertThat(inventory.getStock(id, "M")).isEqualTo(7);
        call(body(auth(put("/api/products/" + id), adminToken),
                "{\"price\":210000,\"variants\":[{\"size\":\"M\",\"stock\":10,\"baseStock\":10}]}"), 200);
        assertThat(inventory.getStock(id, "M")).as("tồn kho sau khi admin lưu form cũ (đã bán 3)").isEqualTo(7);
        // admin nhập thêm hàng trên form cũ (10 → 15, tức +5) → cộng vào tồn kho hiện tại
        call(body(auth(put("/api/products/" + id), adminToken),
                "{\"variants\":[{\"size\":\"M\",\"stock\":15,\"baseStock\":10}]}"), 200);
        assertThat(inventory.getStock(id, "M")).isEqualTo(12);
    }

    @Test
    @DisplayName("B19 hai đơn mua chéo thứ tự (X,Y) và (Y,X) đồng thời không lỗi 500 (deadlock)")
    void b19_haiDonCheoThuTu_khongDeadlock() throws Exception {
        List<Integer> all = new ArrayList<>();
        for (int round = 0; round < 5; round++) {
            Product x = product(100000, 100), y = product(100000, 100);
            String xy = """
                    {"items":[{"product":"%1$s","name":"X","price":100000,"size":"M","qty":1},{"product":"%2$s","name":"Y","price":100000,"size":"M","qty":1}],
                     "shippingInfo":{"fullName":"K","email":"","phone":"%3$s","street":"1","ward":"P1","province":"HCM"},"paymentMethod":"cod","couponCode":""}""";
            List<MockHttpServletRequestBuilder> reqs = new ArrayList<>();
            for (int i = 0; i < 6; i++) {
                reqs.add(body(post("/api/orders"), i % 2 == 0 ? xy.formatted(x.getId(), y.getId(), phone()) : xy.formatted(y.getId(), x.getId(), phone())));
            }
            all.addAll(codes(concurrently(reqs)));
        }
        assertThat(all).as("mã HTTP của 30 đơn chéo thứ tự").doesNotContain(500);
    }

    // ================================================================== 5. Trạng thái đơn / thanh toán

    @Test
    @DisplayName("B20 không được đánh dấu 'đã thanh toán' cho đơn đã hủy")
    void b20_donDaHuy_khongDuocDanhDauPaid() throws Exception {
        JsonNode o = placeGuest(product(100000, 5));
        String id = o.get("_id").asText();
        setStatus(id, "{\"orderStatus\":\"cancelled\"}", 200);
        int s = status(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"paymentStatus\":\"paid\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B21 không được 'hoàn tiền' đơn chưa từng thanh toán")
    void b21_donChuaThanhToan_khongDuocRefund() throws Exception {
        JsonNode o = placeGuest(product(100000, 5));
        String id = o.get("_id").asText();
        int s = status(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"paymentStatus\":\"refunded\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B22 đơn chuyển khoản chưa nhận tiền không được chuyển sang 'đang giao'")
    void b22_chuyenKhoanChuaTra_khongDuocGiao() throws Exception {
        Product p = product(100000, 5);
        String id = call(body(post("/api/orders"), orderJson(p, 1, "K", phone(), "1", "", "", "", "bank_transfer")), 201)
                .get("order").get("_id").asText();
        setStatus(id, "{\"orderStatus\":\"confirmed\"}", 200);
        int s = status(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"shipping\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B23 hủy đơn đã thanh toán → trạng thái thanh toán chuyển 'cần hoàn tiền'/'refunded'")
    void b23_huyDonDaThanhToan_danhDauHoanTien() throws Exception {
        Product p = product(100000, 5);
        String id = call(body(post("/api/orders"), orderJson(p, 1, "K", phone(), "1", "", "", "", "bank_transfer")), 201)
                .get("order").get("_id").asText();
        setStatus(id, "{\"paymentStatus\":\"paid\"}", 200);
        // hủy mà không hoàn tiền → bị từ chối; hủy kèm hoàn tiền → được
        setStatus(id, "{\"orderStatus\":\"cancelled\"}", 400);
        JsonNode o = setStatus(id, "{\"orderStatus\":\"cancelled\",\"paymentStatus\":\"refunded\"}", 200).get("order");
        assertThat(o.get("paymentStatus").asText()).as("đơn đã hủy mà vẫn 'paid', không ai biết phải hoàn tiền").isNotEqualTo("paid");
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(5);
    }

    @Test
    @DisplayName("B24 hoàn tiền đơn đã giao xong (trả hàng) thì hàng được nhập lại kho")
    void b24_traHang_nhapLaiKho() throws Exception {
        Product p = product(100000, 5);
        String id = placeGuest(p).get("_id").asText();
        for (String s : List.of("confirmed", "shipping", "completed")) setStatus(id, "{\"orderStatus\":\"" + s + "\"}", 200);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(4);
        status(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"paymentStatus\":\"refunded\"}"));
        assertThat(inventory.getStock(p.getId(), "M")).as("trả hàng/hoàn tiền nhưng kho không cộng lại").isEqualTo(5);
    }

    // ================================================================== 6. Mã giảm giá

    @Test
    @DisplayName("B25 mã 'mỗi khách 1 lần': tài khoản đã dùng thì đặt như khách vãng lai cũng không dùng lại được")
    void b25_coupon_userDaDung_khongDungLaiNhuGuest() throws Exception {
        String code = "BH" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":30000,\"isActive\":true}"), 201);
        Product p = product(200000, 10);
        String ph = phone();
        call(auth(body(post("/api/orders"), orderJson(p, 1, ph, code)), customer()), 201);
        int s = status(body(post("/api/orders"), orderJson(p, 1, ph, code)));
        assertThat(s).as("cùng SĐT, lần 2 đặt ẩn danh vẫn được giảm").isEqualTo(400);
    }

    @Test
    @DisplayName("B26 kiểm tra mã không phân biệt 'không tồn tại' và 'hết hạn' (chống dò mã)")
    void b26_coupon_khongLoThongTin() throws Exception {
        String expired = "BH" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + expired + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"isActive\":true,"
                        + "\"expiresAt\":\"2020-01-01T00:00:00Z\"}"), 201);
        String a = mvc.perform(body(post("/api/coupons/validate"), "{\"code\":\"" + expired + "\",\"orderTotal\":500000}"))
                .andReturn().getResponse().getContentAsString();
        String b = mvc.perform(body(post("/api/coupons/validate"), "{\"code\":\"KHONGCO999\",\"orderTotal\":500000}"))
                .andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(a).path("message").asText()).isEqualTo(json.readTree(b).path("message").asText());
    }

    // ================================================================== 7. Tài khoản

    @Test
    @DisplayName("B27a kẻ gian đăng ký bằng email người khác (không có mã email) → không có tài khoản nào được tạo")
    void b27a_dangKyEmailNguoiKhac_khongTaoTaiKhoan() throws Exception {
        String mail = uniqueEmail();
        call(body(post("/api/auth/register"), "{\"name\":\"Kẻ gian\",\"email\":\"" + mail + "\",\"password\":\"KeGian#123\"}"), 202);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE email = ?", Long.class, mail)).isZero();
        assertThat(status(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"KeGian#123\"}"))).isEqualTo(401);
        // chủ email đăng nhập bằng mã thường → mật khẩu tạm của kẻ gian bị bỏ, tài khoản không có mật khẩu đó
        jdbc.update("DELETE FROM login_codes WHERE email = ?", mail);
        baseRedis.delete(baseRedis.keys("rl2:login-code-email:*" + mail)); // bỏ thời gian chờ 60 giây gửi lại mã
        call(body(post("/api/auth/email-code"), "{\"email\":\"" + mail + "\"}"), 200);
        assertThat(jdbc.queryForObject("SELECT password_hash IS NULL FROM login_codes WHERE email = ?", Boolean.class, mail)).isTrue();
    }

    @Test
    @DisplayName("B27b tài khoản mật khẩu cũ chưa xác minh email: chủ email đăng nhập Google → mật khẩu + phiên cũ bị thu hồi")
    void b27b_taiKhoanCuChuaXacMinh_googleThuHoiMatKhau() throws Exception {
        String mail = uniqueEmail();
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Kẻ gian", mail, passwordEncoder.encode("KeGian#123"), "user", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        String attackerToken = call(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"KeGian#123\"}"), 200)
                .get("token").asText();
        Thread.sleep(1100); // iat của JWT tính theo giây: nạn nhân login ở giây sau
        when(google.fetchProfile(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("g-" + mail, mail, "Nạn nhân", ""));
        call(body(post("/api/auth/google"), "{\"credential\":\"tok\"}"), 200);
        int login = status(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"KeGian#123\"}"));
        int oldToken = status(auth(get("/api/auth/me"), attackerToken));
        assertThat(login).as("kẻ gian vẫn login được bằng mật khẩu đã đặt").isNotEqualTo(200);
        assertThat(oldToken).as("JWT cũ của kẻ gian vẫn dùng được").isNotEqualTo(200);
    }

    @Test
    @DisplayName("B27c tài khoản đăng ký đã xác minh email: đăng nhập Google vẫn giữ mật khẩu của chủ tài khoản")
    void b27c_taiKhoanDaXacMinh_googleGiuMatKhau() throws Exception {
        String mail = uniqueEmail();
        register(mail, "MatKhau#123");
        when(google.fetchProfile(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("g-" + mail, mail, "Chủ", ""));
        call(body(post("/api/auth/google"), "{\"credential\":\"tok\"}"), 200);
        assertThat(status(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"MatKhau#123\"}"))).isEqualTo(200);
    }

    @Test
    @DisplayName("B38 tài khoản đã liên kết Google A: tài khoản Google B cùng email không đăng nhập thay được")
    void b38_googleKhacSub_cungEmail_biTuChoi() throws Exception {
        String mail = uniqueEmail();
        when(google.fetchProfile(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("sub-A-" + mail, mail, "Chủ", ""));
        call(body(post("/api/auth/google"), "{\"credential\":\"a\"}"), 200);
        when(google.fetchProfile(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("sub-B-" + mail, mail, "Người khác", ""));
        call(body(post("/api/auth/google"), "{\"credential\":\"b\"}"), 401);
        // Body kiểu cũ (access token) không còn được nhận
        call(body(post("/api/auth/google"), "{\"accessToken\":\"x\"}"), 400);
    }

    @Test
    @DisplayName("B28 đổi mật khẩu → JWT cũ hết hiệu lực")
    void b28_doiMatKhau_thuHoiTokenCu() throws Exception {
        String mail = uniqueEmail();
        String token = register(mail, "MatKhau#123").get("token").asText();
        Thread.sleep(1100); // iat theo giây
        call(body(auth(put("/api/auth/change-password"), token),
                "{\"currentPassword\":\"MatKhau#123\",\"newPassword\":\"MatKhauMoi#456\"}"), 200);
        assertThat(status(auth(get("/api/auth/me"), token))).isIn(401, 403);
    }

    @Test
    @DisplayName("B28b đổi mật khẩu → token cũ hết hiệu lực NGAY, kể cả cấp cùng giây; token mới vẫn dùng được")
    void b28b_doiMatKhau_tokenCungGiay_biThuHoi() throws Exception {
        String mail = uniqueEmail();
        register(mail, "MatKhau#123");
        for (int i = 0; i < 5; i++) { // lặp vài lần để chắc chắn rơi vào trường hợp cùng giây
            String pw = i % 2 == 0 ? "MatKhau#123" : "MatKhauMoi#456";
            String next = i % 2 == 0 ? "MatKhauMoi#456" : "MatKhau#123";
            String old = call(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"" + pw + "\"}"), 200)
                    .get("token").asText();
            String fresh = call(body(auth(put("/api/auth/change-password"), old),
                    "{\"currentPassword\":\"" + pw + "\",\"newPassword\":\"" + next + "\"}"), 200).get("token").asText();
            assertThat(status(auth(get("/api/auth/me"), old))).as("token cũ (lần " + i + ")").isEqualTo(401);
            assertThat(status(auth(get("/api/auth/me"), fresh))).as("token mới (lần " + i + ")").isEqualTo(200);
        }
    }

    @Test
    @DisplayName("B29 đăng ký không cho biết email đã có tài khoản (chống dò email)")
    void b29_dangKy_khongLoEmailDaTonTai() throws Exception {
        String mail = uniqueEmail();
        register(mail, "MatKhau#123");
        MvcResult dup = mvc.perform(body(post("/api/auth/register"),
                "{\"name\":\"X\",\"email\":\"" + mail + "\",\"password\":\"MatKhau#123\"}")).andReturn();
        MvcResult fresh = mvc.perform(body(post("/api/auth/register"),
                "{\"name\":\"X\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")).andReturn();
        assertThat(dup.getResponse().getStatus()).isEqualTo(fresh.getResponse().getStatus());
        assertThat(dup.getResponse().getContentAsString()).as("email đã có / chưa có tài khoản: phản hồi giống hệt")
                .isEqualTo(fresh.getResponse().getContentAsString());
    }

    @Test
    @DisplayName("B30 /email-code/check không trả về email có tồn tại hay không")
    void b30_emailCodeCheck_khongLoTonTai() throws Exception {
        String mail = uniqueEmail();
        register(mail, "MatKhau#123");
        MvcResult ra = mvc.perform(body(post("/api/auth/email-code/check"), "{\"email\":\"" + mail + "\"}")).andReturn();
        MvcResult rb = mvc.perform(body(post("/api/auth/email-code/check"), "{\"email\":\"" + uniqueEmail() + "\"}")).andReturn();
        assertThat(ra.getResponse().getStatus()).as("phải là phản hồi thật, không phải bị chặn 429").isEqualTo(200);
        String a = ra.getResponse().getContentAsString();
        String b = rb.getResponse().getContentAsString();
        assertThat(a).as("cùng phản hồi cho email có / không có tài khoản").isEqualTo(b);
    }

    @Test
    @DisplayName("B31 mật khẩu quá yếu ('123456') bị từ chối khi đăng ký")
    void b31_matKhauYeu_biTuChoi() throws Exception {
        int s = status(body(post("/api/auth/register"), "{\"name\":\"X\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"123456\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B32 avatar 'javascript:' bị từ chối")
    void b32_avatarJavascript_biTuChoi() throws Exception {
        int s = status(body(auth(put("/api/auth/me"), customer()), "{\"avatar\":\"javascript:alert(1)\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B33 admin không tự hạ quyền admin cuối cùng của mình")
    void b33_adminTuHaQuyen_biChan() throws Exception {
        int s = status(body(auth(put("/api/auth/users/" + adminId + "/role"), adminToken), "{\"role\":\"user\"}"));
        assertThat(s).isEqualTo(400);
    }

    @Test
    @DisplayName("B34 dò mật khẩu song song không vượt quá 5 lần thử")
    void b34_doMatKhauSongSong_khongVuotGioiHan() throws Exception {
        String mail = uniqueEmail();
        register(mail, "MatKhau#123");
        List<MockHttpServletRequestBuilder> reqs = new ArrayList<>();
        for (int i = 0; i < 30; i++) reqs.add(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"sai" + i + "\"}"));
        long tried = codes(concurrently(reqs)).stream().filter(c -> c == 401).count();
        assertThat(tried).as("số lần mật khẩu thực sự được kiểm tra (401) trong 30 request song song").isLessThanOrEqualTo(5);
    }


    // ================================================================== 8. Cache

    @Test
    @DisplayName("B36 sau khi đặt hết hàng, trang sản phẩm không còn hiện còn hàng")
    void b36_cacheTonKho_capNhatSauDatHang() throws Exception {
        Product p = product(100000, 1);
        mvc.perform(get("/api/products/" + p.getId())).andReturn(); // làm nóng cache
        call(body(post("/api/orders"), orderJson(p, 1, phone(), "")), 201);
        while (publisher.publishBatch() > 0) { /* đồng bộ */ }
        JsonNode prod = json.readTree(mvc.perform(get("/api/products/" + p.getId())).andReturn().getResponse().getContentAsString());
        JsonNode variants = prod.has("product") ? prod.get("product").get("variants") : prod.get("variants");
        assertThat(variants.get(0).get("stock").asInt()).isZero();
    }
}
