package com.mamais01.backend.chatbot.knowledge;

import com.mamais01.backend.model.Product;
import org.springframework.ai.document.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Chuyển dữ liệu thật của shop thành Document (văn bản + metadata) để tạo embedding:
 *  - Chính sách: mỗi mục "## ..." trong chatbot/policies.md là 1 document.
 *  - Sản phẩm: mỗi sản phẩm đang bán là 1 document (tên, danh mục, giới tính, tình trạng, mô tả).
 *    Giá và tồn kho KHÔNG đưa vào embedding vì thay đổi liên tục: luôn đọc trực tiếp từ database.
 *
 * Metadata "hash" dùng để chỉ tạo lại embedding khi nội dung thay đổi (tiết kiệm quota).
 */
@Component
public class KnowledgeDocuments {

    public static final String TYPE = "type";
    public static final String TYPE_POLICY = "policy";
    public static final String TYPE_PRODUCT = "product";
    public static final String SOURCE_ID = "sourceId";
    public static final String TITLE = "title";
    public static final String SLUG = "slug";
    public static final String HASH = "hash";

    // Nhãn tiếng Việt cho danh mục / giới tính đang dùng trong hệ thống, giúp khách hỏi bằng tiếng Việt vẫn tìm đúng
    private static final Map<String, String> CATEGORY_VI = Map.of(
            "TEES", "áo thun, áo phông",
            "SHIRTS", "áo sơ mi",
            "HOODIES", "áo hoodie, áo nỉ có mũ",
            "SWEATERS", "áo sweater, áo nỉ, áo len",
            "OUTERWEAR", "áo khoác",
            "PANTS", "quần dài",
            "SHORTS", "quần short, quần ngắn",
            "ACCESSORIES", "phụ kiện");
    private static final Map<String, String> GENDER_VI = Map.of(
            "nam", "nam", "nu", "nữ", "unisex", "unisex (nam và nữ)", "all", "nam và nữ");

    private final Resource policiesFile;

    public KnowledgeDocuments(@Value("classpath:chatbot/policies.md") Resource policiesFile) {
        this.policiesFile = policiesFile;
    }

    /** Mỗi mục "## Tiêu đề" trong policies.md thành 1 document. */
    public List<Document> policies() {
        String markdown;
        try {
            markdown = policiesFile.getContentAsString(StandardCharsets.UTF_8).replaceAll("(?s)<!--.*?-->", "");
        } catch (IOException e) {
            throw new IllegalStateException("Không đọc được chatbot/policies.md", e);
        }

        List<Document> docs = new ArrayList<>();
        String heading = null;
        StringBuilder body = new StringBuilder();
        for (String line : markdown.split("\\R")) {
            if (line.startsWith("## ")) {
                addPolicy(docs, heading, body);
                heading = line.substring(3).trim();
                body.setLength(0);
            } else if (heading != null) {
                body.append(line).append('\n');
            }
        }
        addPolicy(docs, heading, body);
        return docs;
    }

    private void addPolicy(List<Document> docs, String heading, StringBuilder body) {
        if (heading == null || body.toString().isBlank()) return;
        String text = "Chính sách shop MAMAIS01 - " + heading + "\n" + body.toString().trim();
        String key = slugify(heading);
        docs.add(Document.builder()
                .id("policy:" + key)
                .text(text)
                .metadata(Map.of(TYPE, TYPE_POLICY, SOURCE_ID, key, TITLE, heading, HASH, sha256(text)))
                .build());
    }

    /** Document cho 1 sản phẩm đang bán. */
    public Document product(Product p) {
        StringBuilder text = new StringBuilder();
        text.append("Sản phẩm: ").append(p.getName()).append('\n');
        if (p.getCategory() != null) {
            text.append("Danh mục: ").append(p.getCategory());
            String vi = CATEGORY_VI.get(p.getCategory());
            if (vi != null) text.append(" (").append(vi).append(')');
            text.append('\n');
        }
        if (p.getGender() != null) text.append("Dành cho: ").append(GENDER_VI.getOrDefault(p.getGender(), p.getGender())).append('\n');
        if (p.getCondition() != null && !p.getCondition().isBlank()) text.append("Tình trạng: ").append(p.getCondition()).append('\n');
        if (p.getTags() != null && !p.getTags().isEmpty()) text.append("Tags: ").append(String.join(", ", p.getTags())).append('\n');
        if (p.getDescription() != null && !p.getDescription().isBlank()) {
            String desc = p.getDescription().trim();
            text.append("Mô tả: ").append(desc.length() > 1500 ? desc.substring(0, 1500) : desc);
        }
        String content = text.toString().trim();
        return Document.builder()
                .id(productDocId(p.getId()))
                .text(content)
                .metadata(Map.of(TYPE, TYPE_PRODUCT, SOURCE_ID, p.getId(), TITLE, p.getName(),
                        SLUG, p.getSlug() == null ? "" : p.getSlug(), HASH, sha256(content)))
                .build();
    }

    public static String productDocId(String productId) {
        return "product:" + productId;
    }

    /** Toàn bộ chính sách dạng văn bản (dùng khi Vector Database chưa sẵn sàng). */
    public String policiesAsText() {
        return policies().stream().map(Document::getText).collect(Collectors.joining("\n\n"));
    }

    private static String slugify(String s) {
        String noAccent = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd').replace('Đ', 'D');
        return noAccent.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
    }

    private static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
