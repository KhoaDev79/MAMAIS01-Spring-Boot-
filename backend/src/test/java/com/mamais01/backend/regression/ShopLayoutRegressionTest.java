package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/** Bố cục trang Shop do admin xếp (Admin → Product Grid): lưu / đọc công khai / kiểm tra hợp lệ / bỏ. */
class ShopLayoutRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;

    private String adminToken;
    private final List<String> ids = new ArrayList<>();

    @BeforeEach
    void setUp() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
        for (int i = 0; i < 10; i++) {
            Product p = new Product();
            p.setName("Áo Bố Cục " + i);
            p.setSlug("ao-bo-cuc-" + UUID.randomUUID());
            p.setPrice(100000.0);
            ids.add(products.save(p).getId());
        }
    }

    @AfterEach
    void clear() throws Exception {
        call(auth(delete("/api/admin/shop-layout"), adminToken), 200);
    }

    private static String q(List<String> list) {
        return list.stream().map(s -> "\"" + s + "\"").collect(Collectors.joining(",", "[", "]"));
    }

    private String body(String... blocks) {
        return "{\"blocks\":[" + String.join(",", blocks) + "]}";
    }

    private String block(String type, List<String> productIds) {
        return block(type, productIds, 0);
    }

    /** Khối kèm n ảnh hợp lệ (https). */
    private String block(String type, List<String> productIds, int images) {
        String imgs = java.util.stream.IntStream.range(0, images)
                .mapToObj(i -> "{\"url\":\"https://res.cloudinary.com/x/anh" + i + ".jpg\",\"link\":\"/collections/abc\",\"caption\":\"Mùa hè\"}")
                .collect(Collectors.joining(",", "[", "]"));
        return "{\"type\":\"" + type + "\",\"productIds\":" + q(productIds) + ",\"images\":" + imgs + "}";
    }

    private String imageBlock(String type, String imageJson) {
        return "{\"type\":\"" + type + "\",\"productIds\":[],\"images\":[" + imageJson + "]}";
    }

    @Test
    void luu_docCongKhai_boVeTuDong() throws Exception {
        assertThat(call(get("/api/shop-layout"), 200).get("layout").isNull()).as("chưa xếp → null").isTrue();

        // Dải kéo ngang cần ≥ 5 sản phẩm → từ chối
        String railTooShort = body(block("grid1", ids.subList(2, 6)), block("rail", ids.subList(6, 10)));
        call(body(auth(put("/api/admin/shop-layout"), adminToken), railTooShort), 400);

        String ok = body(block("featureLeft", ids.subList(0, 2), 1), block("strip", List.of(), 4), block("grid1", ids.subList(2, 6)),
                block("bannerFull", List.of(), 1), block("tallRight", ids.subList(6, 10), 1), block("strip", List.of(), 4));
        JsonNode saved = call(body(auth(put("/api/admin/shop-layout"), adminToken), ok), 200).get("layout");
        assertThat(saved.get("blocks")).hasSize(6);

        JsonNode pub = call(get("/api/shop-layout"), 200).get("layout");
        assertThat(pub.get("blocks").get(0).get("type").asText()).isEqualTo("featureLeft");
        assertThat(pub.get("blocks").get(0).get("productIds").get(1).asText()).isEqualTo(ids.get(1));
        assertThat(pub.get("blocks").get(1).get("type").asText()).isEqualTo("strip");
        JsonNode img = pub.get("blocks").get(0).get("images").get(0);
        assertThat(img.get("url").asText()).startsWith("https://");
        assertThat(img.get("link").asText()).isEqualTo("/collections/abc");
        assertThat(img.get("caption").asText()).isEqualTo("Mùa hè");

        call(auth(delete("/api/admin/shop-layout"), adminToken), 200);
        assertThat(call(get("/api/shop-layout"), 200).get("layout").isNull()).as("bỏ → về tự động").isTrue();
    }

    @Test
    void kiemTraHopLe() throws Exception {
        String url = "/api/admin/shop-layout";
        // sai số sản phẩm của khối
        call(body(auth(put(url), adminToken), body(block("grid1", ids.subList(0, 3)))), 400);
        // loại khối lạ
        call(body(auth(put(url), adminToken), body(block("banner", ids.subList(0, 2)))), 400);
        // 1 sản phẩm xếp 2 lần
        call(body(auth(put(url), adminToken), body(block("big", ids.subList(0, 2)), block("big", List.of(ids.get(1), ids.get(2))))), 400);
        // khối ảnh: thiếu ảnh / ảnh không phải https / link lạ / chú thích quá dài
        call(body(auth(put(url), adminToken), body(block("featureLeft", ids.subList(0, 2), 0))), 400);
        call(body(auth(put(url), adminToken), body(imageBlock("banner", "{\"url\":\"http://x/a.jpg\"}"))), 400);
        call(body(auth(put(url), adminToken), body(imageBlock("banner", "{\"url\":\"https://x/a.jpg\",\"link\":\"javascript:alert(1)\"}"))), 400);
        call(body(auth(put(url), adminToken), body(imageBlock("banner", "{\"url\":\"https://x/a.jpg\",\"link\":\"//evil.com\"}"))), 400);
        call(body(auth(put(url), adminToken), body(imageBlock("banner", "{\"url\":\"https://x/a.jpg\",\"caption\":\"" + "x".repeat(81) + "\"}"))), 400);
        call(body(auth(put(url), adminToken), body(imageBlock("banner", "{\"url\":\"\"}"))), 400);
        // khối ảnh không nhận sản phẩm
        call(body(auth(put(url), adminToken), body(block("duo", ids.subList(0, 1), 2))), 400);
        // sản phẩm không tồn tại / đã xóa
        call(body(auth(put(url), adminToken), body(block("big", List.of(ids.get(0), new ObjectId().toHexString())))), 400);
        Product gone = products.findById(ids.get(1)).orElseThrow();
        gone.setDeletedAt(Instant.now());
        products.save(gone);
        call(body(auth(put(url), adminToken), body(block("big", ids.subList(0, 2)))), 400);
        // rỗng
        call(body(auth(put(url), adminToken), "{\"blocks\":[]}"), 400);
    }

    @Test
    void khachKhongSuaDuoc() throws Exception {
        String customer = registerJson("{\"name\":\"K\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();
        call(body(auth(put("/api/admin/shop-layout"), customer), body(block("big", ids.subList(0, 2)))), 403);
        call(auth(delete("/api/admin/shop-layout"), customer), 403);
    }
}
