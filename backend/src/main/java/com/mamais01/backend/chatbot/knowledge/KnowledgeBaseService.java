package com.mamais01.backend.chatbot.knowledge;

import com.mamais01.backend.event.ProductChangedEvent;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import com.mongodb.client.MongoCollection;
import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.Filter;
import org.springframework.ai.vectorstore.mongodb.atlas.MongoDBAtlasVectorStore;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Kho tri thức của chatbot trên MongoDB Atlas Vector Search (Spring AI VectorStore).
 *
 * Vòng đời:
 *  1. Khởi động: tạo collection + chỉ mục vector (nếu chưa có), đồng bộ chính sách và sản phẩm.
 *  2. Admin tạo / sửa / xóa sản phẩm → cập nhật đúng document đó (ProductChangedEvent).
 *  3. Đồng bộ định kỳ để bắt các thay đổi khác (ví dụ sửa policies.md rồi deploy lại).
 *
 * Chỉ tạo lại embedding cho document có nội dung thay đổi (so sánh metadata.hash).
 * Mọi lỗi ở đây chỉ làm RAG tạm ngừng; chatbot tự quay về đưa toàn bộ chính sách vào prompt.
 */
@Service
public class KnowledgeBaseService {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeBaseService.class);
    private static final int EMBED_BATCH_SIZE = 20;
    private static final long INDEX_WAIT_MS = 120_000;

    public enum Status { DISABLED, INITIALIZING, READY, ERROR }

    private final KnowledgeProperties props;
    private final KnowledgeDocuments documents;
    private final ProductRepository productRepository;
    private final MongoTemplate mongoTemplate;
    private final VectorStore vectorStore; // null khi RAG tắt (thiếu API key hoặc enabled=false)
    private final VectorStore policyStore;

    private volatile Status status;
    private volatile String lastError;
    private volatile Instant lastSyncAt;
    private volatile Map<String, Object> lastSyncResult = Map.of();

    public KnowledgeBaseService(KnowledgeProperties props, KnowledgeDocuments documents,
                                ProductRepository productRepository, MongoTemplate mongoTemplate,
                                ObjectProvider<EmbeddingModel> embeddingModel) {
        this.props = props;
        this.documents = documents;
        this.productRepository = productRepository;
        this.mongoTemplate = mongoTemplate;

        EmbeddingModel model = embeddingModel.getIfAvailable();
        if (props.enabled() && model != null) {
            this.vectorStore = MongoDBAtlasVectorStore.builder(mongoTemplate, model)
                    .collectionName(props.collection())
                    .vectorIndexName(props.indexName())
                    .pathName("embedding")
                    .metadataFieldsToFilter(List.of(KnowledgeDocuments.TYPE))
                    .initializeSchema(false) // tự tạo chỉ mục ở ensureIndex() để kiểm soát lỗi
                    .build();
            this.status = Status.INITIALIZING;
        } else {
            this.vectorStore = null;
            this.status = Status.DISABLED;
            log.info("[knowledge] RAG tắt ({}).", props.enabled() ? "chưa có model embedding" : "chatbot.knowledge.enabled=false");
        }
        this.policyStore = new PolicyRetrievalStore();
    }

    /** RAG có được bật không (có model embedding). Khi bật, chatbot dùng QuestionAnswerAdvisor. */
    public boolean isEnabled() {
        return vectorStore != null;
    }

    public boolean isReady() {
        return status == Status.READY;
    }

    /** VectorStore dành cho QuestionAnswerAdvisor: chỉ trả về chính sách, có cơ chế dự phòng. */
    public VectorStore policyStore() {
        return policyStore;
    }

    // ===================== Khởi tạo =====================

    @Async
    @EventListener(ApplicationReadyEvent.class)
    public void initialize() {
        if (!isEnabled()) return;
        try {
            ensureIndex();
            syncAll();
            waitUntilQueryable();
            status = Status.READY;
            lastError = null;
            log.info("[knowledge] Sẵn sàng: {}", lastSyncResult);
        } catch (Exception e) {
            status = Status.ERROR;
            lastError = e.getMessage();
            log.warn("[knowledge] Không khởi tạo được Vector Database, chatbot dùng chính sách đầy đủ trong prompt. Lỗi: {}", e.getMessage());
        }
    }

    private void ensureIndex() {
        if (!mongoTemplate.collectionExists(props.collection())) {
            mongoTemplate.createCollection(props.collection());
        }
        if (findIndex().isPresent()) return;

        Document definition = new Document("fields", List.of(
                new Document("type", "vector").append("path", "embedding")
                        .append("numDimensions", props.dimensions()).append("similarity", "cosine"),
                new Document("type", "filter").append("path", "metadata." + KnowledgeDocuments.TYPE)));
        mongoTemplate.executeCommand(new Document("createSearchIndexes", props.collection())
                .append("indexes", List.of(new Document("name", props.indexName())
                        .append("type", "vectorSearch").append("definition", definition))));
        log.info("[knowledge] Đã tạo chỉ mục vector '{}' ({} chiều, cosine)", props.indexName(), props.dimensions());
    }

    private Optional<Document> findIndex() {
        MongoCollection<Document> collection = mongoTemplate.getCollection(props.collection());
        for (Document index : collection.listSearchIndexes().name(props.indexName())) {
            return Optional.of(index);
        }
        return Optional.empty();
    }

    /** Atlas xây chỉ mục bất đồng bộ: chờ tới khi truy vấn được. */
    private void waitUntilQueryable() throws InterruptedException {
        long deadline = System.currentTimeMillis() + INDEX_WAIT_MS;
        while (System.currentTimeMillis() < deadline) {
            Optional<Document> index = findIndex();
            if (index.isPresent() && Boolean.TRUE.equals(index.get().getBoolean("queryable"))) return;
            Thread.sleep(3000);
        }
        throw new IllegalStateException("Chỉ mục vector chưa sẵn sàng sau " + INDEX_WAIT_MS / 1000 + " giây");
    }

    // ===================== Đồng bộ =====================

    /** Đồng bộ toàn bộ: chính sách + sản phẩm đang bán. Chỉ tạo embedding cho nội dung mới / đã đổi. */
    public synchronized Map<String, Object> syncAll() {
        if (!isEnabled()) return Map.of("status", Status.DISABLED.name());

        List<org.springframework.ai.document.Document> desired = new ArrayList<>(documents.policies());
        productRepository.findAll().stream()
                .filter(Product::isActive)
                .map(documents::product)
                .forEach(desired::add);

        Map<String, String> existingHashes = existingHashes();
        List<org.springframework.ai.document.Document> changed = desired.stream()
                .filter(d -> !Objects.equals(existingHashes.get(d.getId()), d.getMetadata().get(KnowledgeDocuments.HASH)))
                .toList();
        Set<String> desiredIds = desired.stream().map(org.springframework.ai.document.Document::getId).collect(Collectors.toSet());
        List<String> removed = existingHashes.keySet().stream().filter(id -> !desiredIds.contains(id)).toList();

        for (int i = 0; i < changed.size(); i += EMBED_BATCH_SIZE) {
            vectorStore.add(changed.subList(i, Math.min(i + EMBED_BATCH_SIZE, changed.size())));
        }
        if (!removed.isEmpty()) vectorStore.delete(removed);

        long policies = desired.stream().filter(d -> KnowledgeDocuments.TYPE_POLICY.equals(d.getMetadata().get(KnowledgeDocuments.TYPE))).count();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("policyDocuments", policies);
        result.put("productDocuments", desired.size() - policies);
        result.put("embedded", changed.size());
        result.put("removed", removed.size());
        lastSyncAt = Instant.now();
        lastSyncResult = result;
        log.info("[knowledge] Đồng bộ xong: {}", result);
        return result;
    }

    private Map<String, String> existingHashes() {
        Map<String, String> hashes = new HashMap<>();
        Document projection = new Document("_id", 1).append("metadata." + KnowledgeDocuments.HASH, 1);
        for (Document d : mongoTemplate.getCollection(props.collection()).find().projection(projection)) {
            Document metadata = d.get("metadata", Document.class);
            hashes.put(String.valueOf(d.get("_id")), metadata == null ? null : metadata.getString(KnowledgeDocuments.HASH));
        }
        return hashes;
    }

    /** Admin thêm / sửa / xóa sản phẩm → cập nhật document tương ứng (chạy nền, không làm chậm thao tác admin). */
    @Async
    @EventListener
    public void onProductChanged(ProductChangedEvent event) {
        if (status != Status.READY) return; // lần đồng bộ đầy đủ tiếp theo sẽ cập nhật
        try {
            String docId = KnowledgeDocuments.productDocId(event.productId());
            Optional<Product> product = event.deleted() ? Optional.empty() : productRepository.findById(event.productId());
            if (product.isEmpty() || !product.get().isActive()) {
                vectorStore.delete(List.of(docId));
                log.info("[knowledge] Đã xóa sản phẩm {} khỏi Vector Database", event.productId());
                return;
            }
            var doc = documents.product(product.get());
            if (!Objects.equals(existingHashes().get(docId), doc.getMetadata().get(KnowledgeDocuments.HASH))) {
                vectorStore.add(List.of(doc));
                log.info("[knowledge] Đã cập nhật embedding sản phẩm {}", event.productId());
            }
        } catch (Exception e) {
            log.warn("[knowledge] Cập nhật sản phẩm {} thất bại (sẽ thử lại ở lần đồng bộ định kỳ): {}", event.productId(), e.getMessage());
        }
    }

    @Scheduled(initialDelayString = "#{${chatbot.knowledge.resync-interval-hours:6} * 3600000}",
               fixedDelayString = "#{${chatbot.knowledge.resync-interval-hours:6} * 3600000}")
    public void scheduledSync() {
        if (!isEnabled()) return;
        if (status != Status.READY) {
            initialize(); // thử khởi tạo lại nếu lần trước lỗi
            return;
        }
        try {
            syncAll();
        } catch (Exception e) {
            log.warn("[knowledge] Đồng bộ định kỳ thất bại: {}", e.getMessage());
        }
    }

    // ===================== Tìm kiếm =====================

    /** Kết quả tìm sản phẩm theo ngữ nghĩa: id sản phẩm + điểm tương đồng (0..1). */
    public record ProductMatch(String productId, double score) {}

    public List<ProductMatch> searchProducts(String need, int topK) {
        if (!isReady()) throw new IllegalStateException("Vector Database chưa sẵn sàng");
        return vectorStore.similaritySearch(SearchRequest.builder()
                        .query(need)
                        .topK(topK)
                        .filterExpression(KnowledgeDocuments.TYPE + " == '" + KnowledgeDocuments.TYPE_PRODUCT + "'")
                        .build())
                .stream()
                .map(d -> new ProductMatch(String.valueOf(d.getMetadata().get(KnowledgeDocuments.SOURCE_ID)),
                        d.getScore() == null ? 0 : d.getScore()))
                .toList();
    }

    /**
     * Sản phẩm GIỐNG NHẤT với 1 sản phẩm (mục "Sản phẩm tương tự"): dùng luôn vector đã lưu của sản phẩm đó làm truy vấn
     * {@code $vectorSearch} trên Atlas → không gọi Gemini, không tốn quota. Bỏ chính sản phẩm đó; xếp điểm giảm dần.
     * Sản phẩm chưa có vector (vừa tạo, chưa đồng bộ) → danh sách rỗng.
     */
    public List<ProductMatch> similarProducts(String productId, int topK) {
        if (!isReady()) throw new IllegalStateException("Vector Database chưa sẵn sàng");
        MongoCollection<Document> col = mongoTemplate.getCollection(props.collection());
        Document self = col.find(new Document("_id", KnowledgeDocuments.productDocId(productId)))
                .projection(new Document("embedding", 1)).first();
        if (self == null || !(self.get("embedding") instanceof List<?> vector) || vector.isEmpty()) return List.of();

        List<Document> pipeline = List.of(
                new Document("$vectorSearch", new Document("index", props.indexName())
                        .append("path", "embedding")
                        .append("queryVector", vector)
                        .append("numCandidates", Math.max(100, topK * 10))
                        .append("limit", topK + 1)
                        .append("filter", new Document("metadata." + KnowledgeDocuments.TYPE, KnowledgeDocuments.TYPE_PRODUCT))),
                new Document("$project", new Document("metadata." + KnowledgeDocuments.SOURCE_ID, 1)
                        .append("score", new Document("$meta", "vectorSearchScore"))));
        List<ProductMatch> out = new ArrayList<>();
        for (Document d : col.aggregate(pipeline)) {
            Document metadata = d.get("metadata", Document.class);
            String id = metadata == null ? null : metadata.getString(KnowledgeDocuments.SOURCE_ID);
            if (id == null || id.equals(productId)) continue;
            Number score = d.get("score", Number.class);
            out.add(new ProductMatch(id, score == null ? 0 : score.doubleValue()));
            if (out.size() == topK) break;
        }
        return out;
    }

    public Map<String, Object> statusInfo() {
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("status", status.name());
        info.put("collection", props.collection());
        info.put("index", props.indexName());
        info.put("dimensions", props.dimensions());
        info.put("lastSyncAt", lastSyncAt);
        info.put("lastSync", lastSyncResult);
        if (lastError != null) info.put("lastError", lastError);
        return info;
    }

    /**
     * VectorStore chỉ đọc cho QuestionAnswerAdvisor: tìm top-K mục chính sách liên quan tới câu hỏi.
     * Nếu Vector Database chưa sẵn sàng hoặc lỗi (hết quota embedding...), trả về TOÀN BỘ chính sách
     * để chatbot vẫn trả lời đúng như khi chưa có RAG.
     */
    private class PolicyRetrievalStore implements VectorStore {

        @Override
        public List<org.springframework.ai.document.Document> similaritySearch(SearchRequest request) {
            if (isReady()) {
                try {
                    List<org.springframework.ai.document.Document> found = vectorStore.similaritySearch(
                            SearchRequest.from(request)
                                    .topK(props.policyTopK())
                                    .filterExpression(KnowledgeDocuments.TYPE + " == '" + KnowledgeDocuments.TYPE_POLICY + "'")
                                    .build());
                    if (!found.isEmpty()) {
                        log.info("[knowledge] RAG chọn mục chính sách: {}", found.stream().map(d -> d.getMetadata().get(KnowledgeDocuments.TITLE)).toList());
                        return found;
                    }
                } catch (Exception e) {
                    log.warn("[knowledge] Tra cứu chính sách lỗi, dùng toàn bộ chính sách: {}", e.getMessage());
                }
            }
            return documents.policies();
        }

        @Override
        public void add(List<org.springframework.ai.document.Document> docs) {
            throw new UnsupportedOperationException("Chỉ đọc");
        }

        @Override
        public void delete(List<String> idList) {
            throw new UnsupportedOperationException("Chỉ đọc");
        }

        @Override
        public void delete(Filter.Expression filterExpression) {
            throw new UnsupportedOperationException("Chỉ đọc");
        }
    }
}
