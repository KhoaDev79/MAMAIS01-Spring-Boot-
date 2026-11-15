package com.mamais01.backend.regression;

import com.mamais01.backend.inventory.service.InventoryMirrorService;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.ThreadLocalRandom;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 5.9 — tranh chấp thật trên cả ứng dụng (API → PostgreSQL), mọi request xuất phát CÙNG LÚC (chốt chờ chung).
 * Sau mỗi kịch bản kiểm tra bất biến: không bán vượt, không dùng mã quá lượt, không hoàn kho / hoàn lượt 2 lần,
 * lịch sử trạng thái không có 2 lần chuyển từ cùng 1 trạng thái, sổ kho khớp tồn kho, không có dữ liệu mồ côi.
 */
class ConcurrencyRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired InventoryMirrorService mirror;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;
    private String admin2Token;

    @BeforeEach
    void admins() {
        adminToken = jwt.generateToken(admin());
        admin2Token = jwt.generateToken(admin());
    }

    private String admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        return id;
    }

    private Product product(int stock) {
        Product p = new Product();
        p.setName("Áo Tranh Chấp");
        p.setSlug("ao-tc-" + UUID.randomUUID());
        p.setPrice(300000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private String customer() throws Exception {
        return call(body(post("/api/auth/register"),
                "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
    }

    private static String orderJson(Product p, int qty, String phone, String coupon) {
        return """
                {"items":[{"product":"%s","name":"Áo","price":300000,"size":"M","qty":%d}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"%s","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":"%s"}""".formatted(p.getId(), qty, phone, coupon);
    }

    private static String phone() {
        return "09" + String.format("%08d", ThreadLocalRandom.current().nextInt(100_000_000));
    }

    /** Chạy mọi request CÙNG LÚC: tất cả chờ ở 1 chốt rồi mới gửi. */
    private List<MvcResult> concurrently(List<MockHttpServletRequestBuilder> requests) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(requests.size());
        CountDownLatch go = new CountDownLatch(1);
        try {
            List<Callable<MvcResult>> tasks = new ArrayList<>();
            for (var r : requests) {
                tasks.add(() -> {
                    go.await();
                    return mvc.perform(r).andReturn();
                });
            }
            List<Future<MvcResult>> futures = new ArrayList<>();
            for (var t : tasks) futures.add(pool.submit(t));
            go.countDown();
            List<MvcResult> out = new ArrayList<>();
            for (var f : futures) out.add(f.get(60, TimeUnit.SECONDS));
            return out;
        } finally {
            pool.shutdownNow();
        }
    }

    private static long status(List<MvcResult> results, int code) {
        return results.stream().filter(r -> r.getResponse().getStatus() == code).count();
    }

    private static List<Integer> codes(List<MvcResult> results) {
        return results.stream().map(r -> r.getResponse().getStatus()).sorted().toList();
    }

    private long ordersOf(Product p) {
        return jdbc.queryForObject("SELECT count(DISTINCT order_id) FROM order_items WHERE product_id = ?", Long.class, p.getId());
    }

    /** Sổ kho khớp tồn kho của sản phẩm (đối soát bằng chính công cụ hằng giờ) + tồn = ban đầu − SL đơn chưa hủy. */
    private void assertStockConsistent(Product p, int initial) {
        long sold = jdbc.queryForObject("SELECT coalesce(sum(i.qty), 0) FROM order_items i JOIN orders o ON o.id = i.order_id "
                + "WHERE i.product_id = ? AND o.order_status <> 'cancelled'", Long.class, p.getId());
        int stock = inventory.getStock(p.getId(), "M");
        assertThat(stock).as("tồn kho không âm").isGreaterThanOrEqualTo(0);
        assertThat(stock).as("tồn = ban đầu − số lượng của đơn chưa hủy").isEqualTo(initial - sold);
        assertThat(mirror.reconcile(false).ledgerMismatches()).as("sổ kho khớp tồn kho").isZero();
    }

    private void assertNoOrphans() {
        assertThat(jdbc.queryForObject("SELECT count(*) FROM coupon_usages cu WHERE order_id IS NOT NULL "
                + "AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = cu.order_id)", Long.class)).as("lượt mã mồ côi").isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM idempotency_keys WHERE order_id IS NULL", Long.class))
                .as("khóa chống trùng treo").isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events e WHERE e.event_type LIKE 'Order%Email' "
                + "AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = e.aggregate_id)", Long.class)).as("email cho đơn không tồn tại").isZero();
    }

    @Test
    void tamKhachTranh2MonCuoi_maChiCon1Luot_khongBanVuot_khongDungMaQuaLuot() throws Exception {
        Product p = product(2);
        String code = "TC" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        call(body(auth(post("/api/admin/coupons"), adminToken),
                "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":50000,\"maxUses\":1,\"isActive\":true}"), 201);
        List<MockHttpServletRequestBuilder> reqs = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            String json = orderJson(p, 1, phone(), i % 2 == 0 ? code : ""); // nửa có mã, nửa không
            reqs.add(auth(body(post("/api/orders"), json), customer()));
        }

        List<MvcResult> results = concurrently(reqs);
        assertThat(status(results, 201)).as("đúng 2 đơn thành công (còn 2 cái) — " + codes(results)).isEqualTo(2);
        assertThat(status(results, 400)).isEqualTo(6);
        assertThat(inventory.getStock(p.getId(), "M")).isZero();
        assertThat(ordersOf(p)).isEqualTo(2);
        int used = jdbc.queryForObject("SELECT used_count FROM coupons WHERE code = ?", Integer.class, code);
        long usages = jdbc.queryForObject("SELECT count(*) FROM coupon_usages cu JOIN coupons c ON c.id = cu.coupon_id "
                + "WHERE c.code = ? AND cu.released_at IS NULL", Long.class, code);
        assertThat(used).as("mã tối đa 1 lượt").isLessThanOrEqualTo(1).isEqualTo((int) usages);
        long discounted = jdbc.queryForObject("SELECT count(*) FROM orders WHERE coupon_code = ?", Long.class, code);
        assertThat(discounted).as("số đơn được giảm = số lượt mã").isEqualTo(usages);
        assertStockConsistent(p, 2);
        assertNoOrphans();
    }

    private String placeOrder(Product p, String token, String coupon) throws Exception {
        return call(auth(body(post("/api/orders"), orderJson(p, 2, phone(), coupon)), token), 201).get("order").get("_id").asText();
    }

    private MockHttpServletRequestBuilder setStatus(String id, String token, String status) {
        return auth(body(put("/api/admin/orders/" + id + "/status"), "{\"orderStatus\":\"" + status + "\"}"), token);
    }

    @Test
    void haiAdminCungDoi1Don_xacNhanVaHuy_chi1NguoiThang_hoanKhoToiDa1Lan() throws Exception {
        for (int round = 0; round < 5; round++) {
            Product p = product(10);
            String id = placeOrder(p, customer(), "");

            List<MvcResult> results = concurrently(List.of(setStatus(id, adminToken, "confirmed"), setStatus(id, admin2Token, "cancelled")));
            assertThat(status(results, 200)).as("ít nhất 1 người thắng — " + codes(results)).isGreaterThanOrEqualTo(1);
            assertThat(results).allSatisfy(r -> assertThat(r.getResponse().getStatus()).as(r.getResponse().getContentAsString())
                    .isIn(200, 400, 409));

            String finalStatus = jdbc.queryForObject("SELECT order_status FROM orders WHERE id = ?", String.class, id);
            List<String> transitions = jdbc.queryForList("SELECT coalesce(from_status, '∅') || '→' || to_status FROM order_status_history "
                    + "WHERE order_id = ? ORDER BY id", String.class, id);
            assertThat(transitions).as("không có 2 lần chuyển cùng xuất phát từ 1 trạng thái").doesNotHaveDuplicates()
                    .filteredOn(t -> t.startsWith("pending→")).hasSize(1);
            assertThat(transitions.get(transitions.size() - 1)).endsWith("→" + finalStatus);
            long releases = jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE order_id = ? AND delta > 0",
                    Long.class, id);
            assertThat(releases).as("hoàn kho đúng 0 hoặc 1 lần").isEqualTo("cancelled".equals(finalStatus) ? 1 : 0);
            assertStockConsistent(p, 10);
        }
    }

    @Test
    void adminHuy3LanCungLuc_vaAdminChuyenDangGiao_ketQuaNhatQuan() throws Exception {
        for (int round = 0; round < 5; round++) {
            Product p = product(10);
            String code = "HC" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
            call(body(auth(post("/api/admin/coupons"), adminToken),
                    "{\"code\":\"" + code + "\",\"discountType\":\"fixed\",\"discountValue\":10000,\"maxUses\":5,\"isActive\":true}"), 201);
            String token = customer();
            String id = placeOrder(p, token, code);
            call(setStatus(id, adminToken, "confirmed"), 200);

            List<MockHttpServletRequestBuilder> reqs = new ArrayList<>();
            for (int i = 0; i < 3; i++) reqs.add(setStatus(id, i % 2 == 0 ? adminToken : admin2Token, "cancelled"));
            reqs.add(setStatus(id, admin2Token, "shipping"));
            List<MvcResult> results = concurrently(reqs);
            assertThat(results).allSatisfy(r -> assertThat(r.getResponse().getStatus()).isIn(200, 400, 409));

            String finalStatus = jdbc.queryForObject("SELECT order_status FROM orders WHERE id = ?", String.class, id);
            assertThat(finalStatus).isIn("cancelled", "shipping");
            long releases = jdbc.queryForObject("SELECT count(*) FROM inventory_movements WHERE order_id = ? AND delta > 0",
                    Long.class, id);
            int used = jdbc.queryForObject("SELECT used_count FROM coupons WHERE code = ?", Integer.class, code);
            if ("cancelled".equals(finalStatus)) {
                assertThat(releases).as("hủy → hoàn kho đúng 1 lần").isEqualTo(1);
                // Hủy trùng của admin là thao tác không đổi gì (200). Nếu lệnh "đang giao" chạy trước thì lần hủy sau là
                // GIAO KHÔNG THÀNH CÔNG: hoàn kho nhưng không trả lượt mã (E3)
                String reason = jdbc.queryForObject("SELECT reason FROM inventory_movements WHERE order_id = ? AND delta > 0",
                        String.class, id);
                if ("DELIVERY_FAILED".equals(reason)) assertThat(used).as("giao không thành công → giữ lượt mã").isEqualTo(1);
                else assertThat(used).as("hủy trước khi giao → trả lượt mã đúng 1 lần").isZero();
            } else {
                assertThat(releases).as("đang giao → không hoàn kho").isZero();
                assertThat(used).isEqualTo(1);
            }
            assertStockConsistent(p, 10);
        }
        assertNoOrphans();
    }

    @Test
    void taiHonHop_datHuyDoiTrangThaiCungLuc_soSachKhopCuoiCung() throws Exception {
        Product p = product(15);
        List<String> tokens = new ArrayList<>();
        List<String> placed = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            String t = customer();
            tokens.add(t);
            placed.add(placeOrder(p, t, ""));
        }
        List<MockHttpServletRequestBuilder> reqs = new ArrayList<>();
        for (int i = 0; i < 6; i++) reqs.add(auth(body(post("/api/orders"), orderJson(p, 2, phone(), "")), customer()));
        for (int i = 0; i < 4; i++) reqs.add(setStatus(placed.get(i), i % 2 == 0 ? admin2Token : adminToken, "cancelled"));
        for (int i = 0; i < 4; i++) reqs.add(setStatus(placed.get(i), i % 2 == 0 ? adminToken : admin2Token, "confirmed"));
        String k = UUID.randomUUID().toString().replace("-", "");
        String dupJson = orderJson(p, 1, "0915000099", "");
        String dupToken = customer();
        for (int i = 0; i < 3; i++) reqs.add(auth(body(post("/api/orders"), dupJson), dupToken).header("Idempotency-Key", k));

        List<MvcResult> results = concurrently(reqs);
        assertThat(results).allSatisfy(r -> assertThat(r.getResponse().getStatus()).as(r.getResponse().getContentAsString())
                .isIn(200, 201, 400, 409));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM idempotency_keys WHERE key = ? AND order_id IS NOT NULL", Long.class, k))
                .as("3 lần gửi cùng khóa → tối đa 1 đơn").isLessThanOrEqualTo(1);
        Map<String, Object> dup = jdbc.queryForMap("SELECT count(*) AS n FROM orders WHERE ship_phone = '0915000099'");
        assertThat((Long) dup.get("n")).isLessThanOrEqualTo(1);
        assertStockConsistent(p, 15);
        assertNoOrphans();
    }
}
