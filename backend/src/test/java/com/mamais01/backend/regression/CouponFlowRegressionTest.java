package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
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

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 3.4 — Hồi quy mọi kịch bản mã giảm giá trên CẢ ỨNG DỤNG (HTTP thật như frontend):
 * admin tạo / sửa / tắt / xóa mã → khách kiểm tra mã → đặt hàng (đơn + lượt mã cùng ở PostgreSQL) → hủy đơn → hoàn lượt.
 * Sau mỗi bước kiểm tra tiền, tồn kho, số lượt và JSON trả về.
 */
class CouponFlowRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired com.mamais01.backend.inventory.service.InventoryService inventory;
    @Autowired OrderStore orders;

    private static final Set<String> ADMIN_COUPON_KEYS = Set.of("_id", "active", "code", "createdAt", "description", "discountType",
            "discountValue", "expiresAt", "isActive", "maxDiscount", "maxUses", "minOrderValue", "perUserLimit", "updatedAt",
            "usedBy", "usedCount");

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    // ------------------------------------------------------------------ hàm phụ

    private static String code() {
        return "RG" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
    }

    private Product product(double price, int stock) {
        Product p = new Product();
        p.setName("Áo Hồi Quy Mã");
        p.setSlug("ao-hq-" + UUID.randomUUID());
        p.setPrice(price);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin"); // tồn kho gốc ở PostgreSQL như khi admin tạo
        return saved;
    }

    private int stock(Product p) {
        return inventory.getStock(p.getId(), "M"); // PostgreSQL là nguồn gốc tồn kho
    }

    private JsonNode createCoupon(String jsonBody) throws Exception {
        return call(body(auth(post("/api/admin/coupons"), adminToken), jsonBody), 201).get("coupon");
    }

    private JsonNode adminCoupon(String id) throws Exception {
        for (JsonNode c : call(auth(get("/api/admin/coupons"), adminToken), 200).get("coupons")) {
            if (c.get("_id").asText().equals(id)) return c;
        }
        throw new AssertionError("không thấy mã " + id);
    }

    private String customer() throws Exception {
        return registerJson(
                "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}").get("token").asText();
    }

    private static String orderJson(Product p, int qty, String phone, String coupon) {
        return """
                {"items":[{"product":"%s","name":"Áo","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"Khách","phone":"%s","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s"}""".formatted(p.getId(), p.getPrice().longValue(), qty, phone, coupon);
    }

    private JsonNode order(String token, String jsonBody, int expected) throws Exception {
        var req = body(post("/api/orders"), jsonBody);
        JsonNode res = call(token == null ? req : auth(req, token), expected);
        return expected == 201 ? res.get("order") : res;
    }

    private JsonNode validate(String token, String code, double total, int expected) throws Exception {
        var req = body(post("/api/coupons/validate"), "{\"code\":\"" + code + "\",\"orderTotal\":" + total + "}");
        return call(token == null ? req : auth(req, token), expected);
    }

    // ------------------------------------------------------------------ kịch bản

    @Test
    void adminTaoMa_khachKiemTra_datHang_giamDungTien_moiKhach1Lan() throws Exception {
        String code = code();
        JsonNode c = createCoupon("{\"code\":\"" + code.toLowerCase() + "\",\"description\":\"Giảm 20%\",\"discountType\":\"percent\","
                + "\"discountValue\":20,\"minOrderValue\":300000,\"maxDiscount\":50000,\"maxUses\":100,\"isActive\":true}");
        assertThat(keys(c)).isEqualTo(ADMIN_COUPON_KEYS);
        assertThat(c.get("code").asText()).as("mã lưu in hoa").isEqualTo(code);
        assertThat(c.get("perUserLimit").asInt()).as("C1 mặc định").isEqualTo(1);

        Product p = product(200000, 10);
        String token = customer();

        assertThat(validate(token, code, 200000, 400).get("message").asText()).isEqualTo("Đơn hàng cần tối thiểu 300.000đ (tiền hàng) để dùng mã này");
        JsonNode ok = validate(token, code, 400000, 200);
        assertThat(keys(ok)).containsExactlyInAnyOrder("success", "coupon", "discountAmount");
        assertThat(ok.get("discountAmount").asLong()).as("20% của 400k = 80k, trần 50k").isEqualTo(50000);

        // Đặt 2 cái (400.000đ) với mã viết thường
        JsonNode o = order(token, orderJson(p, 2, "0911000001", code.toLowerCase()), 201);
        assertThat(o.get("couponCode").asText()).isEqualTo(code);
        assertThat(o.get("discountAmount").asDouble()).isEqualTo(50000.0);
        assertThat(o.get("totalPrice").asDouble()).isEqualTo(400000.0 - 50000.0);
        assertThat(stock(p)).isEqualTo(8);
        assertThat(adminCoupon(c.get("_id").asText()).get("usedCount").asInt()).isEqualTo(1);

        // Dùng lại: kiểm tra mã và đặt hàng đều bị chặn, đơn không được tạo, kho không đổi
        assertThat(validate(token, code, 400000, 400).get("message").asText()).isEqualTo("Bạn đã sử dụng mã giảm giá này rồi");
        assertThat(order(token, orderJson(p, 2, "0911000001", code), 400).get("message").asText())
                .isEqualTo("Bạn đã sử dụng mã giảm giá này rồi");
        assertThat(stock(p)).isEqualTo(8);
        assertThat(call(auth(get("/api/orders/my"), token), 200).get("orders")).hasSize(1);
    }

    @Test
    void khachVangLai_theoSoDienThoai_vietKhacNhauVanLaMotNguoi() throws Exception {
        String code = code();
        createCoupon("{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":30000,\"isActive\":true}");
        Product p = product(150000, 10);

        JsonNode o = order(null, orderJson(p, 1, "0912 345 678", code), 201);
        assertThat(o.get("discountAmount").asDouble()).isEqualTo(30000.0);
        assertThat(order(null, orderJson(p, 1, "+84912345678", code), 400).get("message").asText()).contains("đã sử dụng");
        assertThat(order(null, orderJson(p, 1, "0987654321", code), 201).get("discountAmount").asDouble()).as("SĐT khác").isEqualTo(30000.0);
    }

    @Test
    void hetLuot_maHetHan_maDaTat_maKhongTonTai_deuTuChoiDonVaKhongTruKho() throws Exception {
        Product p = product(200000, 10);

        String limited = code();
        createCoupon("{\"code\":\"" + limited + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"maxUses\":1,\"isActive\":true}");
        order(customer(), orderJson(p, 1, "0911000002", limited), 201);
        assertThat(order(customer(), orderJson(p, 1, "0911000003", limited), 400).get("message").asText()).isEqualTo("Mã giảm giá không hợp lệ hoặc đã hết hạn");

        String expired = code();
        createCoupon("{\"code\":\"" + expired + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"isActive\":true,"
                + "\"expiresAt\":\"" + Instant.now().minus(1, ChronoUnit.HOURS) + "\"}");
        assertThat(order(customer(), orderJson(p, 1, "0911000004", expired), 400).get("message").asText()).isEqualTo("Mã giảm giá không hợp lệ hoặc đã hết hạn");

        String off = code();
        JsonNode offCoupon = createCoupon("{\"code\":\"" + off + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"isActive\":true}");
        call(auth(put("/api/admin/coupons/" + offCoupon.get("_id").asText() + "/toggle"), adminToken), 200);
        assertThat(order(customer(), orderJson(p, 1, "0911000005", off), 400).get("message").asText()).isEqualTo("Mã giảm giá không hợp lệ hoặc đã hết hạn");
        order(customer(), orderJson(p, 1, "0911000006", "KHONGTONTAI"), 400);

        assertThat(stock(p)).as("chỉ đơn hợp lệ đầu tiên trừ kho").isEqualTo(9);
    }

    @Test
    void maCoDinhLonHonTienHang_chiGiamToiDaBangTienHang() throws Exception {
        String code = code();
        createCoupon("{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":500000,\"isActive\":true}");
        JsonNode o = order(customer(), orderJson(product(100000, 5), 1, "0911000007", code), 201);
        assertThat(o.get("discountAmount").asDouble()).isEqualTo(100000.0);
        assertThat(o.get("totalPrice").asDouble()).as("trước đây ra số âm; không phí ship").isEqualTo(0.0);
    }

    @Test
    void khachHuyDon_hoanLuot_dungLaiDuoc_adminHuyKhiDangGiao_khongHoan() throws Exception {
        String code = code();
        JsonNode c = createCoupon("{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":20000,\"maxUses\":10,\"isActive\":true}");
        String id = c.get("_id").asText();
        Product p = product(200000, 10);
        String token = customer();

        // Shop hủy đơn đang chờ xác nhận → hoàn lượt, kho trả lại
        JsonNode o1 = order(token, orderJson(p, 1, "0911000008", code), 201);
        assertThat(adminCoupon(id).get("usedCount").asInt()).isEqualTo(1);
        call(body(auth(put("/api/admin/orders/" + o1.get("_id").asText() + "/status"), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200);
        assertThat(adminCoupon(id).get("usedCount").asInt()).as("E3: hoàn lượt").isZero();
        assertThat(stock(p)).isEqualTo(10);

        // Dùng lại được (mỗi khách 1 lần tính theo lượt còn hiệu lực)
        JsonNode o2 = order(token, orderJson(p, 1, "0911000008", code), 201);
        assertThat(o2.get("discountAmount").asDouble()).isEqualTo(20000.0);

        // Admin: xác nhận → đang giao → hủy (giao không thành công): KHÔNG hoàn lượt
        String o2Id = o2.get("_id").asText();
        for (String s : List.of("confirmed", "shipping", "cancelled")) {
            call(body(auth(put("/api/admin/orders/" + o2Id + "/status"), adminToken), "{\"orderStatus\":\"" + s + "\"}"), 200);
        }
        assertThat(adminCoupon(id).get("usedCount").asInt()).isEqualTo(1);

        // Admin hủy đơn khi còn chờ xác nhận → hoàn lượt
        String other = customer();
        JsonNode o3 = order(other, orderJson(p, 1, "0911000009", code), 201);
        call(body(auth(put("/api/admin/orders/" + o3.get("_id").asText() + "/status"), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200);
        assertThat(adminCoupon(id).get("usedCount").asInt()).isEqualTo(1);
    }

    @Test
    void quanTri_suaKhongBatLaiMa_khongXoaMaDaDung_kiemTraDuLieu() throws Exception {
        String code = code();
        JsonNode c = createCoupon("{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":15000,\"isActive\":true}");
        String id = c.get("_id").asText();
        order(customer(), orderJson(product(200000, 5), 1, "0911000010", code), 201);

        assertThat(adminCoupon(id).get("usedBy")).hasSize(1);
        assertThat(call(auth(delete("/api/admin/coupons/" + id), adminToken), 400).get("message").asText()).contains("Hãy tắt mã");
        call(auth(put("/api/admin/coupons/" + id + "/toggle"), adminToken), 200);
        JsonNode updated = call(body(auth(put("/api/admin/coupons/" + id), adminToken),
                "{\"code\":\"" + code + "\",\"description\":\"Mới\",\"discountType\":\"fixed\",\"discountValue\":15000,\"isActive\":true}"), 200)
                .get("coupon");
        assertThat(updated.get("isActive").asBoolean()).as("sửa không tự bật lại").isFalse();
        call(body(auth(put("/api/admin/coupons/" + id), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":15000,\"maxUses\":0}"), 400);

        call(body(auth(post("/api/admin/coupons"), adminToken), "{\"code\":\"" + code.toLowerCase() + "\",\"discountType\":\"fixed\",\"discountValue\":1}"), 400);
        call(body(auth(post("/api/admin/coupons"), adminToken), "{\"code\":\"" + code() + "\",\"discountType\":\"percent\",\"discountValue\":101}"), 400);
        call(body(post("/api/admin/coupons"), "{}"), 401);                                         // chưa đăng nhập
        call(body(auth(post("/api/admin/coupons"), customer()), "{}"), 403);                        // khách thường

        JsonNode unused = createCoupon("{\"code\":\"" + code() + "\",\"discountType\":\"fixed\",\"discountValue\":1000,\"isActive\":true}");
        call(auth(delete("/api/admin/coupons/" + unused.get("_id").asText()), adminToken), 200);
    }

    @Test
    void datHang_khongNhanTrangThaiVaIdTuTrinhDuyet() throws Exception {
        Product p = product(100000, 5);
        String body = orderJson(p, 1, "0911000011", "").replace("\"paymentMethod\":\"cod\"",
                "\"paymentMethod\":\"cod\",\"_id\":\"64b7f0c2a1b2c3d4e5f6ffff\",\"paymentStatus\":\"paid\",\"orderStatus\":\"completed\"");
        JsonNode o = order(customer(), body, 201);
        assertThat(o.get("_id").asText()).isNotEqualTo("64b7f0c2a1b2c3d4e5f6ffff");
        assertThat(o.get("paymentStatus").asText()).isEqualTo("pending");
        assertThat(o.get("orderStatus").asText()).isEqualTo("pending");
        assertThat(orders.findById("64b7f0c2a1b2c3d4e5f6ffff")).isEmpty();
    }
}
