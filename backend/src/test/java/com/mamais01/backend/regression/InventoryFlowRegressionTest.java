package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.common.outbox.OutboxPublisher;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.data.mongodb.core.query.Criteria.where;
import static org.springframework.data.mongodb.core.query.Query.query;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 4.4 + 4.3a — Hồi quy tồn kho trên CẢ ỨNG DỤNG: PostgreSQL là nguồn gốc (trừ / hoàn kho nguyên tử + sổ kho),
 * MongoDB là bản sao đồng bộ qua outbox, đối soát phát hiện và sửa bản sao lệch.
 */
class InventoryFlowRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired MongoTemplate mongo;
    @Autowired JdbcTemplate jdbc;
    @Autowired OutboxPublisher publisher;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    // ------------------------------------------------------------------ hàm phụ

    /** Admin tạo sản phẩm qua API (MongoDB + tồn kho PostgreSQL + sự kiện đồng bộ). */
    private String createProduct(String sizesJson) throws Exception {
        String name = "Áo Kho " + UUID.randomUUID().toString().substring(0, 8);
        JsonNode p = call(body(auth(post("/api/products"), adminToken), """
                {"name":"%s","price":200000,"description":"Áo thử kho","category":"TEES","variants":%s}"""
                .formatted(name, sizesJson)), 201).get("product");
        return p.get("_id").asText();
    }

    /** Xử lý hết sự kiện outbox đang chờ (thay vì đợi tác vụ nền 2 giây). */
    private void syncMirror() {
        while (publisher.publishBatch() > 0) { /* xử lý tiếp tới khi hết */ }
    }

    private Map<String, Integer> pgStock(String productId) {
        Map<String, Integer> out = new java.util.LinkedHashMap<>();
        jdbc.query("SELECT size, stock FROM product_variants WHERE product_id = ? ORDER BY id", rs -> {
            out.put(rs.getString(1), rs.getInt(2));
        }, productId);
        return out;
    }

    private Map<String, Integer> mongoStock(String productId) {
        Product p = mongo.findById(productId, Product.class);
        Map<String, Integer> out = new java.util.LinkedHashMap<>();
        for (Variant v : p.getVariants()) out.put(v.getSize(), v.getStock());
        return out;
    }

    private String order(String productId, String size, int qty, int expectedStatus) throws Exception {
        JsonNode res = call(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":200000,"size":"%s","qty":%d}],
                 "shippingInfo":{"fullName":"Khách","phone":"0911%06d","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod"}""".formatted(productId, size, qty, (int) (Math.random() * 999999))), expectedStatus);
        return expectedStatus == 201 ? res.get("order").get("_id").asText() : res.get("message").asText();
    }

    // ------------------------------------------------------------------ kịch bản

    @Test
    void adminTaoSanPham_tonKhoPostgres_banSaoMongo_dungThuTuSize() throws Exception {
        String id = createProduct("[{\"size\":\"S\",\"stock\":3},{\"size\":\"M\",\"stock\":2},{\"size\":\"L\",\"stock\":1},{\"size\":\"XL\",\"stock\":0}]");
        assertThat(pgStock(id)).containsEntry("S", 3).containsEntry("M", 2).containsEntry("L", 1).containsEntry("XL", 0);

        JsonNode detail = call(get("/api/products/" + id), 200).get("product");
        List<String> sizes = new ArrayList<>();
        detail.get("variants").forEach(v -> sizes.add(v.get("size").asText()));
        assertThat(sizes).as("thứ tự size như admin nhập (trước đây bị sắp L, M, S, XL)").containsExactly("S", "M", "L", "XL");

        Integer ledger = jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE product_id = ? AND reason = 'ADMIN_ADJUST'",
                Integer.class, id);
        assertThat(ledger).as("mỗi size có hàng ghi 1 dòng sổ kho").isEqualTo(3);
    }

    @Test
    void datHang_truKhoPostgres_ghiSoKho_dongBoBanSaoMongo_hienThiGiam() throws Exception {
        String id = createProduct("[{\"size\":\"S\",\"stock\":1},{\"size\":\"M\",\"stock\":3}]");
        syncMirror();

        String orderId = order(id, "m", 2, 201);   // size viết thường vẫn khớp
        assertThat(pgStock(id)).containsEntry("M", 1);
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT delta, stock_after, reason FROM inventory_movements WHERE order_id = ?", orderId);
        assertThat(row).containsEntry("delta", -2).containsEntry("stock_after", 1).containsEntry("reason", "ORDER_PLACED");
        assertThat(jdbc.queryForObject("SELECT sold FROM product_sales WHERE product_id = ?", Integer.class, id)).isEqualTo(2);

        // Trang sản phẩm hiển thị ngay số tồn mới (đọc PostgreSQL) — trước 4.3a vẫn hiện 3
        JsonNode detail = call(get("/api/products/" + id), 200).get("product");
        assertThat(detail.get("variants").get(1).get("stock").asInt()).isEqualTo(1);

        // Bản sao MongoDB (dùng cho lọc / sắp xếp) được đồng bộ qua outbox
        syncMirror();
        assertThat(mongoStock(id)).containsEntry("M", 1).containsEntry("S", 1);
        assertThat(mongo.findById(id, Product.class).getSold()).isEqualTo(2);

        // Mua hết → bộ lọc "còn hàng" không còn sản phẩm này (sau khi bản sao đồng bộ)
        order(id, "S", 1, 201);
        order(id, "M", 1, 201);
        assertThat(order(id, "M", 1, 400)).contains("không đủ hàng").contains("Còn: 0");
        syncMirror();
        String name = mongo.findById(id, Product.class).getName();
        JsonNode inStock = call(get("/api/products").param("search", name).param("availability", "in-stock"), 200);
        assertThat(inStock.get("products")).as("hết hàng thì không hiện trong lọc còn hàng").isEmpty();
    }

    @Test
    void nhieuKhachCungMuaMonCuoi_dungSoLuongTon_soKhoDung() throws Exception {
        String id = createProduct("[{\"size\":\"M\",\"stock\":2}]");
        int threads = 6;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            results.add(pool.submit(() -> {
                start.await();
                return mvc.perform(body(post("/api/orders"), """
                        {"items":[{"product":"%s","name":"Áo","price":200000,"size":"M","qty":1}],
                         "shippingInfo":{"fullName":"K","phone":"0912000001","street":"1","province":"HCM"},"paymentMethod":"cod"}"""
                        .formatted(id))).andReturn().getResponse().getStatus();
            }));
        }
        start.countDown();
        int ok = 0;
        for (Future<Integer> f : results) if (f.get() == 201) ok++;
        pool.shutdown();

        assertThat(ok).as("tồn 2 → đúng 2 khách mua được").isEqualTo(2);
        assertThat(pgStock(id)).containsEntry("M", 0);
        List<Integer> after = jdbc.queryForList(
                "SELECT stock_after FROM inventory_movements WHERE product_id = ? AND reason = 'ORDER_PLACED' ORDER BY stock_after",
                Integer.class, id);
        assertThat(after).as("sổ kho ghi đúng tồn sau mỗi lần trừ (trước đây có thể ghi trùng)").containsExactly(0, 1);
    }

    @Test
    void huyDon_hoanKhoPostgres_soKhoGhiLyDo_banSaoDongBo() throws Exception {
        String id = createProduct("[{\"size\":\"M\",\"stock\":5}]");
        String customer = call(body(post("/api/auth/register"),
                "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
        String orderId = call(body(auth(post("/api/orders"), customer), """
                {"items":[{"product":"%s","name":"Áo","price":200000,"size":"M","qty":2}],
                 "shippingInfo":{"fullName":"K","phone":"0913000001","street":"1","province":"HCM"},"paymentMethod":"cod"}"""
                .formatted(id)), 201).get("order").get("_id").asText();
        assertThat(pgStock(id)).containsEntry("M", 3);

        call(body(auth(put("/api/orders/" + orderId + "/cancel"), customer), "{\"reason\":\"Đổi ý\"}"), 403); // khách không tự hủy
        call(body(auth(put("/api/admin/orders/" + orderId + "/status"), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200);
        assertThat(pgStock(id)).containsEntry("M", 5);
        assertThat(jdbc.queryForList("SELECT reason FROM inventory_movements WHERE order_id = ? ORDER BY id", String.class, orderId))
                .containsExactly("ORDER_PLACED", "ORDER_CANCELLED");
        assertThat(jdbc.queryForObject("SELECT sold FROM product_sales WHERE product_id = ?", Integer.class, id)).isZero();
        syncMirror();
        assertThat(mongoStock(id)).containsEntry("M", 5);
    }

    @Test
    void doiSoat_phatHienBanSaoLech_suaDuoc_soKhoKhop() throws Exception {
        String id = createProduct("[{\"size\":\"M\",\"stock\":4}]");
        syncMirror();
        mongo.updateFirst(query(where("_id").is(new ObjectId(id))), new Update().set("variants.0.stock", 99).set("sold", 7), Product.class);

        JsonNode check = call(auth(get("/api/admin/inventory/reconciliation"), adminToken), 200);
        assertThat(check.get("mirrorMismatches").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(check.get("mirrorFixed").asInt()).as("GET chỉ kiểm tra").isZero();
        assertThat(check.get("details").toString()).contains(id);
        assertThat(mongoStock(id)).containsEntry("M", 99);

        JsonNode fixed = call(auth(post("/api/admin/inventory/reconciliation"), adminToken), 200);
        assertThat(fixed.get("mirrorFixed").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(fixed.get("ledgerMismatches").asInt()).as("sổ kho khớp tồn kho").isZero();
        assertThat(fixed.has("outbox")).isTrue();
        assertThat(mongoStock(id)).containsEntry("M", 4);
        assertThat(mongo.findById(id, Product.class).getSold()).isZero();

        call(auth(get("/api/admin/inventory/reconciliation"), customer()), 403);
    }

    // ------------------------------------------------------------------ 4.5: Shop, chatbot

    private List<String> shopIds(String search, String... params) throws Exception {
        var req = get("/api/products").param("search", search).param("limit", "50");
        for (int i = 0; i < params.length; i += 2) req = req.param(params[i], params[i + 1]);
        List<String> ids = new ArrayList<>();
        call(req, 200).get("products").forEach(p -> ids.add(p.get("_id").asText()));
        return ids;
    }

    @Test
    void locSizeVaConHang_dungTrenCungMotSize_sauKhiBanDongBoNgay() throws Exception {
        String id = createProduct("[{\"size\":\"S\",\"stock\":1},{\"size\":\"M\",\"stock\":1}]");
        syncMirror();
        String name = mongo.findById(id, Product.class).getName();
        assertThat(shopIds(name, "sizes", "M", "availability", "in-stock")).containsExactly(id);

        order(id, "M", 1, 201);   // bán hết size M, size S vẫn còn
        syncMirror();
        assertThat(shopIds(name, "sizes", "M", "availability", "in-stock"))
                .as("hết size M → không hiện khi lọc 'size M + còn hàng' (trước đây vẫn hiện vì còn size S)").isEmpty();
        assertThat(shopIds(name, "sizes", "S", "availability", "in-stock")).containsExactly(id);
        assertThat(shopIds(name, "availability", "in-stock")).as("còn size S → vẫn là sản phẩm còn hàng").containsExactly(id);
        assertThat(shopIds(name, "sizes", "M")).as("chỉ lọc size (không chọn còn hàng): giữ như cũ").containsExactly(id);
    }

    @Test
    void sapXepBanChay_capNhatTheoDonThat() throws Exception {
        String tag = "BanChay" + UUID.randomUUID().toString().substring(0, 6);
        String a = createProduct("[{\"size\":\"M\",\"stock\":10}]");
        String b = createProduct("[{\"size\":\"M\",\"stock\":10}]");
        for (String id : List.of(a, b)) {
            mongo.updateFirst(query(where("_id").is(new ObjectId(id))), new Update().set("name", tag + " " + id), Product.class);
        }
        order(a, "M", 1, 201);
        order(b, "M", 3, 201);
        syncMirror();
        assertThat(shopIds(tag, "sort", "sold", "order", "desc")).containsExactly(b, a);
        order(a, "M", 5, 201);
        syncMirror();
        assertThat(shopIds(tag, "sort", "sold", "order", "desc")).as("bán thêm → thứ hạng đổi").containsExactly(a, b);
    }

    @Autowired com.mamais01.backend.chatbot.tools.ShopTools shopTools;

    @Test
    @SuppressWarnings("unchecked")
    void chatbot_hoiTonKho_docSoLieuPostgres_ngayCaKhiBanSaoChuaDongBo() throws Exception {
        String id = createProduct("[{\"size\":\"S\",\"stock\":2},{\"size\":\"M\",\"stock\":1}]");
        syncMirror();
        order(id, "M", 1, 201);                       // chưa đồng bộ bản sao MongoDB
        String slug = mongo.findById(id, Product.class).getSlug();
        var ctx = new org.springframework.ai.chat.model.ToolContext(Map.of(
                com.mamais01.backend.chatbot.service.ChatTurnContext.KEY,
                new com.mamais01.backend.chatbot.service.ChatTurnContext(null, List.of())));

        Map<String, Object> detail = shopTools.getProductDetails(slug, ctx);
        Map<String, Integer> stockBySize = (Map<String, Integer>) detail.get("stockBySize");
        assertThat(stockBySize).as("chatbot trả lời theo tồn kho thật, size đúng thứ tự")
                .containsExactly(Map.entry("S", 2), Map.entry("M", 0));
        assertThat(detail.get("inStock")).isEqualTo(true);
    }

    private String customer() throws Exception {
        return call(body(post("/api/auth/register"),
                "{\"name\":\"K\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
    }
}
