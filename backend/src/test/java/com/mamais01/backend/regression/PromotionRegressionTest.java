package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.promotion.service.PromotionPricing;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Chương trình khuyến mãi qua API thật (PostgreSQL + MongoDB + Redis): vòng đời, tự bật / tắt theo đồng hồ, giá hiển thị
 * = giá đặt hàng, không cộng dồn (nhiều chương trình, mã giảm giá, hạng thành viên), phân quyền, lịch sử.
 */
class PromotionRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;
    @Autowired PromotionPricing pricing;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    /** Không để chương trình của kịch bản này ảnh hưởng kịch bản / lớp test khác dùng chung CSDL. */
    @AfterEach
    void endAll() {
        jdbc.update("UPDATE promotions SET state = 'ENDED', ended_at = now() WHERE state <> 'ENDED' AND state <> 'DRAFT'");
        pricing.reload();
    }

    private Product product(double price, Double originalPrice) {
        Product p = new Product();
        p.setName("Áo KM " + UUID.randomUUID().toString().substring(0, 6));
        p.setSlug("ao-km-" + UUID.randomUUID());
        p.setPrice(price);
        p.setOriginalPrice(originalPrice);
        p.setCategory("TEES");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(50);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private static String iso(Instant t) {
        return t.truncatedTo(ChronoUnit.SECONDS).toString();
    }

    private String promoJson(String name, String discountType, double value, int priority, Instant start, Instant end, String... productIds) {
        StringBuilder items = new StringBuilder();
        for (String id : productIds) items.append(items.isEmpty() ? "" : ",").append("{\"productId\":\"").append(id).append("\"}");
        return """
                {"name":"%s","type":"BLACK_FRIDAY","headline":"Up to 50%% off","marqueeText":"BLACK FRIDAY — UP TO 50%% OFF",
                 "discountType":"%s","discountValue":%s,"priority":%d,"startsAt":"%s","endsAt":"%s","items":[%s]}"""
                .formatted(name, discountType, value, priority, iso(start), iso(end), items);
    }

    private JsonNode create(String body) throws Exception {
        return call(auth(body(post("/api/admin/promotions"), body), adminToken), 201).get("promotion");
    }

    private JsonNode action(long id, String action, int status) throws Exception {
        return call(auth(post("/api/admin/promotions/" + id + "/" + action), adminToken), status);
    }

    private JsonNode publicProduct(Product p) throws Exception {
        return call(get("/api/products/" + p.getId()), 200).get("product");
    }

    private JsonNode active() throws Exception {
        return call(get("/api/promotions/active"), 200).get("promotions");
    }

    private JsonNode order(String token, Product p, double price, int qty, String coupon, int status) throws Exception {
        var req = body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"Khách KM","email":"","phone":"0930000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s"}""".formatted(p.getId(), (long) price, qty, coupon));
        return call(token == null ? req : auth(req, token), status);
    }

    // ===================================================================== 1, 2, 3, 4: vòng đời + tự bật / tắt

    @Test
    void draft_scheduled_tuActiveVaTuEndedDungGio_khongCanTacVuNen() throws Exception {
        Product p = product(200_000, null);
        Instant start = Instant.now().plusSeconds(3).truncatedTo(ChronoUnit.SECONDS);
        Instant end = start.plusSeconds(3);
        JsonNode draft = create(promoJson("Black Friday Test", "PERCENT", 30, 0, start, end, p.getId()));
        long id = draft.get("id").asLong();

        // 1) Bản nháp: không công khai, giá không đổi
        assertThat(draft.get("status").asText()).isEqualTo("DRAFT");
        assertThat(draft.get("items").get(0).get("promoPrice").asDouble()).as("giá dự kiến cho admin").isEqualTo(140_000.0);
        assertThat(publicProduct(p).get("price").asDouble()).isEqualTo(200_000.0);
        assertThat(publicProduct(p).has("promotion")).isFalse();

        // 2) Công khai khi chưa tới giờ: Scheduled, vẫn chưa hiện
        assertThat(action(id, "publish", 200).get("promotion").get("status").asText()).isEqualTo("SCHEDULED");
        assertThat(active().toString()).doesNotContain("Black Friday Test");
        call(get("/api/promotions/" + draft.get("slug").asText()), 404);

        // 3) Tới giờ bắt đầu → tự Active (không ai gọi API quản trị, không chờ tác vụ nền)
        sleepUntil(start.plusMillis(300));
        assertThat(active().toString()).contains("Black Friday Test").contains("BLACK FRIDAY — UP TO 50% OFF");
        assertThat(active().get(0).get("maxPercent").asInt()).as("mức giảm cao nhất thực có (thanh chữ chạy)").isEqualTo(30);
        JsonNode onSale = publicProduct(p);
        assertThat(onSale.get("price").asDouble()).isEqualTo(140_000.0);
        assertThat(onSale.get("originalPrice").asDouble()).isEqualTo(200_000.0);
        assertThat(onSale.get("promotion").get("id").asLong()).isEqualTo(id);
        // lần gọi thứ 2 lấy từ cache Redis vẫn có giá khuyến mãi (áp giá SAU cache)
        assertThat(publicProduct(p).get("price").asDouble()).isEqualTo(140_000.0);
        JsonNode page = call(get("/api/promotions/" + draft.get("slug").asText()), 200);
        assertThat(page.get("products").get(0).get("price").asDouble()).isEqualTo(140_000.0);

        // 4) Tới giờ kết thúc → tự Ended, giá về bình thường (kể cả bản trong cache)
        sleepUntil(end.plusMillis(300));
        assertThat(active().toString()).doesNotContain("Black Friday Test");
        JsonNode after = publicProduct(p);
        assertThat(after.get("price").asDouble()).isEqualTo(200_000.0);
        assertThat(after.has("promotion")).isFalse();
        call(get("/api/promotions/" + draft.get("slug").asText()), 404);
        JsonNode listed = call(auth(get("/api/admin/promotions?status=ENDED"), adminToken), 200).get("promotions");
        assertThat(listed.toString()).as("lịch sử vẫn còn").contains("Black Friday Test");
    }

    // ===================================================================== 5: tạm dừng / chạy lại

    @Test
    void tamDung_khongHienVaKhongApGia_chayLai_hienLai() throws Exception {
        Product p = product(300_000, null);
        long id = create(promoJson("Mid Season", "FIXED", 100_000, 0, Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600), p.getId()))
                .get("id").asLong();
        action(id, "publish", 200);
        assertThat(publicProduct(p).get("price").asDouble()).isEqualTo(200_000.0);

        assertThat(action(id, "pause", 200).get("promotion").get("status").asText()).isEqualTo("PAUSED");
        assertThat(publicProduct(p).get("price").asDouble()).isEqualTo(300_000.0);
        assertThat(active().toString()).doesNotContain("Mid Season");
        order(null, p, 200_000, 1, "", 400); // giá khuyến mãi bị từ chối khi đang tạm dừng

        assertThat(action(id, "resume", 200).get("promotion").get("status").asText()).isEqualTo("ACTIVE");
        assertThat(publicProduct(p).get("price").asDouble()).isEqualTo(200_000.0);
        action(id, "resume", 400);
    }

    // ===================================================================== 6, 11: nhiều sản phẩm, giá đặt hàng

    @Test
    void nhieuSanPham_giaHienThiBangGiaDatHang_donGhiChuongTrinh_heHanThiTuChoiGiaCu() throws Exception {
        Product a = product(199_000, null);
        Product b = product(800_000, 1_000_000.0); // đã giảm tay 20%
        JsonNode promo = create(promoJson("Outlet", "PERCENT", 30, 0, Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600),
                a.getId(), b.getId()));
        long id = promo.get("id").asLong();
        assertThat(promo.get("productCount").asInt()).isEqualTo(2);
        action(id, "publish", 200);

        assertThat(publicProduct(a).get("price").asDouble()).isEqualTo(139_000.0);
        assertThat(publicProduct(b).get("price").asDouble()).as("30% trên giá gốc 1.000.000").isEqualTo(700_000.0);
        assertThat(publicProduct(b).get("originalPrice").asDouble()).isEqualTo(1_000_000.0);

        // admin luôn thấy giá gốc (không vô tình lưu giá khuyến mãi thành giá gốc)
        JsonNode adminList = call(auth(get("/api/products?admin=true&search=" + a.getName().split(" ")[2]), adminToken), 200);
        assertThat(adminList.get("products").get(0).get("price").asDouble()).isEqualTo(199_000.0);
        assertThat(adminList.get("products").get(0).has("promotion")).isFalse();

        // giá cũ (giá thường) bị từ chối, giá khuyến mãi được nhận; đơn ghi món nào theo chương trình nào
        order(null, a, 199_000, 1, "", 400);
        JsonNode o = order(null, a, 139_000, 2, "", 201).get("order");
        assertThat(o.get("itemsPrice").asDouble()).isEqualTo(278_000.0);
        assertThat(o.get("items").get(0).get("promotionId").asLong()).isEqualTo(id);
        assertThat(jdbc.queryForObject("SELECT promotion_id FROM order_items WHERE order_id = ?", Long.class, o.get("_id").asText()))
                .isEqualTo(id);

        // đồng bộ giỏ: giá hiện tại
        JsonNode prices = call(body(post("/api/promotions/prices"), "{\"ids\":[\"" + a.getId() + "\"]}"), 200).get("prices");
        assertThat(prices.get(a.getId()).get("price").asDouble()).isEqualTo(139_000.0);

        // kết thúc: giá về thường, đặt theo giá khuyến mãi bị từ chối; chương trình có đơn không xóa được
        assertThat(action(id, "end", 200).get("promotion").get("status").asText()).isEqualTo("ENDED");
        assertThat(publicProduct(a).get("price").asDouble()).isEqualTo(199_000.0);
        order(null, a, 139_000, 1, "", 400);
        prices = call(body(post("/api/promotions/prices"), "{\"ids\":[\"" + a.getId() + "\"]}"), 200).get("prices");
        assertThat(prices.get(a.getId()).get("promotion").isNull()).isTrue();
        call(auth(delete("/api/admin/promotions/" + id), adminToken), 409);
        call(auth(body(put("/api/admin/promotions/" + id), promoJson("Outlet 2", "PERCENT", 10, 0,
                Instant.now(), Instant.now().plusSeconds(60), a.getId())), adminToken), 400); // đã kết thúc: không sửa
    }

    // ===================================================================== 7: trùng thời gian

    @Test
    void trungThoiGian_canhBao_apGiaThapNhat_khongCongDon_ghiDeThiGoKhoiChuongTrinhCu() throws Exception {
        Product p = product(1_000_000, null);
        Instant s = Instant.now().minusSeconds(60);
        Instant e = Instant.now().plusSeconds(3600);
        long a = create(promoJson("Sale A", "PERCENT", 20, 0, s, e, p.getId())).get("id").asLong();
        action(a, "publish", 200);
        long b = create(promoJson("Sale B", "PERCENT", 40, 0, s, e, p.getId())).get("id").asLong();

        JsonNode conflicts = call(auth(body(post("/api/admin/promotions/conflicts"), """
                {"productIds":["%s"],"startsAt":"%s","endsAt":"%s","excludeId":%d}""".formatted(p.getId(), iso(s), iso(e), b)),
                adminToken), 200).get("conflicts");
        assertThat(conflicts).hasSize(1);
        assertThat(conflicts.get(0).get("promotions").get(0).get("id").asLong()).isEqualTo(a);

        action(b, "publish", 200);
        assertThat(publicProduct(p).get("price").asDouble()).as("40% thắng, không cộng 20% + 40%").isEqualTo(600_000.0);
        assertThat(publicProduct(p).get("promotion").get("id").asLong()).isEqualTo(b);

        // ghi đè: gỡ sản phẩm khỏi chương trình A
        String body = promoJson("Sale B", "PERCENT", 40, 0, s, e, p.getId()).replaceFirst("\\}\\s*$", ",\"takeOver\":true}");
        call(auth(body(put("/api/admin/promotions/" + b), body), adminToken), 200);
        JsonNode aNow = call(auth(get("/api/admin/promotions/" + a), adminToken), 200).get("promotion");
        assertThat(aNow.get("productCount").asInt()).isZero();
    }

    // ===================================================================== không cộng dồn với mã / hạng thành viên

    @Test
    void maGiamGia_khongApChoHangKhuyenMai_hangThanhVienChiApKhiCoLoiHon() throws Exception {
        Product sale = product(1_000_000, null);
        Product regular = product(500_000, null);
        long id = create(promoJson("Holiday", "PERCENT", 30, 0, Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600),
                sale.getId())).get("id").asLong();
        action(id, "publish", 200);

        String code = "KM" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken), "{\"code\":\"" + code
                + "\",\"discountType\":\"percent\",\"discountValue\":10,\"maxUses\":100,\"isActive\":true,\"perUserLimit\":null}"), 201);

        // chỉ hàng khuyến mãi + mã → 400, không trừ lượt
        order(null, sale, 700_000, 1, code, 400);
        assertThat(jdbc.queryForObject("SELECT used_count FROM coupons WHERE code = ?", Integer.class, code)).isZero();

        // đơn trộn: mã chỉ tính trên 500.000 giá thường → giảm 50.000
        var req = body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"A","price":700000,"size":"M","qty":1},
                          {"product":"%s","name":"B","price":500000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách KM","email":"","phone":"0930000002","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s"}""".formatted(sale.getId(), regular.getId(), code));
        JsonNode mixed = call(req, 201).get("order");
        assertThat(mixed.get("itemsPrice").asDouble()).isEqualTo(1_200_000.0);
        assertThat(mixed.get("discountAmount").asDouble()).isEqualTo(50_000.0);

        // khách hạng VÀNG (−10%): sale 30% tốt hơn → không giảm thêm
        String token = registerJson("{\"name\":\"Khách Vàng\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();
        String userId = call(auth(get("/api/auth/me"), token), 200).get("user").get("_id").asText();
        jdbc.update("INSERT INTO orders (id, user_id, items_price, discount_amount, total_price, order_status, payment_status, "
                + "created_at, updated_at) VALUES (?, ?, 20000000, 0, 20000000, 'completed', 'paid', now(), now())",
                new ObjectId().toHexString(), userId);
        JsonNode gold = order(token, sale, 700_000, 1, "", 201).get("order");
        assertThat(gold.get("memberDiscount").asDouble()).isZero();
        assertThat(gold.get("totalPrice").asDouble()).isEqualTo(700_000.0);

        // sale chỉ 5% (950.000) kém hạng 10% (900.000) → giảm thêm phần chênh 50.000
        long small = create(promoJson("Tiny", "PERCENT", 5, 0, Instant.now().minusSeconds(60), Instant.now().plusSeconds(3600),
                regular.getId())).get("id").asLong();
        action(small, "publish", 200);
        JsonNode tiny = order(token, regular, 475_000, 2, "", 201).get("order");
        assertThat(tiny.get("itemsPrice").asDouble()).isEqualTo(950_000.0);
        assertThat(tiny.get("memberDiscount").asDouble()).isEqualTo(50_000.0);
        assertThat(tiny.get("totalPrice").asDouble()).isEqualTo(900_000.0);
    }

    // ===================================================================== 12: phân quyền + kiểm tra dữ liệu

    @Test
    void phanQuyen_vaKiemTraDuLieu_vaXoa() throws Exception {
        Product p = product(400_000, null);
        Instant s = Instant.now().plusSeconds(3600);
        String ok = promoJson("Summer Sale", "PERCENT", 20, 0, s, s.plusSeconds(3600), p.getId());

        call(body(post("/api/admin/promotions"), ok), 401);
        String customer = registerJson("{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();
        call(auth(body(post("/api/admin/promotions"), ok), customer), 403);
        call(auth(get("/api/admin/promotions"), customer), 403);

        call(auth(body(post("/api/admin/promotions"), promoJson("Sai giờ", "PERCENT", 20, 0, s, s.minusSeconds(1), p.getId())), adminToken), 400);
        call(auth(body(post("/api/admin/promotions"), promoJson("Quá %", "PERCENT", 95, 0, s, s.plusSeconds(60), p.getId())), adminToken), 400);
        call(auth(body(post("/api/admin/promotions"), promoJson("Quá tiền", "FIXED", 400_000, 0, s, s.plusSeconds(60), p.getId())), adminToken), 400);
        call(auth(body(post("/api/admin/promotions"), promoJson("Sai SP", "PERCENT", 10, 0, s, s.plusSeconds(60), new ObjectId().toHexString())), adminToken), 400);

        JsonNode draft = create(ok);
        long id = draft.get("id").asLong();
        assertThat(draft.get("slug").asText()).isEqualTo("summer-sale");
        // Trùng slug → tự thêm số
        assertThat(create(ok).get("slug").asText()).isEqualTo("summer-sale-2");
        // xem trước: giá như khi chạy
        JsonNode preview = call(auth(get("/api/admin/promotions/" + id + "/preview"), adminToken), 200);
        assertThat(preview.get("products").get(0).get("price").asDouble()).isEqualTo(320_000.0);
        // Bản nháp xóa được; đã lên lịch (chưa chạy) cũng xóa được
        long other = create(ok).get("id").asLong();
        action(other, "publish", 200);
        call(auth(delete("/api/admin/promotions/" + other), adminToken), 200);
        call(auth(delete("/api/admin/promotions/" + id), adminToken), 200);
        call(auth(get("/api/admin/promotions/" + id), adminToken), 404);
    }

    private static void sleepUntil(Instant t) throws InterruptedException {
        long ms = t.toEpochMilli() - System.currentTimeMillis();
        if (ms > 0) Thread.sleep(ms);
    }
}
