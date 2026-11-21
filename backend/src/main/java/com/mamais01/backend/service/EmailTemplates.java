package com.mamais01.backend.service;

import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

import java.time.Year;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Dựng HTML email từ template Thymeleaf trong {@code src/main/resources/templates/email/}: mọi email dùng chung khung
 * {@code layout.html} (logo, chân email); phần nội dung là file riêng ({@code code.html}, {@code order-confirmation.html}...).
 * Sửa giao diện email = sửa file HTML, không cần đụng code Java. Chữ khách nhập được Thymeleaf tự escape (th:text).
 */
public final class EmailTemplates {

    public static final String HOTLINE = "+84 387 466 222";
    public static final String CONTACT_EMAIL = "CONTACT@MAMAIS01.COM";
    private static final ZoneId VN = ZoneId.of("Asia/Ho_Chi_Minh");

    private static final TemplateEngine ENGINE = build();

    private EmailTemplates() {
    }

    private static TemplateEngine build() {
        ClassLoaderTemplateResolver resolver = new ClassLoaderTemplateResolver();
        resolver.setPrefix("templates/");
        resolver.setSuffix(".html");
        resolver.setTemplateMode(TemplateMode.HTML);
        resolver.setCharacterEncoding("UTF-8");
        resolver.setCacheable(true);
        TemplateEngine engine = new TemplateEngine();
        engine.setTemplateResolver(resolver);
        return engine;
    }

    /**
     * @param body    tên file nội dung trong templates/email (vd. "code")
     * @param subject tiêu đề email (dùng cho thẻ title)
     * @param preheader dòng xem trước trong hộp thư
     * @param siteUrl địa chỉ website (trống → email không có link về website)
     */
    public static String render(String body, String subject, String preheader, String siteUrl, Map<String, Object> vars) {
        Map<String, Object> all = new HashMap<>(vars);
        all.put("bodyTemplate", "email/" + body);
        all.put("subject", subject);
        all.put("preheader", preheader);
        all.put("siteUrl", siteUrl == null ? "" : siteUrl.trim().replaceAll("/+$", ""));
        all.put("year", Year.now(VN).getValue());
        all.put("hotline", HOTLINE);
        all.put("contactEmail", CONTACT_EMAIL);
        return ENGINE.process("email/layout", new Context(Locale.forLanguageTag("vi-VN"), all));
    }

    public static ZoneId zone() {
        return VN;
    }
}
