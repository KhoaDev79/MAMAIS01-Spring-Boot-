package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Sản phẩm không chia size (phụ kiện): luôn đúng 1 biến thể "ONE SIZE" (khách chỉ chọn số lượng), tồn kho PostgreSQL khớp;
 * tắt size ở sản phẩm đang có size → gộp tồn kho các size cũ. Gắn sản phẩm vào bộ sưu tập → /api/products?collection= lọc đúng.
 */
class ProductSizeCollectionRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired JdbcTemplate jdbc;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private JsonNode create(String extraJson) throws Exception {
        String name = "Phụ Kiện " + UUID.randomUUID().toString().substring(0, 8);
        return call(body(auth(post("/api/products"), adminToken), """
                {"name":"%s","price":150000,"description":"Thử","category":"ACCESSORIES",%s}"""
                .formatted(name, extraJson)), 201).get("product");
    }

    private int pgStock(String productId, String size) {
        Integer n = jdbc.queryForObject("SELECT stock FROM product_variants WHERE product_id = ? AND size = ?",
                Integer.class, productId, size);
        return n == null ? -1 : n;
    }

    @Test
    void khongChiaSize_motBienTheOneSize() throws Exception {
        // Gửi nhầm nhiều size kèm hasSizes=false → server gộp thành 1 biến thể ONE SIZE (tồn kho cộng lại)
        JsonNode p = create("""
                "hasSizes":false,"variants":[{"size":"S","stock":2},{"size":"M","stock":3}]""");
        assertThat(p.get("hasSizes").asBoolean()).isFalse();
        assertThat(p.get("variants")).hasSize(1);
        assertThat(p.get("variants").get(0).get("size").asText()).isEqualTo("ONE SIZE");
        assertThat(p.get("variants").get(0).get("stock").asInt()).isEqualTo(5);
        assertThat(pgStock(p.get("_id").asText(), "ONE SIZE")).isEqualTo(5);
    }

    @Test
    void tatSizeSanPhamDangCoSize_gopTonKho() throws Exception {
        JsonNode p = create("""
                "variants":[{"size":"S","stock":4},{"size":"L","stock":1}]""");
        String id = p.get("_id").asText();
        assertThat(p.get("hasSizes").asBoolean()).as("mặc định có size").isTrue();

        JsonNode updated = call(body(auth(put("/api/products/" + id), adminToken), "{\"hasSizes\":false}"), 200).get("product");
        assertThat(updated.get("variants").findValuesAsText("size")).contains("ONE SIZE");
        assertThat(pgStock(id, "ONE SIZE")).isEqualTo(5);
        assertThat(pgStock(id, "S")).as("size cũ về 0, có ghi sổ kho").isZero();
    }

    @Test
    void ganBoSuuTap_locTheoCollection() throws Exception {
        String col = new ObjectId().toHexString();
        String inCol = create("\"collectionIds\":[\"" + col + "\",\"" + col + "\",\" \"],\"variants\":[{\"size\":\"M\",\"stock\":1}]")
                .get("_id").asText();
        create("\"variants\":[{\"size\":\"M\",\"stock\":1}]");

        JsonNode list = call(get("/api/products").param("collection", col), 200);
        assertThat(list.get("products").findValuesAsText("_id")).containsExactly(inCol);
        assertThat(list.get("products").get(0).get("collectionIds")).as("bỏ trùng / trống").hasSize(1);
    }
}
