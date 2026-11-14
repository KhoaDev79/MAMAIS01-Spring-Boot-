package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.common.outbox.OutboxPublisher;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 6.1: cache Redis cho API công khai của cửa hàng — lần 2 lấy từ cache (nội dung y hệt), và khách thấy dữ liệu MỚI
 * ngay khi admin sửa sản phẩm / bộ sưu tập hoặc tồn kho đổi do đặt hàng; trang quản trị không dùng cache.
 */
class CatalogCacheRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired OutboxPublisher outbox;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private Product product(String category, int stock) {
        Product p = new Product();
        p.setName("Áo Cache " + UUID.randomUUID().toString().substring(0, 6));
        p.setSlug("ao-cache-" + UUID.randomUUID());
        p.setPrice(200000.0);
        p.setCategory(category);
        p.setDescription("x");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(stock);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        outbox.publishBatch();
        return saved;
    }

    private MvcResult fetch(MockHttpServletRequestBuilder req) throws Exception {
        MvcResult r = mvc.perform(req).andReturn();
        assertThat(r.getResponse().getStatus()).isEqualTo(200);
        return r;
    }

    private static String cacheHeader(MvcResult r) {
        return r.getResponse().getHeader("X-Cache");
    }

    private JsonNode bodyOf(MvcResult r) throws Exception {
        return json.readTree(r.getResponse().getContentAsString());
    }

    private int stockOn(JsonNode product) {
        for (JsonNode v : product.get("variants")) if ("M".equals(v.get("size").asText())) return v.get("stock").asInt();
        throw new AssertionError("không có size M");
    }

    @Test
    void lan2LayTuCache_noiDungYHet_adminSuaGia_khachThayGiaMoiNgay() throws Exception {
        Product p = product("CACHE" + UUID.randomUUID().toString().substring(0, 4), 5);
        MvcResult a = fetch(get("/api/products/" + p.getId()));
        MvcResult b = fetch(get("/api/products/" + p.getId()));
        assertThat(cacheHeader(a)).isEqualTo("MISS");
        assertThat(cacheHeader(b)).isEqualTo("HIT");
        assertThat(bodyOf(b)).as("cache trả đúng nội dung JSON như CSDL").isEqualTo(bodyOf(a));
        assertThat(cacheHeader(fetch(get("/api/products/slug/" + p.getSlug())))).isEqualTo("MISS");
        assertThat(cacheHeader(fetch(get("/api/products/slug/" + p.getSlug())))).isEqualTo("HIT");

        call(body(auth(put("/api/products/" + p.getId()), adminToken), "{\"price\":180000}"), 200);
        MvcResult c = fetch(get("/api/products/" + p.getId()));
        assertThat(cacheHeader(c)).as("admin sửa → bỏ cache").isEqualTo("MISS");
        assertThat(bodyOf(c).get("product").get("price").asDouble()).isEqualTo(180000.0);
        assertThat(bodyOf(fetch(get("/api/products/slug/" + p.getSlug()))).get("product").get("price").asDouble()).isEqualTo(180000.0);
    }

    @Test
    void datHang_tonKhoDoi_trangSanPhamVaLocConHangCapNhatNgay() throws Exception {
        String cat = "CACHE" + UUID.randomUUID().toString().substring(0, 4);
        Product p = product(cat, 1);
        String listUrl = "/api/products?category=" + cat + "&availability=in-stock";
        assertThat(stockOn(bodyOf(fetch(get("/api/products/" + p.getId()))).get("product"))).isEqualTo(1);
        fetch(get("/api/products/" + p.getId())); // đã nằm trong cache
        assertThat(bodyOf(fetch(get(listUrl))).get("products")).hasSize(1);
        assertThat(cacheHeader(fetch(get(listUrl)))).isEqualTo("HIT");

        call(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"Áo","price":200000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0916000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(p.getId())), 201);

        MvcResult detail = fetch(get("/api/products/" + p.getId()));
        assertThat(cacheHeader(detail)).isEqualTo("MISS");
        assertThat(stockOn(bodyOf(detail).get("product"))).as("hết hàng hiện NGAY, không phải chờ cache hết hạn").isZero();

        outbox.publishBatch(); // bản sao MongoDB (lọc còn hàng) được đồng bộ → bỏ cache lần nữa
        assertThat(bodyOf(fetch(get(listUrl))).get("products")).as("lọc còn hàng không còn sản phẩm hết hàng").isEmpty();
    }

    @Test
    void boSuuTap_adminSua_khachThayNgay_quanTriKhongDungCache() throws Exception {
        fetch(get("/api/collections"));
        assertThat(cacheHeader(fetch(get("/api/collections")))).isEqualTo("HIT");
        String title = "BST Cache " + UUID.randomUUID().toString().substring(0, 6);
        call(body(auth(post("/api/collections"), adminToken),
                "{\"title\":\"" + title + "\",\"imageUrl\":\"https://img\",\"isActive\":true}"), 201);
        MvcResult after = fetch(get("/api/collections"));
        assertThat(cacheHeader(after)).isEqualTo("MISS");
        assertThat(after.getResponse().getContentAsString()).contains(title);

        MvcResult admin = fetch(auth(get("/api/collections").param("admin", "true"), adminToken));
        assertThat(cacheHeader(admin)).as("trang quản trị luôn đọc mới").isNull();
        assertThat(cacheHeader(fetch(auth(get("/api/products").param("admin", "true"), adminToken)))).isNull();
    }

    @Test
    void sanPhamKhongTonTai_khongCacheLoi404() throws Exception {
        String missing = new ObjectId().toHexString();
        assertThat(mvc.perform(get("/api/products/" + missing)).andReturn().getResponse().getStatus()).isEqualTo(404);
        assertThat(mvc.perform(get("/api/products/" + missing)).andReturn().getResponse().getStatus()).isEqualTo(404);
    }
}
