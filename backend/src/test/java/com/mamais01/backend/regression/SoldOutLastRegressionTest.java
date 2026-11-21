package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Cửa hàng: món hết hàng (mọi size = 0) luôn dồn về cuối danh sách, dù khách sắp xếp kiểu gì; trong nhóm còn hàng /
 * hết hàng vẫn đúng cách sắp khách chọn, và phân trang tính trên thứ tự đó.
 */
class SoldOutLastRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;

    private String adminToken;
    private final String collection = new ObjectId().toHexString();

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private String create(int price, int stockM, int stockL) throws Exception {
        String name = "Ao Thu " + UUID.randomUUID().toString().substring(0, 8);
        return call(body(auth(post("/api/products"), adminToken), """
                {"name":"%s","price":%d,"description":"Thử","category":"TOPS","collectionIds":["%s"],
                 "variants":[{"size":"M","stock":%d},{"size":"L","stock":%d}]}"""
                .formatted(name, price, collection, stockM, stockL)), 201).get("product").get("_id").asText();
    }

    private List<String> list(String sort, String order, int page, int limit) throws Exception {
        JsonNode res = call(get("/api/products").param("collection", collection).param("sort", sort).param("order", order)
                .param("page", String.valueOf(page)).param("limit", String.valueOf(limit)), 200);
        return res.get("products").findValuesAsText("_id");
    }

    @Test
    void hetHang_luonONhomCuoi() throws Exception {
        String soldOutCheap = create(100_000, 0, 0);
        String cheap = create(200_000, 0, 3); // còn 1 size vẫn là còn hàng
        String soldOutPricey = create(250_000, 0, 0);
        String pricey = create(300_000, 2, 0);

        assertThat(list("price", "asc", 1, 12)).containsExactly(cheap, pricey, soldOutCheap, soldOutPricey);
        assertThat(list("price", "desc", 1, 12)).containsExactly(pricey, cheap, soldOutPricey, soldOutCheap);
        // Phân trang theo đúng thứ tự trên: trang 2 (2 món / trang) chỉ còn món hết hàng
        assertThat(list("price", "asc", 2, 2)).containsExactly(soldOutCheap, soldOutPricey);
    }
}
