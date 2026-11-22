package com.mamais01.backend.user.service;

import com.mamais01.backend.service.EmailService;
import com.mamais01.backend.service.EmailTemplates;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Email tài khoản: mã đăng nhập / xác nhận đăng ký, mã đặt lại mật khẩu, báo đã đổi mật khẩu.
 * Giao diện: templates/email/code.html và password-changed.html (khung chung layout.html).
 *
 * <p>Mã 6 số được gửi TRỰC TIẾP (chạy nền), không qua outbox: outbox lưu nội dung vào database dạng chữ thường, trái với
 * quy tắc chỉ lưu mã dạng băm. Gửi lỗi → khách bấm "Gửi lại mã". Chạy nền còn giúp thời gian phản hồi như nhau dù email
 * có tồn tại hay không (không dò được danh sách khách qua độ trễ).</p>
 *
 * <p>Mã luôn nằm trong TIÊU ĐỀ email: Gmail hiện nút "Sao chép mã", iPhone / Mac tự điền mã từ Mail.</p>
 */
@Component
public class PasswordResetMailer {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetMailer.class);
    private static final int CODE_MINUTES = 10;
    private final EmailService email;
    private String siteUrl = "";

    public PasswordResetMailer(EmailService email) {
        this.email = email;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void siteUrl(@org.springframework.beans.factory.annotation.Value("${app.site-url:}") String siteUrl) {
        this.siteUrl = siteUrl == null ? "" : siteUrl;
    }

    @Async
    public void sendCode(String to, String name, String code, boolean googleAccount) {
        List<String> notes = new ArrayList<>();
        if (googleAccount) {
            notes.add("Tài khoản của bạn đang đăng nhập bằng Google — bạn vẫn đăng nhập bằng Google như bình thường. "
                    + "Mã này dùng để đặt thêm mật khẩu nếu bạn muốn đăng nhập bằng email.");
        }
        String subject = "[MAMAÉ Atelier] Mã đặt lại mật khẩu: " + code;
        String html = codeEmail(subject, "Mã đặt lại mật khẩu", "Xin chào " + displayName(name) + ",",
                "Mã xác nhận để đặt lại mật khẩu MAMAÉ Atelier của bạn là:", code, notes,
                "Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này — mật khẩu của bạn vẫn giữ nguyên.");
        try {
            email.send(to, subject, html);
        } catch (Exception e) {
            log.warn("[password-reset] Gửi mã thất bại: {}", e.getMessage()); // không ghi email / mã ra log
        }
    }

    /** Mã đăng nhập không mật khẩu / mã xác nhận đăng ký (EmailCodeLoginService). */
    @Async
    public void sendLoginCode(String to, String name, String code, boolean newAccount) {
        String subject = newAccount ? "[MAMAÉ Atelier] Mã xác nhận đăng ký: " + code : "[MAMAÉ Atelier] Mã đăng nhập: " + code;
        String html = newAccount
                ? codeEmail(subject, "Xác nhận đăng ký", "Chào mừng bạn đến với MAMAÉ Atelier,",
                        "Mã xác nhận để hoàn tất đăng ký tài khoản của bạn là:", code,
                        List.of("Nhập mã trên trang MAMAÉ Atelier là tài khoản của bạn được tạo ngay."),
                        "Nếu bạn không đăng ký tài khoản MAMAÉ Atelier, hãy bỏ qua email này — sẽ không có tài khoản nào được tạo.")
                : codeEmail(subject, "Mã đăng nhập", "Xin chào " + displayName(name) + ",",
                        "Mã đăng nhập MAMAÉ Atelier của bạn là:", code, List.of(),
                        "Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.");
        try {
            email.send(to, subject, html);
        } catch (Exception e) {
            log.warn("[login-code] Gửi mã thất bại: {}", e.getMessage()); // không ghi email / mã ra log
        }
    }

    /** Email "mật khẩu vừa được đổi" (gửi qua outbox, có thử lại). */
    void sendChanged(String to, String name) throws Exception {
        String subject = "[MAMAÉ Atelier] Mật khẩu của bạn vừa được thay đổi";
        String html = EmailTemplates.render("password-changed", subject,
                "Mật khẩu tài khoản MAMAÉ Atelier của bạn vừa được thay đổi.", siteUrl, Map.of("name", displayName(name)));
        email.send(to, subject, html);
    }

    String codeEmail(String subject, String heading, String greeting, String intro, String code, List<String> notes,
                     String ignoreNote) {
        return EmailTemplates.render("code", subject, heading + ": " + code + " — hiệu lực " + CODE_MINUTES + " phút", siteUrl,
                Map.of("heading", heading, "greeting", greeting, "intro", intro, "code", code,
                        "minutes", CODE_MINUTES, "notes", notes, "ignoreNote", ignoreNote));
    }

    private static String displayName(String name) {
        return name == null || name.isBlank() ? "bạn" : name;
    }
}
