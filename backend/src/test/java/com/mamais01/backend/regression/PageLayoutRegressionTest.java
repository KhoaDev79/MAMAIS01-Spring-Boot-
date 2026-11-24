package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/** Bố cục trang The New / Trang chủ do admin xếp: lưu / đọc công khai / kiểm tra hợp lệ / bỏ. */
class PageLayoutRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;

    private String adminToken;

    @BeforeEach
    void setUp() {
        String id = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(id, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        adminToken = jwt.generateToken(id);
    }

    @AfterEach
    void clear() throws Exception {
        for (String page : List.of("the-new", "home")) {
            call(auth(delete("/api/admin/page-layouts/" + page), adminToken), 200);
        }
    }

    private static String body(String... blocks) {
        return "{\"blocks\":[" + String.join(",", blocks) + "]}";
    }

    /** Khối kèm n ảnh hợp lệ (https). */
    private static String block(String type, int media, String extra) {
        String m = IntStream.range(0, media)
                .mapToObj(i -> "{\"url\":\"https://res.cloudinary.com/x/anh" + i + ".jpg\",\"caption\":\"Look " + i + "\"}")
                .collect(Collectors.joining(",", "[", "]"));
        return "{\"type\":\"" + type + "\",\"media\":" + m + (extra.isEmpty() ? "" : "," + extra) + "}";
    }

    private static String block(String type, int media) {
        return block(type, media, "");
    }

    @Test
    void luu_docCongKhai_boVeMacDinh() throws Exception {
        assertThat(call(get("/api/page-layouts/the-new"), 200).get("layout").isNull()).as("chưa xếp → null").isTrue();

        String ok = body(
                block("hero", 1, "\"kicker\":\"Issue 01\",\"title\":\"Nouvelle Vague\",\"items\":[\"A\",\" \",\"B\"]"),
                block("grid2", 6, "\"notes\":[\"Dòng 1\",\"Dòng 2\"]"),
                block("portrait", 1),
                block("products", 0, "\"count\":12,\"hidden\":true"),
                block("text", 0, "\"tagline\":\"Thank you\""));
        JsonNode saved = call(body(auth(put("/api/admin/page-layouts/the-new"), adminToken), ok), 200).get("layout");
        assertThat(saved.get("blocks")).hasSize(5);

        JsonNode pub = call(get("/api/page-layouts/the-new"), 200).get("layout");
        JsonNode hero = pub.get("blocks").get(0);
        assertThat(hero.get("type").asText()).isEqualTo("hero");
        assertThat(hero.get("title").asText()).isEqualTo("Nouvelle Vague");
        assertThat(hero.get("items")).as("bỏ dòng trống").hasSize(2);
        assertThat(pub.get("blocks").get(1).get("media")).hasSize(6);
        assertThat(pub.get("blocks").get(1).get("media").get(0).get("caption").asText()).isEqualTo("Look 0");
        assertThat(pub.get("blocks").get(3).get("hidden").asBoolean()).isTrue();
        assertThat(pub.get("blocks").get(3).get("count").asInt()).isEqualTo(12);

        // Mỗi trang 1 bố cục riêng
        assertThat(call(get("/api/page-layouts/home"), 200).get("layout").isNull()).isTrue();
        call(body(auth(put("/api/admin/page-layouts/home"), adminToken), body(block("hero", 1), block("scaleSplit", 2))), 200);
        assertThat(call(get("/api/page-layouts/home"), 200).get("layout").get("blocks")).hasSize(2);

        call(auth(delete("/api/admin/page-layouts/the-new"), adminToken), 200);
        assertThat(call(get("/api/page-layouts/the-new"), 200).get("layout").isNull()).as("bỏ → về mặc định").isTrue();
    }

    @Test
    void kiemTraHopLe() throws Exception {
        String url = "/api/admin/page-layouts/the-new";
        // trang lạ
        call(get("/api/page-layouts/shop"), 404);
        call(body(auth(put("/api/admin/page-layouts/khong-co"), adminToken), body(block("hero", 1))), 404);
        // trang Collections không còn bố cục xếp; loại khối lạ
        call(body(auth(put(url), adminToken), body(block("khongco", 1))), 400);
        call(body(auth(put(url), adminToken), body(block("cinema", 0))), 400);
        call(get("/api/page-layouts/collections"), 404);
        call(body(auth(put("/api/admin/page-layouts/collections"), adminToken), body(block("hero", 1))), 404);
        // sai số ảnh: thiếu / thừa / lưới 2 cột lẻ ảnh
        call(body(auth(put(url), adminToken), body(block("hero", 0))), 400);
        call(body(auth(put(url), adminToken), body(block("pair", 3))), 400);
        call(body(auth(put(url), adminToken), body(block("grid2", 5))), 400);
        call(body(auth(put(url), adminToken), body(block("grid4", 14))), 400);
        // ảnh không phải https / chưa tải
        call(body(auth(put(url), adminToken), body("{\"type\":\"banner\",\"media\":[{\"url\":\"http://x/a.jpg\"}]}")), 400);
        call(body(auth(put(url), adminToken), body("{\"type\":\"banner\",\"media\":[{\"url\":\"javascript:alert(1)\"}]}")), 400);
        call(body(auth(put(url), adminToken), body("{\"type\":\"banner\",\"media\":[{\"url\":\"\"}]}")), 400);
        // chữ quá dài
        call(body(auth(put(url), adminToken), body(block("text", 0, "\"title\":\"" + "x".repeat(121) + "\""))), 400);
        call(body(auth(put(url), adminToken), body(block("banner", 1, "\"notes\":[" + "\"a\",".repeat(10) + "\"a\"]"))), 400);
        // số sản phẩm ngoài khoảng
        call(body(auth(put(url), adminToken), body(block("products", 0, "\"count\":2"))), 400);
        call(body(auth(put(url), adminToken), body(block("products", 0, "\"count\":40"))), 400);
        // rỗng
        call(body(auth(put(url), adminToken), "{\"blocks\":[]}"), 400);
    }

    @Test
    void khachKhongSuaDuoc() throws Exception {
        String customer = registerJson("{\"name\":\"K\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();
        call(body(auth(put("/api/admin/page-layouts/the-new"), customer), body(block("hero", 1))), 403);
        call(auth(delete("/api/admin/page-layouts/the-new"), customer), 403);
    }
}
