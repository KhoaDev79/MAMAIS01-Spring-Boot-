package com.mamais01.backend.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    /** Ảnh logo nhúng trong email (tạo bởi frontend/scripts/brand/email_logo.cjs). */
    static final String LOGO_CID = "brand-logo";
    private static final org.springframework.core.io.ClassPathResource LOGO =
            new org.springframework.core.io.ClassPathResource("email/brand-logo.png");

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    /** Gửi bất đồng bộ; lỗi gửi chỉ ghi log (không ghi địa chỉ người nhận để bảo vệ dữ liệu cá nhân). */
    @Async
    public void sendEmail(String to, String subject, String htmlBody) {
        try {
            send(to, subject, htmlBody);
        } catch (MessagingException | MailException e) {
            log.warn("Không gửi được email \"{}\"", subject, e);
        }
    }

    /** Gửi ngay và BÁO LỖI cho người gọi (dùng cho outbox: lỗi → thử lại sau). */
    public void send(String to, String subject, String htmlBody) throws MessagingException {
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        helper.setTo(to);
        helper.setSubject(subject);
        helper.setText(htmlBody, true); // HTML
        // Logo MAMAÉ Atelier nhúng trong email (layout.html dùng cid:brand-logo) — hiện đúng ở mọi hộp thư, không cần link ảnh
        if (htmlBody != null && htmlBody.contains("cid:" + LOGO_CID)) {
            helper.addInline(LOGO_CID, LOGO, "image/png");
        }
        mailSender.send(message);
    }
}
