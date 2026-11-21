package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.dto.UserImportRecord;
import com.mamais01.backend.user.service.GoogleIdentityClient;
import com.mamais01.backend.user.service.UserImportService;
import org.bson.types.ObjectId;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

/**
 * Task 2.5 — Hồi quy toàn bộ chức năng người dùng sau khi chuyển sang PostgreSQL (chạy cả ứng dụng, xem FullAppTestBase).
 * Kiểm tra mã trạng thái VÀ tên trường JSON mà frontend đang đọc. Không gọi Google / gửi email thật.
 */
class UserFlowRegressionTest extends FullAppTestBase {

    @Autowired UserImportService importer;
    @Autowired ProductRepository products;
    @Autowired com.mamais01.backend.inventory.service.InventoryService inventory;

    /** Khóa JSON của user mà frontend / contract đang dùng (giữ nguyên như thời MongoDB). */
    private static final Set<String> USER_KEYS = Set.of("_id", "active", "addresses", "authProvider", "avatar", "birthDate",
            "createdAt", "email", "gender", "googleId", "isActive", "name", "phone", "role", "updatedAt", "wishlist"); // + birthDate, gender (9.1)
    private static final Set<String> AUTH_USER_KEYS = Set.of("_id", "name", "email", "role", "avatar", "wishlist");

    // ------------------------------------------------------------------ hàm phụ

    private JsonNode register(String email, String password) throws Exception {
        return registerJson(
                "{\"name\":\"Khách Hồi Quy\",\"email\":\"" + email + "\",\"password\":\"" + password + "\"}");
    }

    private JsonNode login(String email, String password, int expected) throws Exception {
        return call(body(post("/api/auth/login"), "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"), expected);
    }

    /** Tài khoản "cũ" như vừa chuyển từ MongoDB: id ObjectId, mật khẩu băm bởi bcryptjs ($2a$) của Node.js. */
    private String importLegacyUser(String email, String password, String role, boolean withAddress) {
        String id = new ObjectId().toHexString();
        List<UserImportRecord.Address> addresses = withAddress
                ? List.of(new UserImportRecord.Address("Khách Cũ", "0901234567", "1 Lê Lợi", "Phường Bến Nghé", "Quận 1", "TP HCM", true))
                : List.of();
        importer.upsert(new UserImportRecord(id, "Khách Cũ", email,
                new BCryptPasswordEncoder(BCryptPasswordEncoder.BCryptVersion.$2A, 10).encode(password), role, "", "", true,
                null, "local", null, null, addresses, List.of(), Instant.parse("2025-08-01T10:00:00.123Z"),
                Instant.parse("2025-09-01T10:00:00.456Z")));
        return id;
    }

    // ------------------------------------------------------------------ kịch bản

    @Test
    void dangKy_dangNhap_dungDinhDangJsonCu() throws Exception {
        String email = uniqueEmail();
        JsonNode reg = register(email, "MatKhau#123");
        assertThat(keys(reg)).containsExactlyInAnyOrder("success", "token", "user", "newAccount");
        assertThat(reg.get("newAccount").asBoolean()).as("tài khoản tạo khi nhập đúng mã xác nhận").isTrue();
        assertThat(keys(reg.get("user"))).isEqualTo(AUTH_USER_KEYS);
        assertThat(reg.get("user").get("_id").asText()).matches("[0-9a-f]{24}");

        JsonNode in = login(email.toUpperCase(), "MatKhau#123", 200);
        assertThat(keys(in.get("user"))).isEqualTo(AUTH_USER_KEYS);
        assertThat(in.get("success").asBoolean()).isTrue();

        // Email đã có tài khoản: cùng 202 + cùng câu như email mới (không dò được), không tạo thêm tài khoản
        String dup = call(body(post("/api/auth/register"),
                "{\"name\":\"X\",\"email\":\"" + email + "\",\"password\":\"MatKhau#123\"}"), 202).get("message").asText();
        String fresh = call(body(post("/api/auth/register"),
                "{\"name\":\"X\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}"), 202).get("message").asText();
        assertThat(dup).isEqualTo(fresh);
        assertThat(call(body(post("/api/auth/register"), "{\"name\":\"X\",\"email\":\"khong-phai-email\",\"password\":\"123\"}"), 400)
                .get("message").asText()).isNotBlank();
    }

    @Test
    void saiMatKhau_401_lanThu6_429() throws Exception {
        String email = uniqueEmail();
        register(email, "MatKhau#123");
        for (int i = 0; i < 5; i++) {
            assertThat(login(email, "sai" + i, 401).get("message").asText()).isEqualTo("Invalid email or password");
        }
        assertThat(login(email, "MatKhau#123", 429).get("message").asText())
                .isEqualTo("Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút");
    }

    @Test
    void taiKhoanCuTuMongoDB_matKhauCu_vaTokenCu_vanDung() throws Exception {
        String email = uniqueEmail();
        String id = importLegacyUser(email, "matkhaucu", "user", true);

        // Token cũ: hệ thống cũ ký JWT bằng cùng secret + cùng id tài khoản → vẫn hợp lệ sau khi đổi CSDL
        String oldToken = jwt.generateToken(id);
        JsonNode me = call(auth(get("/api/auth/me"), oldToken), 200).get("user");
        assertThat(keys(me)).isEqualTo(USER_KEYS);
        assertThat(me.get("_id").asText()).isEqualTo(id);
        assertThat(me.get("createdAt").asText()).isEqualTo("2025-08-01T10:00:00.123Z");
        JsonNode address = me.get("addresses").get(0);
        assertThat(address.get("street").asText()).isEqualTo("1 Lê Lợi");
        assertThat(address.get("isDefault").asBoolean()).as("frontend đọc isDefault").isTrue();

        assertThat(login(email, "matkhaucu", 200).get("user").get("_id").asText()).isEqualTo(id);
    }

    @Test
    void diaChiDaLuu_conSauKhiDangNhapLai() throws Exception {
        String email = uniqueEmail();
        String token = register(email, "MatKhau#123").get("token").asText();
        call(body(put("/api/auth/me"), "{\"addresses\":[{\"fullName\":\"Khách A\",\"phone\":\"0901234567\",\"street\":\"1 Lê Lợi\","
                + "\"ward\":\"Phường Bến Thành\",\"district\":\"\",\"province\":\"Thành phố Hồ Chí Minh\",\"isDefault\":true}]}")
                .header("Authorization", "Bearer " + token), 200);
        assertThat(call(auth(get("/api/auth/me"), token), 200).get("user").get("addresses").size()).isEqualTo(1);

        // Đăng nhập chỉ trả hồ sơ rút gọn → frontend tải /me ngay sau đó; địa chỉ vẫn còn đủ
        String newToken = login(email, "MatKhau#123", 200).get("token").asText();
        JsonNode me = call(auth(get("/api/auth/me"), newToken), 200).get("user");
        assertThat(me.get("addresses").size()).as("đăng nhập lại vẫn có địa chỉ").isEqualTo(1);
        assertThat(me.get("addresses").get(0).get("street").asText()).isEqualTo("1 Lê Lợi");
    }

    @Test
    void tokenKhongHopLe_hoacTaiKhoanBiKhoa_khongTruyCapDuoc() throws Exception {
        call(get("/api/auth/me"), 401);                                   // chưa đăng nhập → 401 (trước đây 403)
        call(auth(get("/api/auth/me"), "khong-phai-jwt"), 401);
        call(auth(get("/api/auth/me"), jwt.generateToken(new ObjectId().toHexString())), 401); // id không tồn tại

        String adminId = importLegacyUser(uniqueEmail(), "x", "admin", false);
        String email = uniqueEmail();
        String token = register(email, "MatKhau#123").get("token").asText();
        String userId = call(auth(get("/api/auth/me"), token), 200).get("user").get("_id").asText();
        call(auth(put("/api/auth/users/" + userId + "/toggle-active"), jwt.generateToken(adminId)), 200);
        call(auth(get("/api/auth/me"), token), 401);                       // bị khóa: token cũ hết tác dụng ngay
        assertThat(login(email, "MatKhau#123", 403).get("message").asText())
                .isEqualTo("Account has been deactivated. Please contact support.");
    }

    @Test
    void hoSo_diaChi_wishlist_doiMatKhau() throws Exception {
        String email = uniqueEmail();
        String token = register(email, "MatKhau#123").get("token").asText();

        // Giống hệt dữ liệu trang Hồ sơ gửi lên
        JsonNode user = call(body(auth(put("/api/auth/me"), token), """
                {"name":"Khách Mới","phone":"0909123456","addresses":[{"fullName":"Khách Mới","phone":"0909123456",
                 "street":"12 Nguyễn Huệ","ward":"Phường Bến Nghé","district":"Quận 1","province":"TP HCM","isDefault":true}]}"""), 200)
                .get("user");
        assertThat(keys(user)).isEqualTo(USER_KEYS);
        assertThat(user.get("name").asText()).isEqualTo("Khách Mới");
        assertThat(user.get("addresses").get(0).get("isDefault").asBoolean()).isTrue();

        assertThat(call(body(auth(put("/api/auth/me"), token), "{\"phone\":\"" + "0".repeat(21) + "\"}"), 400)
                .get("message").asText()).isEqualTo("Số điện thoại quá dài (tối đa 20 ký tự)");

        String p1 = new ObjectId().toHexString(), p2 = new ObjectId().toHexString();
        call(auth(post("/api/auth/wishlist/" + p1), token), 200);
        JsonNode wl = call(auth(post("/api/auth/wishlist/" + p2), token), 200);
        assertThat(keys(wl)).containsExactlyInAnyOrder("success", "wishlist");
        assertThat(wl.get("wishlist")).extracting(JsonNode::asText).containsExactly(p1, p2);
        assertThat(call(auth(post("/api/auth/wishlist/" + p1), token), 200).get("wishlist")).extracting(JsonNode::asText)
                .containsExactly(p2);

        JsonNode changed = call(body(auth(put("/api/auth/change-password"), token),
                "{\"currentPassword\":\"MatKhau#123\",\"newPassword\":\"MoiMoi#456\"}"), 200);
        assertThat(keys(changed)).containsExactlyInAnyOrder("success", "token", "message");
        login(email, "MoiMoi#456", 200);
        login(email, "MatKhau#123", 401);
        // Đổi mật khẩu đăng xuất phiên cũ → dùng token mới server trả về
        String newToken = changed.get("token").asText();
        call(body(auth(put("/api/auth/change-password"), newToken), "{\"currentPassword\":\"sai\",\"newPassword\":\"KhacNua#789\"}"), 400);
    }

    @Test
    void dangNhapGoogle_quaApiThat() throws Exception {
        String email = uniqueEmail();
        when(google.fetchProfile(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("g-" + email, email, "Khách Google", ""));
        JsonNode res = call(body(post("/api/auth/google"), "{\"credential\":\"tok\"}"), 200);
        assertThat(keys(res.get("user"))).isEqualTo(AUTH_USER_KEYS);
        JsonNode me = call(auth(get("/api/auth/me"), res.get("token").asText()), 200).get("user");
        assertThat(me.get("authProvider").asText()).isEqualTo("google");
        assertThat(me.get("googleId").asText()).isEqualTo("g-" + email);
        call(body(post("/api/auth/google"), "{}"), 400); // thiếu token
        // Nút "Tiếp tục với Google" của website gửi MÃ dùng 1 lần (luồng Authorization Code) → cùng tài khoản
        when(google.fetchProfileFromCode(anyString())).thenReturn(new GoogleIdentityClient.GoogleProfile("g-" + email, email, "Khách Google", ""));
        JsonNode byCode = call(body(post("/api/auth/google"), "{\"code\":\"4/0Ab-ma-dung-1-lan\"}"), 200);
        assertThat(byCode.get("user").get("_id").asText()).isEqualTo(res.get("user").get("_id").asText());
    }

    @Test
    void quanTriKhachHang_phanQuyen_danhSach_timKiem_khoa_doiQuyen() throws Exception {
        String adminToken = jwt.generateToken(importLegacyUser(uniqueEmail(), "x", "admin", false));
        String tag = UUID.randomUUID().toString().substring(0, 6);
        String userToken = registerJson(
                "{\"name\":\"Hồi Quy " + tag + "\",\"email\":\"" + uniqueEmail() + "\",\"password\":\"MatKhau#123\"}")
                .get("token").asText();

        call(auth(get("/api/auth/users"), userToken), 403);                               // khách thường không vào được

        JsonNode page = call(auth(get("/api/auth/users").param("limit", "100000").param("search", tag.toUpperCase()), adminToken), 200);
        assertThat(keys(page)).containsExactlyInAnyOrder("success", "users", "pagination");
        assertThat(keys(page.get("pagination"))).containsExactlyInAnyOrder("page", "limit", "total", "pages");
        assertThat(page.get("pagination").get("limit").asInt()).as("A10: limit tối đa 100").isEqualTo(100);
        assertThat(page.get("users")).hasSize(1);
        JsonNode u = page.get("users").get(0);
        assertThat(keys(u)).isEqualTo(USER_KEYS);
        String id = u.get("_id").asText();

        JsonNode toggled = call(auth(put("/api/auth/users/" + id + "/toggle-active"), adminToken), 200);
        assertThat(keys(toggled)).containsExactlyInAnyOrder("success", "isActive", "message");
        assertThat(toggled.get("isActive").asBoolean()).isFalse();
        call(auth(put("/api/auth/users/" + id + "/toggle-active"), adminToken), 200);

        assertThat(call(body(auth(put("/api/auth/users/" + id + "/role"), adminToken), "{\"role\":\"admin\"}"), 200)
                .get("user").get("role").asText()).isEqualTo("admin");
        call(body(auth(put("/api/auth/users/" + id + "/role"), adminToken), "{\"role\":\"superadmin\"}"), 400);
        call(auth(put("/api/auth/users/" + id + "/toggle-active"), adminToken), 400);    // không khóa được admin

        assertThat(call(body(auth(put("/api/auth/users/" + id), adminToken), "{\"name\":\"Tên Mới\",\"phone\":\"0912345678\"}"), 200)
                .get("user").get("name").asText()).isEqualTo("Tên Mới");
        call(auth(put("/api/auth/users/000000000000000000000000/toggle-active"), adminToken), 404);
    }

    @Test
    void datHang_lienKetTaiKhoanPostgres_voiDonMongo() throws Exception {
        // Sản phẩm (MongoDB) còn hàng
        Product p = new Product();
        p.setName("Áo Hồi Quy");
        p.setSlug("ao-hoi-quy-" + UUID.randomUUID());
        p.setPrice(200000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(5);
        p.setVariants(new ArrayList<>(List.of(v)));
        p = products.save(p);
        inventory.syncVariantsFromAdmin(p.getId(), p.getVariants(), "admin"); // tồn kho gốc ở PostgreSQL như khi admin tạo

        String email = uniqueEmail();
        String token = register(email, "MatKhau#123").get("token").asText();
        JsonNode order = call(body(auth(post("/api/orders"), token), """
                {"items":[{"product":"%s","name":"Áo Hồi Quy","price":200000,"size":"M","qty":1}],
                 "shippingInfo":{"fullName":"Khách","phone":"0911222333","street":"1 Lê Lợi","ward":"P1","province":"HCM"},
                 "paymentMethod":"cod"}""".formatted(p.getId())), 201);
        String orderId = order.has("order") ? order.get("order").get("_id").asText() : order.get("_id").asText();

        // SĐT đặt hàng được lưu vào hồ sơ PostgreSQL (hồ sơ chưa có SĐT)
        assertThat(call(auth(get("/api/auth/me"), token), 200).get("user").get("phone").asText()).isEqualTo("0911222333");
        // Admin xem đơn: thông tin khách (userObj) lấy từ PostgreSQL
        String adminToken = jwt.generateToken(importLegacyUser(uniqueEmail(), "x", "admin", false));
        JsonNode detail = call(auth(get("/api/orders/" + orderId), adminToken), 200).get("order");
        assertThat(detail.get("userObj").get("email").asText()).isEqualTo(email);
        // Đơn của tôi
        assertThat(call(auth(get("/api/orders/my"), token), 200).get("orders")).hasSize(1);
        // A10: số lượng âm bị chặn
        call(body(auth(post("/api/orders"), token), """
                {"items":[{"product":"%s","name":"x","price":1,"size":"M","qty":-5}],
                 "shippingInfo":{"fullName":"K","phone":"0911","street":"1","province":"HCM"},"paymentMethod":"cod"}"""
                .formatted(p.getId())), 400);
    }
}
