package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Tìm sản phẩm không phân biệt dấu (MongoDB thật) + API đánh giá sản phẩm đã gỡ. */
class ProductSearchRegressionTest extends FullAppTestBase {

    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;
    @Autowired UserImportService users;

    private Product product(String name) {
        Product p = new Product();
        p.setName(name);
        p.setSlug("tim-kiem-" + UUID.randomUUID());
        p.setPrice(150000.0);
        p.setCategory("ao");
        p.setDescription("Mô tả");
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(5);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private List<String> searchIds(String q) throws Exception {
        List<String> ids = new ArrayList<>();
        for (JsonNode p : call(get("/api/products").param("search", q).param("limit", "100"), 200).get("products")) {
            ids.add(p.get("_id").asText());
        }
        return ids;
    }

    @Test
    void timKhongDau_raSanPhamCoDau() throws Exception {
        String tag = UUID.randomUUID().toString().replaceAll("[^0-9]", "").substring(0, 6); // chỉ số → không đụng dấu
        Product ao = product("Áo Thùn Đặc Biệt " + tag);
        Product dam = product("Đầm Suông " + tag);

        assertThat(searchIds("ao thun dac biet " + tag)).contains(ao.getId());
        assertThat(searchIds("AO THUN DAC BIET " + tag)).contains(ao.getId());
        assertThat(searchIds("Áo Thùn Đặc Biệt " + tag)).contains(ao.getId()); // gõ có dấu vẫn ra như cũ
        assertThat(searchIds("dam suong " + tag)).contains(dam.getId()).doesNotContain(ao.getId());
        assertThat(searchIds("ao so mi " + tag)).doesNotContain(ao.getId(), dam.getId());
    }

    @Test
    void apiDanhGiaSanPham_daGo() throws Exception {
        Product p = product("Áo Đánh Giá " + UUID.randomUUID().toString().substring(0, 6));
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Khách", uniqueEmail(), "$2a$10$x", "user", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        String token = jwt.generateToken(id);

        call(body(auth(post("/api/products/" + p.getId() + "/reviews"), token), "{\"rating\":5,\"comment\":\"ok\"}"), 404);
        assertThat(products.findById(p.getId()).orElseThrow().getReviews()).isEmpty();
    }
}
