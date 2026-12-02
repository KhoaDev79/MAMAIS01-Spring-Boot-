package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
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
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 7.2 — xóa mềm (B5): sản phẩm / bộ sưu tập bị xóa biến mất ở mọi nơi nhưng vẫn còn trong CSDL (đơn cũ, tồn kho,
 * sổ kho đúng; khôi phục được); JSON không đổi. Đối soát kho dọn tồn kho mồ côi không có lịch sử, có chốt an toàn.
 * Thời gian lưu chuẩn UTC (B6): mọi cột thời gian PostgreSQL là timestamptz.
 */
class SoftDeleteRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired InventoryMirrorService mirror;
    @Autowired MongoTemplate mongo;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private Product product(String category) {
        Product p = new Product();
        p.setName("Áo Xóa Mềm " + UUID.randomUUID().toString().substring(0, 6));
        p.setSlug("ao-xoa-mem-" + UUID.randomUUID());
        p.setPrice(150000.0);
        p.setCategory(category);
        p.setDescription("x");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(5);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private boolean listed(String url, String id) throws Exception {
        for (JsonNode p : call(auth(get(url), adminToken), 200).get("products")) if (p.get("_id").asText().equals(id)) return true;
        return false;
    }

    @Test
    void xoaSanPham_anOMoiNoi_vanConTrongCSDL_donCuNguyenVen_khoiPhucDuoc() throws Exception {
        String cat = "XM" + UUID.randomUUID().toString().substring(0, 4);
        Product p = product(cat);
        String token = registerJson( "{\"name\":\"Khách\",\"email\":\"" + uniqueEmail()
                + "\",\"password\":\"MatKhau#123\"}").get("token").asText();
        String orderId = call(auth(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":150000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0918000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(p.getId())), token), 201).get("order").get("_id").asText();
        long totalBefore = call(auth(get("/api/admin/orders/stats"), adminToken), 200).get("stats").get("totalProducts").asLong();
        JsonNode beforeJson = call(get("/api/products/" + p.getId()), 200).get("product");
        assertThat(beforeJson.has("deletedAt")).as("JSON không thêm trường").isFalse();

        call(auth(delete("/api/products/" + p.getId()), adminToken), 200);

        call(get("/api/products/" + p.getId()), 404);
        call(get("/api/products/slug/" + p.getSlug()), 404);
        assertThat(listed("/api/products?category=" + cat, p.getId())).as("cửa hàng").isFalse();
        assertThat(listed("/api/products?admin=true&category=" + cat, p.getId())).as("trang quản trị").isFalse();
        call(auth(put("/api/products/" + p.getId()), adminToken).contentType("application/json").content("{\"price\":1}"), 404);
        assertThat(call(auth(get("/api/admin/orders/stats"), adminToken), 200).get("stats").get("totalProducts").asLong())
                .isEqualTo(totalBefore - 1);
        assertThat(call(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":150000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0918000002","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(p.getId())), 400).get("message").asText()).contains("ngừng bán");

        Product stored = mongo.findById(p.getId(), Product.class);
        assertThat(stored).as("vẫn còn trong MongoDB").isNotNull();
        assertThat(stored.getDeletedAt()).isNotNull();
        assertThat(inventory.getStock(p.getId(), "M")).as("tồn kho giữ nguyên").isEqualTo(4);
        assertThat(call(auth(get("/api/orders/" + orderId), token), 200).get("order").get("items").get(0).get("name").asText())
                .as("đơn cũ vẫn xem được, ảnh chụp món còn nguyên").startsWith("Áo Xóa Mềm");
        assertThat(mirror.reconcile(false).orphanInventory()).as("xóa mềm không tạo tồn kho mồ côi").isZero();

        JsonNode restored = call(auth(post("/api/products/" + p.getId() + "/restore"), adminToken), 200).get("product");
        assertThat(restored.get("isActive").asBoolean()).as("khôi phục ở trạng thái ẨN").isFalse();
        assertThat(listed("/api/products?admin=true&category=" + cat, p.getId())).isTrue();
        assertThat(listed("/api/products?category=" + cat, p.getId())).isFalse();
        call(auth(post("/api/products/" + p.getId() + "/restore"), adminToken), 404);
    }

    @Test
    void xoaBoSuuTap_anOTrangChuVaQuanTri_vanConTrongCSDL() throws Exception {
        String title = "BST Xóa " + UUID.randomUUID().toString().substring(0, 6);
        String id = call(body(auth(post("/api/collections"), adminToken),
                "{\"title\":\"" + title + "\",\"imageUrl\":\"https://img\",\"isActive\":true}"), 201).get("collection").get("_id").asText();
        call(auth(delete("/api/collections/" + id), adminToken), 200);
        assertThat(call(get("/api/collections"), 200).toString()).doesNotContain(title);
        assertThat(call(auth(get("/api/collections").param("admin", "true"), adminToken), 200).toString()).doesNotContain(title);
        assertThat(mongo.findById(id, com.mamais01.backend.model.Collection.class)).isNotNull();
        call(auth(delete("/api/collections/" + id), adminToken), 404);
    }

    /** Form sửa bộ sưu tập không gửi trạng thái ẩn / hiện → bộ sưu tập đang ẩn phải VẪN ẨN (trước đây tự hiện lại). */
    @Test
    void suaBoSuuTapDangAn_khongGuiTrangThai_vanAn() throws Exception {
        String title = "BST Ẩn " + UUID.randomUUID().toString().substring(0, 6);
        String id = call(body(auth(post("/api/collections"), adminToken),
                "{\"title\":\"" + title + "\",\"imageUrl\":\"https://img\"}"), 201).get("collection").get("_id").asText();
        // Ẩn (cả 2 cách viết khóa đều nhận)
        assertThat(call(body(auth(put("/api/collections/" + id), adminToken), "{\"isActive\":false}"), 200)
                .get("collection").get("active").asBoolean()).isFalse();

        // Sửa như form admin: chỉ gửi tên / ảnh / link / vị trí
        JsonNode edited = call(body(auth(put("/api/collections/" + id), adminToken),
                "{\"title\":\"" + title + " mới\",\"imageUrl\":\"https://img2\",\"link\":\"/shop\",\"position\":2}"), 200)
                .get("collection");
        assertThat(edited.get("active").asBoolean()).isFalse();
        assertThat(edited.get("title").asText()).isEqualTo(title + " mới");
        assertThat(call(get("/api/collections"), 200).toString()).doesNotContain(title);

        // Hiện lại bằng khóa "active"; giá trị không phải true / false → 400
        assertThat(call(body(auth(put("/api/collections/" + id), adminToken), "{\"active\":true}"), 200)
                .get("collection").get("active").asBoolean()).isTrue();
        call(body(auth(put("/api/collections/" + id), adminToken), "{\"isActive\":\"abc\"}"), 400);
        call(auth(delete("/api/collections/" + id), adminToken), 200);
    }

    @Test
    void doiSoat_donTonKhoMoCoiKhongLichSu_giuLaiNeuCoSoKho() {
        String ghost = new ObjectId().toHexString();
        String ghostWithHistory = new ObjectId().toHexString();
        jdbc.update("INSERT INTO product_sales (product_id, sold, updated_at) VALUES (?, 3, now())", ghost);
        Variant v = new Variant();
        v.setSize("L");
        v.setStock(2);
        inventory.syncVariantsFromAdmin(ghostWithHistory, List.of(v), "admin"); // tồn kho > 0 → có dòng sổ kho

        var report = mirror.reconcile(false);
        assertThat(report.orphanInventory()).isGreaterThanOrEqualTo(2);
        assertThat(report.orphanRemoved()).as("chỉ báo cáo khi không bật sửa").isZero();
        assertThat(mirror.reconcile(true).orphanRemoved()).isGreaterThanOrEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_sales WHERE product_id = ?", Long.class, ghost)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM product_variants WHERE product_id = ?", Long.class, ghostWithHistory))
                .as("có sổ kho → giữ lại làm bằng chứng").isEqualTo(1);
        jdbc.update("DELETE FROM inventory_movements WHERE product_id = ?", ghostWithHistory);
        jdbc.update("DELETE FROM product_variants WHERE product_id = ?", ghostWithHistory);
    }

    @Test
    void B6_moiCotThoiGianLuuKemMuiGio() {
        List<String> naive = jdbc.queryForList("SELECT table_name || '.' || column_name FROM information_schema.columns "
                + "WHERE table_schema = 'public' AND data_type = 'timestamp without time zone' "
                + "AND table_name <> 'flyway_schema_history'", String.class); // bảng nội bộ của công cụ Flyway, không phải dữ liệu
        assertThat(naive).as("cột thời gian không múi giờ (dễ lệch giờ)").isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' "
                + "AND data_type = 'timestamp with time zone'", Long.class)).isGreaterThan(20);
    }
}
