package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 9.1 — hồ sơ khách qua API thật: ngày sinh / giới tính mới, SĐT đã có và ngày sinh đã đặt bị KHÓA ở API (không chỉ
 * giao diện), gửi lại giá trị cũ không lỗi, admin sửa được khi khách liên hệ shop, mọi thay đổi có nhật ký.
 */
class ProfileRegressionTest extends FullAppTestBase {

    @Autowired UserImportService users;
    @Autowired JdbcTemplate jdbc;

    private String register() throws Exception {
        return call(body(post("/api/auth/register"),
                "{\"name\":\"Khách Hồ Sơ\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 201).get("token").asText();
    }

    private JsonNode me(String token) throws Exception {
        return call(auth(get("/api/auth/me"), token), 200).get("user");
    }

    private JsonNode update(String token, String json, int status) throws Exception {
        return call(body(auth(put("/api/auth/me"), token), json), status);
    }

    private List<String> log(String userId) {
        return jdbc.queryForList("SELECT field || ':' || coalesce(old_value, '∅') || '→' || coalesce(new_value, '∅') || '@' || "
                + "CASE WHEN changed_by = user_id THEN 'khách' ELSE 'admin' END FROM user_profile_changes WHERE user_id = ? ORDER BY id",
                String.class, userId);
    }

    @Test
    void khachTuSua_ngaySinh1Lan_sdtThemKhiChuaCo_roiKhoa_guiLaiGiaTriCuKhongLoi() throws Exception {
        String token = register();
        JsonNode u = me(token);
        String id = u.get("_id").asText();
        assertThat(u.has("birthDate") && u.get("birthDate").isNull()).as("JSON có trường mới, chưa cập nhật = null").isTrue();
        assertThat(u.has("gender")).isTrue();

        JsonNode after = update(token, "{\"name\":\"  Trần   Văn  Bình \",\"birthDate\":\"2005-09-07\",\"gender\":\"male\","
                + "\"phone\":\"+84 901 234 567\"}", 200).get("user");
        assertThat(after.get("name").asText()).isEqualTo("Trần Văn Bình");
        assertThat(after.get("birthDate").asText()).isEqualTo("2005-09-07");
        assertThat(after.get("gender").asText()).isEqualTo("male");
        assertThat(after.get("phone").asText()).as("chuẩn hóa").isEqualTo("0901234567");

        // Form gửi đủ trường (giá trị cũ, kể cả cách viết khác) + đổi giới tính → không lỗi
        update(token, "{\"name\":\"Trần Văn Bình\",\"birthDate\":\"2005-09-07\",\"phone\":\"0901 234 567\",\"gender\":\"undisclosed\"}", 200);

        // Khóa ở API
        assertThat(update(token, "{\"birthDate\":\"2004-01-01\"}", 400).get("message").asText()).contains("chỉ cập nhật được 1 lần");
        assertThat(update(token, "{\"phone\":\"0987654321\"}", 400).get("message").asText()).contains("liên hệ shop");
        assertThat(update(token, "{\"email\":\"doi@mail.com\",\"name\":\"Trần Văn Bình\"}", 200).get("user").get("email").asText())
                .as("email không đổi qua API của khách").doesNotContain("doi@mail.com");
        assertThat(update(token, "{\"name\":\"Bình 2\"}", 400).get("message").asText()).contains("không chứa số");
        assertThat(update(token, "{\"gender\":\"xyz\"}", 400).get("message").asText()).contains("Giới tính");
        assertThat(update(token, "{\"birthDate\":\"2030-01-01\"}", 400).get("message").asText()).contains("tương lai");

        assertThat(me(token).get("birthDate").asText()).isEqualTo("2005-09-07");
        assertThat(log(id)).containsExactly(
                "name:Khách Hồ Sơ→Trần Văn Bình@khách", "phone:∅→0901234567@khách", "birthDate:∅→2005-09-07@khách",
                "gender:∅→male@khách", "gender:male→undisclosed@khách");
    }

    @Test
    void adminSuaKhiKhachLienHeShop_coNhatKy_khachThuongKhongGoiDuocApiAdmin() throws Exception {
        String token = register();
        String id = me(token).get("_id").asText();
        update(token, "{\"birthDate\":\"2005-09-07\",\"phone\":\"0901234567\"}", 200);

        String adminId = new ObjectId().toHexString();
        users.upsert(new UserImportRecord(adminId, "Admin", uniqueEmail(), "$2a$10$x", "admin", "", "", true, null, "local",
                null, null, List.of(), List.of(), Instant.now(), Instant.now()));
        String admin = jwt.generateToken(adminId);

        JsonNode u = call(body(auth(put("/api/auth/users/" + id), admin),
                "{\"phone\":\"0912 345 678\",\"birthDate\":\"2005-07-09\",\"gender\":\"female\"}"), 200).get("user");
        assertThat(u.get("phone").asText()).isEqualTo("0912345678");
        assertThat(u.get("birthDate").asText()).isEqualTo("2005-07-09");
        assertThat(log(id)).contains("phone:0901234567→0912345678@admin", "birthDate:2005-09-07→2005-07-09@admin", "gender:∅→female@admin");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_profile_changes WHERE user_id = ? AND changed_by = ?", Long.class, id, adminId))
                .as("ghi đúng id admin thực hiện").isEqualTo(3);

        call(body(auth(put("/api/auth/users/" + id), token), "{\"phone\":\"0999999999\"}"), 403);
    }
}
