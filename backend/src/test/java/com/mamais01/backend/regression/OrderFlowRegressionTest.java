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
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Hồi quy toàn ứng dụng sau khi chuyển đơn hàng sang PostgreSQL (task 5.3): JSON giữ nguyên, mọi API đơn đọc / ghi
 * PostgreSQL (MongoDB không nhận đơn mới), đặt hàng là 1 giao dịch (lỗi bước cuối → lượt mã + tồn kho tự hoàn).
 */
class OrderFlowRegressionTest extends FullAppTestBase {

    /** Khóa JSON của đơn — giống hệt lúc đơn còn ở MongoDB. */
    static final Set<String> ORDER_KEYS = Set.of("_id", "cancelledAt", "cancelledReason", "couponCode", "createdAt", "deliveredAt",
            "discountAmount", "guest", "items", "itemsPrice", "memberDiscount", "memberTier", "orderNumber", "orderStatus", "paymentMethod",
            "paymentStatus", "shippingInfo", "shippingPrice", "totalPrice", "updatedAt", "user", "userObj", // + memberDiscount, memberTier (9.2)
            "carrier", "trackingNumber", "shippedAt"); // + vận đơn (V15)
    static final Set<String> ITEM_KEYS = Set.of("color", "colorName", "image", "name", "price", "product", "qty", "size");
    static final Set<String> SHIPPING_KEYS = Set.of("district", "email", "fullName", "note", "phone", "province", "street", "ward");

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired JdbcTemplate jdbc;
    @Autowired MongoTemplate mongo;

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
        p.setName("Áo Hồi Quy Đơn");
        p.setSlug("ao-hq-don-" + UUID.randomUUID());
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

    private String customer() throws Exception {
        return registerJson(
                "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}").get("token").asText();
    }

    private static String orderJson(Product p, int qty, String phone, String coupon, String paymentMethod) {
        return """
                {"items":[{"product":"%s","name":"Áo","image":"https://img","price":%s,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"Khách","email":"khach@mail.com","phone":"%s","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"%s","couponCode":"%s"}""".formatted(p.getId(), p.getPrice().longValue(), qty, phone, paymentMethod, coupon);
    }

    private long mongoOrders() {
        return mongo.getCollection("orders").countDocuments();
    }

    @Test
    void vongDoiDon_jsonGiuNguyen_ghiPostgres_khongGhiMongo() throws Exception {
        long mongoBefore = mongoOrders();
        long statsBefore = call(auth(get("/api/admin/orders/stats"), adminToken), 200).get("stats").get("totalOrders").asLong();
        Product p = product(250000, 5);
        String token = customer();

        // Đặt hàng
        JsonNode o = call(auth(body(post("/api/orders"), orderJson(p, 2, "0912000001", "", "cod")), token), 201).get("order");
        String id = o.get("_id").asText();
        assertThat(keys(o)).isEqualTo(ORDER_KEYS);
        assertThat(keys(o.get("items").get(0))).isEqualTo(ITEM_KEYS);
        assertThat(keys(o.get("shippingInfo"))).isEqualTo(SHIPPING_KEYS);
        assertThat(o.get("totalPrice").asDouble()).isEqualTo(500000.0); // không tính phí ship trên website
        assertThat(o.get("guest").asBoolean()).isFalse();
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(3);

        // Lưu ở PostgreSQL (kèm mã đơn, danh mục chụp lúc mua, lịch sử, thanh toán); MongoDB không nhận đơn mới
        assertThat(jdbc.queryForObject("SELECT order_number FROM orders WHERE id = ?", String.class, id)).startsWith("DH");
        assertThat(jdbc.queryForObject("SELECT category FROM order_items WHERE order_id = ?", String.class, id)).isEqualTo("TEES");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM payments WHERE order_id = ?", Long.class, id)).isEqualTo(1);
        assertThat(mongoOrders()).as("MongoDB orders chỉ còn là bản sao lưu").isEqualTo(mongoBefore);

        // Đơn của tôi / chi tiết / tra đơn không cần đăng nhập
        JsonNode my = call(auth(get("/api/orders/my"), token), 200);
        assertThat(my.get("orders")).hasSize(1);
        assertThat(keys(my.get("orders").get(0))).isEqualTo(ORDER_KEYS);
        assertThat(call(auth(get("/api/orders/my?status=cancelled"), token), 200).get("orders")).isEmpty();
        JsonNode detail = call(auth(get("/api/orders/" + id), token), 200).get("order");
        assertThat(detail.get("userObj").get("name").asText()).isEqualTo("Khách");
        JsonNode tracked = call(body(post("/api/orders/track"),
                "{\"code\":\"#" + id.substring(16).toUpperCase() + "\",\"phone\":\"+84912000001\"}"), 200).get("order");
        assertThat(tracked.get("id").asText()).isEqualTo(id);
        assertThat(tracked.get("code").asText()).as("mã hiển thị DH…").startsWith("DH");
        // Tra bằng mã DH… (như trên website / email) cũng được, không phân biệt hoa thường
        String dh = detail.get("orderNumber").asText();
        assertThat(call(body(post("/api/orders/track"), "{\"code\":\"" + dh.toLowerCase() + "\",\"phone\":\"0912000001\"}"), 200)
                .get("order").get("id").asText()).isEqualTo(id);
        call(body(post("/api/orders/track"), "{\"code\":\"" + id.substring(16) + "\",\"phone\":\"0999999999\"}"), 404);
        call(auth(get("/api/orders/" + id), customer()), 403);

        // Admin: danh sách (kèm userObj), đổi trạng thái tới hoàn tất, sửa địa chỉ giao
        JsonNode list = call(auth(get("/api/admin/orders?status=pending&limit=100"), adminToken), 200);
        assertThat(list.get("orders")).anySatisfy(x -> {
            assertThat(x.get("_id").asText()).isEqualTo(id);
            assertThat(x.get("userObj").get("email").asText()).contains("@");
        });
        call(auth(get("/api/admin/orders?sort=khongCo&order=asc"), adminToken), 200);
        JsonNode edited = call(body(auth(put("/api/admin/orders/" + id + "/shipping"), adminToken), "{\"note\":\"Gọi trước\"}"), 200).get("order");
        assertThat(edited.get("shippingInfo").get("note").asText()).isEqualTo("Gọi trước");
        assertThat(edited.get("shippingInfo").get("street").asText()).isEqualTo("1 Lê Lợi");
        JsonNode shipped = null;
        for (String s : List.of("confirmed", "shipping", "completed")) {
            shipped = call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"" + s + "\"}"), 200).get("order");
        }
        assertThat(shipped.get("deliveredAt").isNull()).isFalse();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM order_status_history WHERE order_id = ?", Long.class, id))
                .as("đặt hàng + sửa địa chỉ không tính + 3 lần đổi trạng thái").isEqualTo(4);
        // C3: COD giao thành công → đã thu tiền (đơn + lần thanh toán)
        assertThat(shipped.get("paymentStatus").asText()).isEqualTo("paid");
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE order_id = ?", String.class, id)).isEqualTo("paid");
        assertThat(jdbc.queryForObject("SELECT paid_at IS NOT NULL FROM payments WHERE order_id = ?", Boolean.class, id)).isTrue();
        call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"lost\"}"), 400);

        // Thống kê / báo cáo đọc PostgreSQL
        assertThat(call(auth(get("/api/admin/orders/stats"), adminToken), 200).get("stats").get("totalOrders").asLong())
                .isEqualTo(statsBefore + 1);
        JsonNode reports = call(auth(get("/api/admin/orders/reports?days=7"), adminToken), 200);
        assertThat(reports.toString()).contains("completed");
    }

    @Test
    void loiOBuocLuuDon_toanBoGiaoDichHoan_luotMaVaTonKhoKhongMat() throws Exception {
        Product p = product(200000, 4);
        String code = "HQ" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String couponId = call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"maxUses\":5,\"isActive\":true}"), 201)
                .get("coupon").get("_id").asText();
        String token = customer();

        // Phương thức thanh toán lạ: mã + trừ kho đã chạy, lưu đơn bị từ chối → mọi thứ hoàn nguyên
        call(auth(body(post("/api/orders"), orderJson(p, 2, "0912000002", code, "bitcoin")), token), 400);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT used_count FROM coupons WHERE id = ?", Integer.class, couponId)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM coupon_usages WHERE coupon_id = ?", Long.class, couponId)).isZero();

        // Đặt lại đúng → được; khách KHÔNG tự hủy được (403); shop hủy → hoàn kho + hoàn lượt mã (E3)
        JsonNode o = call(auth(body(post("/api/orders"), orderJson(p, 2, "0912000002", code, "cod")), token), 201).get("order");
        String id = o.get("_id").asText();
        assertThat(jdbc.queryForObject("SELECT order_id FROM coupon_usages WHERE coupon_id = ?", String.class, couponId)).isEqualTo(id);
        assertThat(call(body(auth(put("/api/orders/" + id + "/cancel"), token), "{\"reason\":\"Đổi ý\"}"), 403)
                .get("message").asText()).contains("chỉ được hủy bởi shop");
        assertThat(inventory.getStock(p.getId(), "M")).as("khách gọi hủy → không đổi gì").isEqualTo(2);
        JsonNode cancelled = call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200).get("order");
        assertThat(cancelled.get("orderStatus").asText()).isEqualTo("cancelled");
        assertThat(cancelled.get("cancelledReason").asText()).isEqualTo("Admin hủy đơn");
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT used_count FROM coupons WHERE id = ?", Integer.class, couponId)).isZero();
        assertThat(jdbc.queryForObject("SELECT status FROM payments WHERE order_id = ?", String.class, id)).isEqualTo("cancelled");
        assertThat(jdbc.queryForObject("SELECT to_status FROM order_status_history WHERE order_id = ? ORDER BY id DESC LIMIT 1",
                String.class, id)).isEqualTo("cancelled");
        // Hủy lại đơn đã hủy: không làm gì thêm — không hoàn kho / hoàn lượt lần 2
        call(body(auth(put("/api/admin/orders/" + id + "/status"), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200);
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(4);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE order_id = ? AND delta > 0", Long.class, id)).isEqualTo(1L);
    }

    @Test
    void adminDoiGia_gioCuBiTuChoi_giaMoiThiDuoc_khongPhiShip() throws Exception {
        Product p = product(260000, 10);
        String token = customer();
        String oldCart = orderJson(p, 2, "0912000003", "", "cod");

        // Admin tăng giá qua API quản trị
        call(body(auth(put("/api/products/" + p.getId()), adminToken), "{\"price\":280000}"), 200);
        JsonNode rejected = call(auth(body(post("/api/orders"), oldCart), token), 400);
        assertThat(rejected.get("message").asText()).contains("đã thay đổi").contains("280.000đ");
        assertThat(inventory.getStock(p.getId(), "M")).as("không trừ kho").isEqualTo(10);

        // Giỏ cập nhật giá mới → đặt được; mã 70k: 560k − 70k = 490k, không cộng phí ship
        String code = "HQ" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":70000,\"isActive\":true}"), 201);
        Product updated = products.findById(p.getId()).orElseThrow();
        JsonNode o = call(auth(body(post("/api/orders"), orderJson(updated, 2, "0912000003", code, "cod")), token), 201).get("order");
        assertThat(o.get("itemsPrice").asDouble()).isEqualTo(560000.0);
        assertThat(o.get("discountAmount").asDouble()).isEqualTo(70000.0);
        assertThat(o.get("shippingPrice").asDouble()).isZero();
        assertThat(o.get("totalPrice").asDouble()).isEqualTo(490000.0);
        assertThat(o.get("items").get(0).get("name").asText()).as("tên chụp từ CSDL").isEqualTo("Áo Hồi Quy Đơn");
        assertThat(jdbc.queryForObject("SELECT amount FROM payments WHERE order_id = ?", java.math.BigDecimal.class, o.get("_id").asText()))
                .isEqualByComparingTo("490000");
    }

    @Test
    void mayTrangThai_A4_quaApi_lichSuGhiDungAdmin() throws Exception {
        Product p = product(100000, 10);
        String token = customer();
        String id = call(auth(body(post("/api/orders"), orderJson(p, 1, "0912000004", "", "cod")), token), 201).get("order").get("_id").asText();
        String url = "/api/admin/orders/" + id + "/status";

        JsonNode skip = call(body(auth(put(url), adminToken), "{\"orderStatus\":\"completed\"}"), 400);
        assertThat(skip.get("message").asText()).contains("Chờ xác nhận").contains("lần lượt từng bước");
        call(body(auth(put(url), adminToken), "{\"orderStatus\":\"confirmed\"}"), 200);
        call(body(auth(put(url), adminToken), "{\"orderStatus\":\"confirmed\"}"), 200); // gửi lại → không đổi, không ghi lịch sử
        assertThat(call(body(auth(put(url), adminToken), "{\"orderStatus\":\"pending\"}"), 400).get("message").asText())
                .contains("không được quay lại");
        call(body(auth(put(url), adminToken), "{\"orderStatus\":\"shipping\"}"), 200);

        // Đang giao: khách vẫn không hủy được (403), admin không sửa địa chỉ được
        call(body(auth(put("/api/orders/" + id + "/cancel"), token), "{}"), 403);
        assertThat(call(body(auth(put("/api/admin/orders/" + id + "/shipping"), adminToken), "{\"street\":\"2 Khác\"}"), 400)
                .get("message").asText()).contains("chỉ sửa khi chưa giao");
        call(body(auth(put(url), adminToken), "{\"paymentStatus\":\"refunded\"}"), 400); // chưa thu thì không hoàn tiền

        // Giao thất bại → hủy, hàng về kho (DELIVERY_FAILED); sau đó là trạng thái cuối
        JsonNode cancelled = call(body(auth(put(url), adminToken), "{\"orderStatus\":\"cancelled\"}"), 200).get("order");
        assertThat(cancelled.get("cancelledReason").asText()).isEqualTo("Giao hàng không thành công, hàng về kho");
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(10);
        assertThat(call(body(auth(put(url), adminToken), "{\"orderStatus\":\"completed\"}"), 400).get("message").asText())
                .contains("đơn đã bị hủy");

        List<java.util.Map<String, Object>> h = jdbc.queryForList(
                "SELECT from_status, to_status, changed_by, note FROM order_status_history WHERE order_id = ? ORDER BY id", id);
        assertThat(h).extracting(r -> r.get("from_status") + "→" + r.get("to_status"))
                .containsExactly("null→pending", "pending→confirmed", "confirmed→shipping", "shipping→cancelled");
        assertThat(h.subList(1, 4)).allSatisfy(r -> assertThat(r.get("changed_by")).as("id tài khoản admin, không phải chữ 'admin'")
                .asString().matches("[0-9a-f]{24}"));
        assertThat(h.get(3).get("note")).isEqualTo("Giao hàng không thành công, hàng về kho");
        assertThat(jdbc.queryForObject("SELECT reason FROM inventory_movements WHERE order_id = ? ORDER BY id DESC LIMIT 1", String.class, id))
                .isEqualToIgnoringCase("delivery_failed");
    }
}
