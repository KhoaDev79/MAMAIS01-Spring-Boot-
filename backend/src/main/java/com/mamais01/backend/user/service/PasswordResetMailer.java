package com.mamais01.backend.user.service;

import com.mamais01.backend.service.EmailService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import static org.springframework.web.util.HtmlUtils.htmlEscape;

/**
 * Email của chức năng quên mật khẩu.
 *
 * <p>Mã 6 số được gửi TRỰC TIẾP (chạy nền), không qua outbox: outbox lưu nội dung vào database dạng chữ thường, trái với
 * quy tắc chỉ lưu mã dạng băm. Gửi lỗi → khách bấm "Gửi lại mã". Chạy nền còn giúp thời gian phản hồi như nhau dù email
 * có tồn tại hay không (không dò được danh sách khách qua độ trễ).</p>
 */
@Component
public class PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetMailer.class);
    private final EmailService email;

    public PasswordResetMailer(EmailService email) {
        this.email = email;
    }

    @Async
    public void sendCode(String to, String name, String code, boolean googleAccount) {
        String googleNote = googleAccount
                ? "<p style=\"margin:16px 0 0;font-size:13px;color:#6b7280\">Tài khoản của bạn đang đăng nhập bằng Google — bạn vẫn có thể tiếp tục đăng nhập bằng Google như bình thường. "
                  + "Mã này dùng để đặt thêm mật khẩu nếu bạn muốn đăng nhập bằng email.</p>"
                : "";
        String html = layout("Mã đặt lại mật khẩu",
                "<p style=\"margin:0 0 16px\">Xin chào " + htmlEscape(name == null ? "bạn" : name) + ",</p>"
                + "<p style=\"margin:0 0 20px\">Mã xác nhận để đặt lại mật khẩu MAMAIS01 của bạn là:</p>"
                + "<p style=\"margin:0 0 20px;font-size:32px;font-weight:700;letter-spacing:8px;color:#111\">" + code + "</p>"
                + "<p style=\"margin:0;font-size:13px;color:#6b7280\">Mã có hiệu lực trong <b>10 phút</b> và chỉ dùng được 1 lần. "
                + "Không chia sẻ mã này cho bất kỳ ai, kể cả người xưng là nhân viên MAMAIS01.</p>"
                + googleNote
                + "<p style=\"margin:16px 0 0;font-size:13px;color:#6b7280\">Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này — mật khẩu của bạn vẫn giữ nguyên.</p>");
        try {
            email.send(to, "[MAMAIS01] Mã đặt lại mật khẩu: " + code, html);
        } catch (Exception e) {
            log.warn("[password-reset] Gửi mã thất bại: {}", e.getMessage()); // không ghi email / mã ra log
        }
    }

    /** Mã đăng nhập không mật khẩu (EmailCodeLoginService). */
    @Async
    public void sendLoginCode(String to, String name, String code, boolean newAccount) {
        String greeting = newAccount ? "Chào mừng bạn đến với MAMAIS01," : "Xin chào " + htmlEscape(name == null ? "bạn" : name) + ",";
        String html = layout("Mã đăng nhập",
                "<p style=\"margin:0 0 16px\">" + greeting + "</p>"
                + "<p style=\"margin:0 0 20px\">Mã đăng nhập MAMAIS01 của bạn là:</p>"
                + "<p style=\"margin:0 0 20px;font-size:32px;font-weight:700;letter-spacing:8px;color:#111\">" + code + "</p>"
                + "<p style=\"margin:0;font-size:13px;color:#6b7280\">Mã có hiệu lực trong <b>10 phút</b> và chỉ dùng được 1 lần. "
                + "Không chia sẻ mã này cho bất kỳ ai, kể cả người xưng là nhân viên MAMAIS01.</p>"
                + (newAccount ? "<p style=\"margin:16px 0 0;font-size:13px;color:#6b7280\">Nhập mã là tài khoản của bạn được tạo ngay, không cần mật khẩu.</p>" : "")
                + "<p style=\"margin:16px 0 0;font-size:13px;color:#6b7280\">Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.</p>");
        try {
            email.send(to, "[MAMAIS01] Mã đăng nhập: " + code, html);
        } catch (Exception e) {
            log.warn("[login-code] Gửi mã thất bại: {}", e.getMessage()); // không ghi email / mã ra log
        }
    }

    /** Email "mật khẩu vừa được đổi" (gửi qua outbox, có thử lại). */
    void sendChanged(String to, String name) throws Exception {
        String html = layout("Mật khẩu đã được thay đổi",
                "<p style=\"margin:0 0 16px\">Xin chào " + htmlEscape(name == null ? "bạn" : name) + ",</p>"
                + "<p style=\"margin:0 0 16px\">Mật khẩu tài khoản MAMAIS01 của bạn vừa được thay đổi. Các thiết bị khác đang đăng nhập đã được đăng xuất.</p>"
                + "<p style=\"margin:0;font-size:13px;color:#6b7280\">Nếu không phải bạn thực hiện, hãy dùng chức năng <b>Quên mật khẩu</b> để đặt lại ngay "
                + "và liên hệ shop qua hotline +84 387 466 222 hoặc email CONTACT@MAMAIS01.COM.</p>");
        email.send(to, "[MAMAIS01] Mật khẩu của bạn vừa được thay đổi", html);
    }

    private static String layout(String title, String body) {
        return "<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;margin:0 auto;font-family:Arial,sans-serif;color:#111;line-height:1.6\">"
                + "<tr><td style=\"padding:24px 0;border-bottom:1px solid #e5e5e5;font-size:20px;font-weight:900;letter-spacing:-0.5px\">MAMAIS01</td></tr>"
                + "<tr><td style=\"padding:24px 0 8px;font-size:18px;font-weight:700\">" + title + "</td></tr>"
                + "<tr><td style=\"padding:8px 0 24px;font-size:15px\">" + body + "</td></tr>"
                + "<tr><td style=\"padding:16px 0;border-top:1px solid #e5e5e5;font-size:12px;color:#9ca3af\">&copy; MAMAIS01. Email tự động, vui lòng không trả lời.</td></tr>"
                + "</table>";
    }
}
