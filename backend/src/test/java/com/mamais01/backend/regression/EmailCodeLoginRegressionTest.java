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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Đăng nhập không mật khẩu bằng mã 6 số qua email: email mới → tạo tài khoản; email cũ → đăng nhập, giữ mật khẩu cũ;
 * mã lưu dạng băm, dùng 1 lần, hết hạn 10 phút, sai 5 lần thì hủy; gửi lại sau 60 giây; tài khoản bị khóa không nhận mã;
 * ô nhận tin ưu đãi được lưu khi khách tick.
 */
class EmailCodeLoginRegressionTest extends FullAppTestBase {

    private static final Pattern CODE = Pattern.compile("(\\d{6})");
    @Autowired JdbcTemplate jdbc;

    private JsonNode send(String email, int status) throws Exception {
        return call(body(post("/api/auth/email-code"), "{\"email\":\"" + email + "\"}"), status);
    }

    private JsonNode check(String email, String code, boolean optIn, int status) throws Exception {
        return call(body(post("/api/auth/email-code/verify"),
                "{\"email\":\"" + email + "\",\"code\":\"" + code + "\",\"marketingOptIn\":" + optIn + "}"), status);
    }

    /** Mã 6 số trong tiêu đề email vừa gửi (mailer chạy nền → chờ tối đa 5 giây). */
    private String sentCode(String to) throws Exception {
        ArgumentCaptor<String> subject = ArgumentCaptor.forClass(String.class);
        verify(email, timeout(5000).atLeastOnce()).send(eq(to), subject.capture(), anyString());
        Matcher m = CODE.matcher(subject.getValue());
        assertThat(m.find()).as("tiêu đề có mã 6 số").isTrue();
        return m.group(1);
    }

    @Test
    void emailMoi_taoTaiKhoan_dangNhapLuon_maDungMotLan() throws Exception {
        String mail = uniqueEmail();
        assertThat(send(mail, 200).get("message").asText()).contains("đã được gửi");
        String code = sentCode(mail);
        assertThat(jdbc.queryForObject("SELECT code_hash FROM login_codes WHERE email = ?", String.class, mail))
                .as("lưu dạng băm").isNotEqualTo(code).startsWith("$2");
        assertThat(send(mail, 429).get("message").asText()).contains("60 giây");

        JsonNode ok = check(mail, code, true, 200);
        String token = ok.get("token").asText();
        assertThat(ok.get("user").get("email").asText()).isEqualTo(mail);
        call(auth(get("/api/auth/me"), token), 200);

        assertThat(jdbc.queryForObject("SELECT auth_provider FROM users WHERE email = ?", String.class, mail)).isEqualTo("email");
        assertThat(jdbc.queryForObject("SELECT marketing_opt_in FROM users WHERE email = ?", Boolean.class, mail)).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM login_codes WHERE email = ?", Long.class, mail)).isZero();
        assertThat(check(mail, code, false, 400).get("message").asText()).as("mã chỉ dùng 1 lần").contains("không đúng hoặc đã hết hạn");
    }

    @Test
    void emailDaCoTaiKhoan_dangNhapBangMa_vanGiuMatKhau() throws Exception {
        String mail = uniqueEmail();
        registerJson(
                "{\"name\":\"Khách Cũ\",\"email\":\"" + mail + "\",\"password\":\"MatKhauCu1\"}");
        org.mockito.Mockito.clearInvocations(email); // chỉ đọc mã của lần gửi dưới đây (mailer chạy nền)
        send(mail, 200);
        JsonNode ok = check(mail, sentCode(mail), false, 200);
        assertThat(ok.get("user").get("name").asText()).isEqualTo("Khách Cũ");
        assertThat(jdbc.queryForObject("SELECT auth_provider FROM users WHERE email = ?", String.class, mail)).isEqualTo("local");
        assertThat(jdbc.queryForObject("SELECT marketing_opt_in FROM users WHERE email = ?", Boolean.class, mail))
                .as("không tick thì không đồng ý").isFalse();
        call(body(post("/api/auth/login"), "{\"email\":\"" + mail + "\",\"password\":\"MatKhauCu1\"}"), 200);
    }

    @Test
    void nhapSai5Lan_huyMa() throws Exception {
        String mail = uniqueEmail();
        send(mail, 200);
        String code = sentCode(mail);
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 1; i <= 4; i++) {
            assertThat(check(mail, wrong, false, 400).get("message").asText()).contains("còn " + (5 - i) + " lần");
        }
        assertThat(check(mail, wrong, false, 400).get("message").asText()).contains("đã bị hủy");
        assertThat(check(mail, code, false, 400).get("message").asText()).contains("không đúng hoặc đã hết hạn");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE email = ?", Long.class, mail))
                .as("không tạo tài khoản khi mã sai").isZero();
    }

    @Test
    void maHetHan_biTuChoi() throws Exception {
        String mail = uniqueEmail();
        send(mail, 200);
        String code = sentCode(mail);
        jdbc.update("UPDATE login_codes SET expires_at = now() - interval '1 minute' WHERE email = ?", mail);
        assertThat(check(mail, code, false, 400).get("message").asText()).contains("hết hạn");
    }

    @Test
    void taiKhoanBiKhoa_khongNhanMa() throws Exception {
        String mail = uniqueEmail();
        registerJson(
                "{\"name\":\"Khách Khóa\",\"email\":\"" + mail + "\",\"password\":\"MatKhauCu1\"}");
        jdbc.update("UPDATE users SET is_active = false WHERE email = ?", mail);
        org.mockito.Mockito.clearInvocations(email); // bỏ email xác nhận lúc đăng ký
        assertThat(send(mail, 200).get("message").asText()).contains("đã được gửi");
        Thread.sleep(300);
        verify(email, never()).send(eq(mail), anyString(), anyString());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM login_codes WHERE email = ?", Long.class, mail)).isZero();
    }

    @Test
    void emailKhongHopLe_400() throws Exception {
        assertThat(send("khong-phai-email", 400).get("message").asText()).contains("email hợp lệ");
    }
}
