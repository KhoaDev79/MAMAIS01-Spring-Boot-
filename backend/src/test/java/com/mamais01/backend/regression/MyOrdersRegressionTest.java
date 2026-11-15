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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/** Task 9.3 — "Đơn của tôi": mã DH…, tìm theo mã / tên sản phẩm, số đếm theo trạng thái, dòng thời gian (không lộ người đổi). */
class MyOrdersRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired ProductRepository products;
    @Autowired InventoryService inventory;

    private Product product(String name) {
        Product p = new Product();
        p.setName(name);
        p.setSlug("sp-" + UUID.randomUUID());
        p.setPrice(150000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(20);
        p.setVariants(new ArrayList<>(List.of(v)));
        Product saved = products.save(p);
        inventory.syncVariantsFromAdmin(saved.getId(), saved.getVariants(), "admin");
        return saved;
    }

    private String register() throws Exception {
        return call(body(post("/api/auth/register"),
                "{\"name\":\"Khách Đơn\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
    }

    private JsonNode order(String token, Product p) throws Exception {
        return call(auth(body(post("/api/orders"), """
                {"items":[{"product":"%s","name":"x","price":150000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","email":"","phone":"0921000001","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod","couponCode":""}""".formatted(p.getId())), token), 201).get("order");
    }

    private List<String> ids(String token, String q, String status) throws Exception {
        var req = get("/api/orders/my").param("q", q);
        if (status != null) req = req.param("status", status);
        List<String> out = new ArrayList<>();
        for (JsonNode o : call(auth(req, token), 200).get("orders")) out.add(o.get("_id").asText());
        return out;
    }

    @Test
    void timKiem_soDem_dongThoiGian_chiDonCuaMinh() throws Exception {
        String tag = UUID.randomUUID().toString().substring(0, 5).toUpperCase();
        Product hoodie = product("HOODIE " + tag + " ĐỎ");
        Product tee = product("ÁO THUN " + tag + " TRẮNG");
        String token = register();
        String other = register();
        JsonNode a = order(token, hoodie);
        JsonNode b = order(token, tee);
        JsonNode c = order(token, tee);
        order(other, hoodie); // đơn người khác — không được lẫn vào

        assertThat(a.get("orderNumber").asText()).matches("DH\\d{10,}");

        String adminId = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(adminId, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        String admin = jwt.generateToken(adminId);
        call(body(auth(put("/api/admin/orders/" + b.get("_id").asText() + "/status"), admin), "{\"orderStatus\":\"confirmed\"}"), 200);
        call(body(auth(put("/api/admin/orders/" + b.get("_id").asText() + "/status"), admin), "{\"orderStatus\":\"shipping\"}"), 200);
        call(body(auth(put("/api/admin/orders/" + c.get("_id").asText() + "/status"), admin), "{\"orderStatus\":\"cancelled\"}"), 200);

        // Tìm kiếm
        String aId = a.get("_id").asText();
        assertThat(ids(token, "#" + aId.substring(16).toUpperCase(), null)).containsExactly(aId);
        assertThat(ids(token, a.get("orderNumber").asText().toLowerCase(), null)).containsExactly(aId);
        assertThat(ids(token, "hoodie " + tag.toLowerCase(), null)).as("theo tên sản phẩm, chỉ đơn của mình").containsExactly(aId);
        assertThat(ids(token, tag, null)).hasSize(3);
        assertThat(ids(token, tag, "cancelled")).containsExactly(c.get("_id").asText());
        assertThat(ids(token, "%", null)).as("ký tự đặc biệt không thành wildcard").isEmpty();

        // Số đếm
        JsonNode counts = call(auth(get("/api/orders/my/counts"), token), 200).get("counts");
        assertThat(counts.get("pending").asInt()).isEqualTo(1);
        assertThat(counts.get("shipping").asInt()).isEqualTo(1);
        assertThat(counts.get("cancelled").asInt()).isEqualTo(1);
        assertThat(counts.get("confirmed").asInt()).isZero();
        assertThat(counts.get("completed").asInt()).isZero();

        // Dòng thời gian: chỉ trạng thái + thời điểm, không lộ người đổi / ghi chú nội bộ
        JsonNode detail = call(auth(get("/api/orders/" + b.get("_id").asText()), token), 200);
        JsonNode history = detail.get("history");
        assertThat(history).extracting(h -> h.get("status").asText()).containsExactly("pending", "confirmed", "shipping");
        assertThat(keys(history.get(0))).containsExactlyInAnyOrder("status", "at");
        call(auth(get("/api/orders/" + b.get("_id").asText()), other), 403);
    }
}
