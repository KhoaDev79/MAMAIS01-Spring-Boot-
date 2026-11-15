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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 9.2 — hạng thành viên qua API thật: tổng chi tiêu chỉ tính đơn đã giao + đã thu; giảm theo hạng; KHÔNG cộng dồn
 * với mã (chỉ áp khoản giảm nhiều hơn, bằng nhau → thành viên); mã thua KHÔNG bị trừ lượt; freeship tính sau giảm;
 * khách không tự gửi được tiền giảm; admin chỉnh mốc có kiểm tra.
 */
class MembershipRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private Product product(double price) {
        Product p = new Product();
        p.setName("Áo Thành Viên");
        p.setSlug("ao-tv-" + UUID.randomUUID());
        p.setPrice(price);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(50);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private String[] customer() throws Exception {
        String token = call(body(post("/api/auth/register"),
                "{\"name\":\"Khách Thân Thiết\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
        String id = call(auth(get("/api/auth/me"), token), 200).get("user").get("_id").asText();
        return new String[]{token, id};
    }

    /** Đơn lịch sử của khách (ghi thẳng CSDL) để tạo tổng chi tiêu. */
    private void history(String userId, long items, long discount, String status, String pay) {
        jdbc.update("INSERT INTO orders (id, user_id, items_price, discount_amount, total_price, order_status, payment_status, "
                + "created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, now(), now())",
                new ObjectId().toHexString(), userId, items, discount, items - discount, status, pay);
    }

    private JsonNode card(String token) throws Exception {
        return call(auth(get("/api/users/me/membership"), token), 200).get("membership");
    }

    private String coupon(String type, int value) throws Exception {
        String code = "TV" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken), "{\"code\":\"" + code + "\",\"discountType\":\"" + type
                + "\",\"discountValue\":" + value + ",\"maxUses\":100,\"isActive\":true,\"perUserLimit\":null}"), 201);
        return code;
    }

    private int used(String code) {
        return jdbc.queryForObject("SELECT used_count FROM coupons WHERE code = ?", Integer.class, code);
    }

    private JsonNode order(String token, Product p, int qty, String code) throws Exception {
        return call(auth(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0920000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s","memberDiscount":999999,"memberTier":"MAMAIS01"}"""
                .formatted(p.getId(), p.getPrice().longValue(), qty, code)), token), 201).get("order");
    }

    @Test
    void theThanhVien_chiTinhDonDaGiaoVaDaThu_tienDoTrongKhoangHang() throws Exception {
        String[] c = customer();
        JsonNode empty = card(c[0]);
        assertThat(empty.get("spend").asDouble()).isZero();
        assertThat(empty.get("tier").isNull()).isTrue();
        assertThat(empty.get("nextTier").get("name").asText()).isEqualTo("ĐỒNG");
        assertThat(empty.get("remaining").asDouble()).isEqualTo(5_000_000.0);
        assertThat(empty.get("tiers")).hasSize(4);

        history(c[1], 12_000_000, 1_000_000, "completed", "paid");   // tính: 11.000.000
        history(c[1], 3_000_000, 0, "completed", "paid");            // tính: 3.000.000 → tổng 14.000.000
        history(c[1], 9_000_000, 0, "shipping", "pending");          // chưa giao → không tính
        history(c[1], 9_000_000, 0, "cancelled", "paid");            // hủy (cần hoàn tiền) → không tính
        history(c[1], 9_000_000, 0, "completed", "refunded");        // đã hoàn tiền → không tính

        JsonNode m = card(c[0]);
        assertThat(m.get("spend").asDouble()).isEqualTo(14_000_000.0);
        assertThat(m.get("tier").get("code").asText()).isEqualTo("SILVER");
        assertThat(m.get("tier").get("discountPercent").asDouble()).isEqualTo(7.0);
        assertThat(m.get("nextTier").get("code").asText()).isEqualTo("GOLD");
        assertThat(m.get("remaining").asDouble()).isEqualTo(6_000_000.0);
        assertThat(m.get("progressPercent").asDouble()).as("(14 − 10) / (20 − 10)").isEqualTo(40.0);
    }

    @Test
    void khongCongDon_chiApKhoanCaoHon_maThuaKhongBiTruLuot_bangNhauUuTienThanhVien() throws Exception {
        String[] c = customer();
        history(c[1], 10_000_000, 0, "completed", "paid"); // hạng BẠC −7%
        Product p = product(500_000);

        // 1) Chỉ thành viên: 2 × 500k = 1.000.000 → giảm 70.000; còn 930k ≥ 500k → freeship. Gửi kèm memberDiscount giả → bị bỏ qua
        JsonNode a = order(c[0], p, 2, "");
        assertThat(a.get("memberTier").asText()).isEqualTo("SILVER");
        assertThat(a.get("memberDiscount").asDouble()).isEqualTo(70_000.0);
        assertThat(a.get("discountAmount").asDouble()).isEqualTo(70_000.0);
        assertThat(a.get("shippingPrice").asDouble()).isZero();
        assertThat(a.get("totalPrice").asDouble()).isEqualTo(930_000.0);

        // 2) Mã giảm 50.000 < thành viên 70.000 → áp thành viên, mã KHÔNG bị trừ lượt, đơn không ghi mã
        String small = coupon("fixed", 50_000);
        JsonNode b = order(c[0], p, 2, small);
        assertThat(b.get("memberDiscount").asDouble()).isEqualTo(70_000.0);
        assertThat(b.get("couponCode").asText()).isEmpty();
        assertThat(used(small)).isZero();

        // 3) Mã giảm 15% (150.000) > thành viên 70.000 → áp mã, giành lượt, không có giảm thành viên
        String big = coupon("percent", 15);
        JsonNode d = order(c[0], p, 2, big);
        assertThat(d.get("couponCode").asText()).isEqualTo(big);
        assertThat(d.get("discountAmount").asDouble()).isEqualTo(150_000.0);
        assertThat(d.get("memberDiscount").asDouble()).isZero();
        assertThat(d.get("memberTier").isNull()).isTrue();
        assertThat(used(big)).isEqualTo(1);

        // 4) Bằng nhau (mã 70.000 = thành viên 70.000) → ưu tiên thành viên, giữ lượt mã
        String tie = coupon("fixed", 70_000);
        JsonNode e = order(c[0], p, 2, tie);
        assertThat(e.get("memberDiscount").asDouble()).isEqualTo(70_000.0);
        assertThat(used(tie)).isZero();

        // 5) Freeship tính SAU khoản giảm được áp: 1 × 500k − 35k = 465k < 500k → phí ship 30k
        JsonNode f = order(c[0], p, 1, "");
        assertThat(f.get("memberDiscount").asDouble()).isEqualTo(35_000.0);
        assertThat(f.get("shippingPrice").asDouble()).isEqualTo(30_000.0);
        assertThat(f.get("totalPrice").asDouble()).isEqualTo(495_000.0);

        // Lưu đúng xuống CSDL
        assertThat(jdbc.queryForObject("SELECT member_tier || ':' || member_discount FROM orders WHERE id = ?", String.class,
                a.get("_id").asText())).isEqualTo("SILVER:70000.00");
    }

    @Test
    void khachChuaCoHang_vaKhachVangLai_dungMaNhuCu() throws Exception {
        String[] c = customer();
        Product p = product(300_000);
        String code = coupon("fixed", 20_000);
        JsonNode o = order(c[0], p, 1, code);
        assertThat(o.get("couponCode").asText()).isEqualTo(code);
        assertThat(o.get("memberDiscount").asDouble()).isZero();
        assertThat(used(code)).isEqualTo(1);
    }

    @Test
    void adminChinhMoc_coKiemTra_khachThuongKhongChinhDuoc() throws Exception {
        String[] c = customer();
        call(body(auth(put("/api/admin/membership/tiers"), c[0]), "{\"tiers\":[]}"), 403);
        JsonNode tiers = call(auth(get("/api/admin/membership/tiers"), adminToken), 200).get("tiers");
        assertThat(tiers).extracting(t -> t.get("code").asText()).containsExactly("BRONZE", "SILVER", "GOLD", "MAMAIS01");

        assertThat(call(body(auth(put("/api/admin/membership/tiers"), adminToken),
                "{\"tiers\":[{\"code\":\"GOLD\",\"discountPercent\":5}]}"), 400).get("message").asText())
                .contains("giảm nhiều hơn");
        assertThat(call(body(auth(put("/api/admin/membership/tiers"), adminToken),
                "{\"tiers\":[{\"code\":\"SILVER\",\"discountPercent\":60}]}"), 400).get("message").asText()).contains("50%");
        assertThat(call(body(auth(put("/api/admin/membership/tiers"), adminToken),
                "{\"tiers\":[{\"code\":\"KIMCUONG\",\"discountPercent\":20}]}"), 400).get("message").asText()).contains("không tồn tại");

        JsonNode ok = call(body(auth(put("/api/admin/membership/tiers"), adminToken),
                "{\"tiers\":[{\"code\":\"BRONZE\",\"discountPercent\":6}]}"), 200).get("tiers");
        assertThat(ok.get(0).get("discountPercent").asDouble()).isEqualTo(6.0);
        call(body(auth(put("/api/admin/membership/tiers"), adminToken), "{\"tiers\":[{\"code\":\"BRONZE\",\"discountPercent\":5}]}"), 200);
    }
}
