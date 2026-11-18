package com.mamais01.backend.chatbot.knowledge;

import com.mamais01.backend.model.Product;
import com.mamais01.backend.model.Variant;
import org.junit.jupiter.api.Test;
import org.springframework.ai.document.Document;
import org.springframework.core.io.ClassPathResource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class KnowledgeDocumentsTest {

    private final KnowledgeDocuments documents = new KnowledgeDocuments(new ClassPathResource("chatbot/policies.md"));

    @Test
    void policies_moiMucLaMotDocument() {
        List<Document> policies = documents.policies();

        assertThat(policies).isNotEmpty();
        assertThat(policies).allSatisfy(d -> {
            assertThat(d.getId()).startsWith("policy:");
            assertThat(d.getMetadata()).containsEntry(KnowledgeDocuments.TYPE, KnowledgeDocuments.TYPE_POLICY);
            assertThat(d.getText()).doesNotContain("<!--"); // bỏ ghi chú dành cho chủ shop
        });
        assertThat(policies).extracting(d -> d.getMetadata().get(KnowledgeDocuments.TITLE))
                .contains("Vận chuyển", "Thanh toán", "Đổi hàng", "Trả hàng và hoàn tiền", "Bảo hành", "Liên hệ");
        // id không trùng nhau
        assertThat(policies).extracting(Document::getId).doesNotHaveDuplicates();
    }

    @Test
    void product_khongDuaGiaVaTonKhoVaoEmbedding() {
        Product p = product("Áo thun cotton thoáng mát");
        p.setPrice(390000.0);
        Variant v = new Variant();
        v.setSize("M");
        v.setStock(7);
        p.setVariants(List.of(v));

        Document doc = documents.product(p);

        assertThat(doc.getId()).isEqualTo("product:p1");
        assertThat(doc.getText()).contains("SUMMER TEE", "áo thun", "cotton");
        assertThat(doc.getText()).doesNotContain("390000", "390.000");
        assertThat(doc.getMetadata()).containsEntry(KnowledgeDocuments.SOURCE_ID, "p1");
    }

    @Test
    void product_hashChiDoiKhiNoiDungDoi() {
        Product a = product("Mô tả A");
        Product sameTextNewPrice = product("Mô tả A");
        sameTextNewPrice.setPrice(999.0);
        Product changed = product("Mô tả B");

        Object hashA = documents.product(a).getMetadata().get(KnowledgeDocuments.HASH);
        assertThat(documents.product(sameTextNewPrice).getMetadata().get(KnowledgeDocuments.HASH)).isEqualTo(hashA);
        assertThat(documents.product(changed).getMetadata().get(KnowledgeDocuments.HASH)).isNotEqualTo(hashA);
    }

    private static Product product(String description) {
        Product p = new Product();
        p.setId("p1");
        p.setName("SUMMER TEE");
        p.setSlug("summer-tee");
        p.setCategory("TEES");
        p.setGender("unisex");
        p.setDescription(description);
        return p;
    }
}
