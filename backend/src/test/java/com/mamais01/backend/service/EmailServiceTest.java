package com.mamais01.backend.service;

import jakarta.mail.BodyPart;
import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.javamail.JavaMailSender;

import java.util.ArrayList;
import java.util.List;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Logo nhúng trong email: có cid:brand-logo → đính kèm ảnh PNG (hiện đúng ở mọi hộp thư); không có → không đính kèm. */
class EmailServiceTest {

    private MimeMessage sent(String html) throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        new EmailService(sender).send("khach@mail.com", "[MAMAÉ Atelier] Thử", html);
        ArgumentCaptor<MimeMessage> cap = ArgumentCaptor.forClass(MimeMessage.class);
        verify(sender).send(cap.capture());
        MimeMessage m = cap.getValue();
        m.saveChanges();
        return m;
    }

    private static void collect(Part p, List<Part> out) throws Exception {
        out.add(p);
        if (p.getContent() instanceof Multipart mp) for (int i = 0; i < mp.getCount(); i++) collect(mp.getBodyPart(i), out);
    }

    private static List<BodyPart> inlineLogos(MimeMessage m) throws Exception {
        List<Part> all = new ArrayList<>();
        collect(m, all);
        List<BodyPart> logos = new ArrayList<>();
        for (Part p : all) {
            String[] cid = p.getHeader("Content-ID");
            if (p instanceof BodyPart bp && cid != null && cid[0].contains("brand-logo")) logos.add(bp);
        }
        return logos;
    }

    @Test
    void coLogoTrongEmail_dinhKemAnhPng() throws Exception {
        MimeMessage m = sent("<html><body><img src=\"cid:brand-logo\" alt=\"MAMAÉ Atelier\"></body></html>");
        List<BodyPart> logos = inlineLogos(m);
        assertThat(logos).hasSize(1);
        assertThat(logos.get(0).getContentType()).startsWith("image/png");
        assertThat(logos.get(0).getInputStream().readAllBytes().length).as("ảnh logo thật").isGreaterThan(500);
    }

    @Test
    void khongDungLogo_khongDinhKem() throws Exception {
        assertThat(inlineLogos(sent("<p>Không có logo</p>"))).isEmpty();
    }

    @Test
    void emailThat_layoutCoLogoAnh() {
        String html = new com.mamais01.backend.user.service.PasswordResetMailerProbe().code("123456");
        assertThat(html).contains("src=\"cid:brand-logo\"").contains("alt=\"MAMA&Eacute; Atelier\"");
    }
}
