package com.mamais01.backend.chatbot.knowledge;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Cấu hình kho tri thức RAG (prefix "chatbot.knowledge").
 *
 * @param enabled             bật / tắt RAG (tắt thì chatbot đưa toàn bộ chính sách vào prompt như trước)
 * @param collection          collection MongoDB lưu document + vector
 * @param indexName           tên chỉ mục Atlas Vector Search
 * @param dimensions          số chiều vector (phải khớp cấu hình model embedding)
 * @param policyTopK          số mục chính sách đưa vào prompt mỗi câu hỏi
 * @param productTopK         số sản phẩm trả về khi tìm theo nhu cầu
 * @param resyncIntervalHours chu kỳ đồng bộ định kỳ
 */
@ConfigurationProperties(prefix = "chatbot.knowledge")
public record KnowledgeProperties(
        boolean enabled,
        String collection,
        String indexName,
        int dimensions,
        int policyTopK,
        int productTopK,
        int resyncIntervalHours) {

    public KnowledgeProperties {
        if (collection == null || collection.isBlank()) collection = "chatbot_knowledge";
        if (indexName == null || indexName.isBlank()) indexName = "chatbot_knowledge_vector_index";
        if (dimensions <= 0) dimensions = 768;
        if (policyTopK <= 0) policyTopK = 4;
        if (productTopK <= 0) productTopK = 5;
        if (resyncIntervalHours <= 0) resyncIntervalHours = 6;
    }
}
