package com.mamais01.backend.regression;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Quên mật khẩu bằng mã 6 số (docs/viec-con-lai.md 5.4): cùng thông báo dù email không tồn tại; mã lưu dạng băm;
 * gửi lại sau 60 giây; sai 5 lần thì hủy mã; mã hết hạn / dùng lại bị từ chối; đổi xong đăng nhập luôn và mọi phiên cũ
 * bị đăng xuất; có email báo đổi mật khẩu (outbox).
 */
class PasswordResetRegressionTest extends FullAppTestBase {

    private static final Pattern CODE = Pattern.compile("(\\d{6})");
    @Autowired JdbcTemplate jdbc;

    private String register(String email) throws Exception {
        return registerJson(
                "{\"name\":\"Khách Quên\",\"email\":\"" + email + "\",\"password\":\"MatKhauCu1\"}").get("token").asText();
    }

    private JsonNode forgot(String email, int status) throws Exception {
        return call(body(post("/api/auth/forgot-password"), "{\"email\":\"" + email + "\"}"), status);
    }

    private JsonNode reset(String email, String code, String pw, int status) throws Exception {
        return call(body(post("/api/auth/reset-password"),
                "{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"newPassword\":\"" + pw + "\"}"), status);
    }

    private static final String RESET_SUBJECT = "Mã đặt lại mật khẩu";

    /**
     * Mã 6 số trong tiêu đề email ĐẶT LẠI MẬT KHẨU vừa gửi (mailer chạy nền → chờ tối đa 5 giây).
     * Phải lọc đúng loại email: lúc đăng ký, cùng địa chỉ cũng nhận email "Mã xác nhận đăng ký" (cũng có 6 số) — chờ
     * "email bất kỳ" rồi lấy mã sẽ lấy nhầm mã đăng ký nếu email đặt lại mật khẩu tới sau (test chập chờn trên CI).
     */
    private String sentCode(String to) throws Exception {
        verify(email, timeout(5000).atLeastOnce()).send(eq(to), contains(RESET_SUBJECT), anyString());
        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        verify(email, atLeastOnce()).send(eq(to), subject.capture(), anyString());
        String last = subject.getAllValues().stream().filter(x -> x.contains(RESET_SUBJECT)).reduce((x, y) -> y).orElseThrow();
        Matcher m = CODE.matcher(last);
        assertThat(m.find()).as("tiêu đề có mã 6 số").isTrue();
        return m.group(1);
    }

    @Test
    void emailKhongTonTai_cungThongBao_khongGuiMail() throws Exception {
        String ghost = uniqueEmail();
        JsonNode r = forgot(ghost, 200);
        assertThat(r.get("message").asText()).contains("Nếu email đã đăng ký");
        Thread.sleep(300);
        verify(email, never()).send(eq(ghost), anyString(), anyString());
        // Gửi lại ngay cũng bị chặn 60 giây như email thật (không dò được email nào tồn tại)
        assertThat(forgot(ghost, 429).get("message").asText()).contains("60 giây");
    }

    @Test
    void doiMatKhauThanhCong_dangNhapLuon_dangXuatPhienCu_maKhongDungLaiDuoc() throws Exception {
        String mail = uniqueEmail();
        String oldToken = register(mail);
        Thread.sleep(1100); // phiên cũ cấp ở giây trước lần đổi mật khẩu

        forgot(mail, 200);
        String code = sentCode(mail);
        String stored = jdbc.queryForObject("SELECT reset_password_token FROM users WHERE email = ?", String.class, mail);
        assertThat(stored).as("lưu dạng băm, không lưu số thật").isNotEqualTo(code).startsWith("$2");
        assertThat(forgot(mail, 429).get("message").asText()).contains("60 giây");

        assertThat(reset(mail, code, "MatKhauCu1", 400).get("message").asText()).contains("khác mật khẩu cũ");
        JsonNode ok = reset(mail, code, "MatKhauMoi9", 200);
        String newToken = ok.get("token").asText();
        assertThat(ok.get("user").get("email").asText()).isEqualTo(mail);

        call(auth(get("/api/auth/me"), newToken), 200);
        int oldStatus = mvc.perform(auth(get("/api/auth/me"), oldToken)).andReturn().getResponse().getStatus();
        assertThat(oldStatus).as("phiên đăng nhập cũ bị đăng xuất").isIn(401, 403);

        assertThat(reset(mail, code, "MatKhauKhac8", 400).get("message").asText()).as("mã chỉ dùng 1 lần").contains("không đúng hoặc đã hết hạn");
        call(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"MatKhauMoi9\"}"), 200);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM outbox_events WHERE event_type = 'PasswordChangedEmail' AND aggregate_id = "
                + "(SELECT id FROM users WHERE email = ?)", Long.class, mail)).as("email báo đổi mật khẩu").isEqualTo(1L);
    }

    @Test
    void nhapSai5Lan_huyMa() throws Exception {
        String mail = uniqueEmail();
        register(mail);
        forgot(mail, 200);
        String code = sentCode(mail);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 1; i <= 4; i++) {
            assertThat(reset(mail, wrong, "MatKhauMoi9", 400).get("message").asText()).contains("còn " + (5 - i) + " lần");
        }
        assertThat(reset(mail, wrong, "MatKhauMoi9", 400).get("message").asText()).contains("đã bị hủy");
        assertThat(reset(mail, code, "MatKhauMoi9", 400).get("message").asText()).as("mã đúng cũng không dùng được nữa")
                .contains("không đúng hoặc đã hết hạn");
    }

    @Test
    void maHetHan_biTuChoi() throws Exception {
        String mail = uniqueEmail();
        register(mail);
        forgot(mail, 200);
        String code = sentCode(mail);
        jdbc.update("UPDATE users SET reset_password_expire = now() - interval '1 minute' WHERE email = ?", mail);
        assertThat(reset(mail, code, "MatKhauMoi9", 400).get("message").asText()).contains("hết hạn");
    }

    @Test
    void taiKhoanBiKhoa_khongNhanMa() throws Exception {
        String mail = uniqueEmail();
        register(mail);
        jdbc.update("UPDATE users SET is_active = false WHERE email = ?", mail);
        assertThat(forgot(mail, 200).get("message").asText()).contains("Nếu email đã đăng ký");
        Thread.sleep(300);
        verify(email, never()).send(eq(mail), contains("Mã đặt lại"), anyString());
    }
}
