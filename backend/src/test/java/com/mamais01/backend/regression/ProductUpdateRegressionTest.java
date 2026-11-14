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

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Lỗi phát sinh (5.4a): sửa sản phẩm chỉ với 1 vài trường — như nút "Lưu vị trí" ở Admin / Products gửi {"position": n} —
 * từng làm mất toàn bộ size (tồn kho về 0, ghi sổ kho) và mất "nổi bật". Nay chỉ trường được gửi mới đổi.
 */
class ProductUpdateRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;

    private String adminToken;

    @BeforeEach
    void admin() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    private Product product() {
        Product p = new Product();
        p.setName("Áo Sửa Một Phần");
        p.setSlug("ao-sua-" + UUID.randomUUID());
        p.setPrice(300000.0);
        p.setFeatured(true);
        p.setPosition(10);
        List<Variant> vs = new ArrayList<>();
        for (String size : List.of("S", "M", "L")) {
            Variant v = new Variant();
            v.setSize(size);
            v.setStock(5);
            vs.add(v);
        }
        p.setVariants(vs);
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    @Test
    void luuViTri_khongMatSizeTonKhoNoiBat() throws Exception {
        Product p = product();
        JsonNode res = call(body(auth(put("/api/products/" + p.getId()), adminToken), "{\"position\":3}"), 200).get("product");

        assertThat(res.get("position").asInt()).isEqualTo(3);
        assertThat(res.get("variants")).hasSize(3);
        assertThat(res.get("isFeatured").asBoolean()).isTrue();
        assertThat(res.get("isActive").asBoolean()).isTrue();
        assertThat(res.get("price").asDouble()).isEqualTo(300000.0);
        for (String size : List.of("S", "M", "L")) assertThat(inventory.getStock(p.getId(), size)).isEqualTo(5);
        Product stored = products.findById(p.getId()).orElseThrow();
        assertThat(stored.getVariants()).hasSize(3);
        assertThat(stored.isFeatured()).isTrue();
    }

    @Test
    void doiGiaHoacAn_chiDoiTruongDo_formDayDuVanThayDuocSize() throws Exception {
        Product p = product();
        call(body(auth(put("/api/products/" + p.getId()), adminToken), "{\"price\":280000}"), 200);
        call(body(auth(put("/api/products/" + p.getId()), adminToken), "{\"isActive\":false}"), 200);
        Product stored = products.findById(p.getId()).orElseThrow();
        assertThat(stored.getPrice()).isEqualTo(280000.0);
        assertThat(stored.isActive()).isFalse();
        assertThat(stored.isFeatured()).isTrue();
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(5);

        // Form sửa đầy đủ (gửi variants, isFeatured) vẫn thay được như trước
        call(body(auth(put("/api/products/" + p.getId()), adminToken),
                "{\"isFeatured\":false,\"isActive\":true,\"variants\":[{\"size\":\"M\",\"stock\":7}]}"), 200);
        stored = products.findById(p.getId()).orElseThrow();
        assertThat(stored.isFeatured()).isFalse();
        assertThat(stored.getVariants()).extracting(Variant::getSize).containsExactly("M");
        assertThat(inventory.getStock(p.getId(), "M")).isEqualTo(7);
        assertThat(inventory.getStock(p.getId(), "S")).as("size bị gỡ trong form → về 0 như thiết kế").isZero();
    }
}
