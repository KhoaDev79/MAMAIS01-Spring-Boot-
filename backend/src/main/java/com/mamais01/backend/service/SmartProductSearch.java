package com.mamais01.backend.service;

import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Tìm kiếm thông minh cho ô tìm kiếm của cửa hàng (tìm kiếm LAI = khớp chữ + khớp ý nghĩa).
 *
 * <ol>
 *   <li>Khớp chữ như trước: tên / mô tả / tags chứa từ khóa.</li>
 *   <li>Khớp ý nghĩa: hỏi Vector DB (embedding Gemini trên MongoDB Atlas, cùng kho với chatbot) các sản phẩm gần nghĩa
 *       nhất, chỉ nhận sản phẩm có điểm giống ≥ {@code minScore} — "áo khoác đen đi chơi tối", "đồ đi biển" vẫn ra hàng
 *       dù tên không chứa các chữ đó.</li>
 *   <li>Gộp 2 nguồn, vẫn áp đúng mọi bộ lọc (danh mục, size, giá, còn hàng…). Sắp xếp mặc định → xếp theo độ liên quan:
 *       khớp tên → khớp mô tả / tags → khớp ý nghĩa (điểm cao trước). Chọn sắp xếp khác (giá, mới nhất…) thì giữ nguyên.</li>
 *   <li>Vector DB tắt / chưa sẵn sàng / lỗi → tự quay về tìm thường, website không bị ảnh hưởng.</li>
 * </ol>
 * Kết quả cả trang được cache Redis ở {@code ProductController} như cũ → cùng 1 câu tìm không gọi Gemini lại.
 */
@Service
public class SmartProductSearch {

    private static final Logger log = LoggerFactory.getLogger(SmartProductSearch.class);
    /** Số sản phẩm gần nghĩa nhất lấy từ Vector DB trước khi lọc theo điểm. */
    static final int CANDIDATES = 30;
    /** Danh mục nhỏ (vài trăm sản phẩm): xếp hạng trong bộ nhớ, tối đa từng này kết quả. */
    static final int MAX_RESULTS = 200;

    /** Kết quả: 1 trang sản phẩm + id các sản phẩm CHỈ khớp nhờ AI (để giao diện gắn nhãn "Gợi ý bằng AI"). */
    public record Result(Page<Product> page, List<String> aiMatchIds, boolean smart) {}

    private final ProductRepository products;
    private final ObjectProvider<KnowledgeBaseService> knowledge;
    private final ObjectProvider<InventoryService> inventory;
    private final double minScore;
    private final double window;
    private final int maxAi;

    /**
     * Ngưỡng đo trên dữ liệu thật (15/11, embedding Gemini 768 chiều): điểm của Atlas dồn trong khoảng hẹp ~0,75–0,85 nên
     * ngưỡng cố định không phân biệt được. Lọc 3 lớp: điểm ≥ {@code minScore} (câu vô nghĩa như "xyz123", "điện thoại
     * iphone" chỉ đạt ~0,76–0,78 → không ra gì) · chỉ lấy sản phẩm cách điểm cao nhất ≤ {@code window} · tối đa {@code maxAi}.
     */
    public SmartProductSearch(ProductRepository products,
                              ObjectProvider<KnowledgeBaseService> knowledge,
                              ObjectProvider<InventoryService> inventory,
                              @Value("${chatbot.knowledge.search-min-score:0.79}") double minScore,
                              @Value("${chatbot.knowledge.search-score-window:0.03}") double window,
                              @Value("${chatbot.knowledge.search-max-ai-results:8}") int maxAi) {
        this.products = products;
        this.knowledge = knowledge;
        this.inventory = inventory;
        this.minScore = minScore;
        this.window = window;
        this.maxAi = maxAi;
    }

    public Result search(String search, List<String> categories, List<String> genders, List<String> conditions,
                         String availability, Double minPrice, Double maxPrice, List<String> sizes,
                         String sort, Sort sortObj, int page, int limit) {
        String q = search.trim();
        Map<String, Double> scores = semanticScores(q);

        List<Product> all = products.findProductsWithFilters(q, new ArrayList<>(scores.keySet()), categories, genders,
                conditions, availability, minPrice, maxPrice, sizes, null, false,
                PageRequest.of(0, MAX_RESULTS, sortObj)).getContent();

        String needle = q.toLowerCase(Locale.ROOT);
        Map<String, Integer> rank = new HashMap<>();
        for (Product p : all) rank.put(p.getId(), textRank(p, needle));

        List<Product> ordered = new ArrayList<>(all);
        boolean relevance = sort == null || "position".equals(sort);
        if (relevance) {
            // Món hết hàng luôn dồn về cuối (như danh sách thường). Ổn định: cùng nhóm thì giữ thứ tự cũ
            // (vị trí hiển thị), riêng nhóm "khớp ý nghĩa" xếp theo điểm
            ordered.sort(Comparator.<Product, Boolean>comparing(SmartProductSearch::soldOut)
                    .thenComparingInt(p -> rank.get(p.getId()))
                    .thenComparing(p -> rank.get(p.getId()) == 2 ? -scores.getOrDefault(p.getId(), 0.0) : 0.0));
        }

        int from = Math.min((page - 1) * limit, ordered.size());
        List<Product> slice = new ArrayList<>(ordered.subList(from, Math.min(from + limit, ordered.size())));
        InventoryService inv = inventory.getIfAvailable();
        if (inv != null) inv.hydrateVariantsBatch(slice);

        List<String> aiOnly = slice.stream().filter(p -> rank.get(p.getId()) == 2).map(Product::getId).toList();
        Pageable pageable = PageRequest.of(page - 1, limit, sortObj);
        return new Result(new PageImpl<>(slice, pageable, ordered.size()), aiOnly, !scores.isEmpty());
    }

    /**
     * "Sản phẩm tương tự" cho trang chi tiết: giống nhất theo Vector DB (không gọi Gemini); cùng loại hàng và món còn hàng
     * được ưu tiên.
     * Vector DB không dùng được / chưa đủ kết quả → bù bằng sản phẩm cùng danh mục (cách cũ). Không bao giờ trả chính nó.
     */
    public List<Product> similar(Product product, int limit) {
        Map<String, Double> scores = new LinkedHashMap<>();
        KnowledgeBaseService kb = knowledge.getIfAvailable();
        if (kb != null && kb.isReady()) {
            try {
                kb.similarProducts(product.getId(), limit * 2).forEach(m -> scores.put(m.productId(), m.score()));
            } catch (Exception e) {
                log.warn("[similar] Vector DB lỗi, dùng sản phẩm cùng danh mục: {}", e.getMessage());
            }
        }

        List<Product> picked = new ArrayList<>();
        if (!scores.isEmpty()) {
            Map<String, Product> byId = new HashMap<>();
            products.findAllById(scores.keySet()).forEach(p -> byId.put(p.getId(), p));
            for (String id : scores.keySet()) {
                Product p = byId.get(id);
                if (p != null && p.isActive() && p.getDeletedAt() == null) picked.add(p);
            }
        }
        if (picked.size() < limit && product.getCategory() != null) {
            // Bù bằng cùng danh mục (theo vị trí trưng bày) cho đủ số lượng
            products.findProductsWithFilters(null, List.of(product.getCategory()), null, null, null, null, null, null,
                            null, false, PageRequest.of(0, limit + 1, Sort.by("position")))
                    .getContent().stream()
                    .filter(p -> !p.getId().equals(product.getId()) && picked.stream().noneMatch(x -> x.getId().equals(p.getId())))
                    .limit(limit - picked.size())
                    .forEach(picked::add);
        }

        InventoryService inv = inventory.getIfAvailable();
        if (inv != null) inv.hydrateVariantsBatch(picked);
        // Như các web thời trang: cùng loại hàng lên trước, rồi món còn hàng; trong từng nhóm giữ thứ tự độ giống của AI
        List<Product> ordered = new ArrayList<>(picked);
        ordered.sort(Comparator.<Product>comparingInt(p -> Objects.equals(p.getCategory(), product.getCategory()) ? 0 : 1)
                .thenComparingInt(p -> inStock(p) ? 0 : 1));
        return ordered.subList(0, Math.min(limit, ordered.size()));
    }

    private static boolean inStock(Product p) {
        return p.getVariants() != null && p.getVariants().stream().anyMatch(v -> v.getStock() != null && v.getStock() > 0);
    }

    /** id sản phẩm → điểm giống (0..1), chỉ những sản phẩm đạt ngưỡng; rỗng nếu Vector DB không dùng được. */
    private Map<String, Double> semanticScores(String q) {
        KnowledgeBaseService kb = knowledge.getIfAvailable();
        if (kb == null || !kb.isReady() || q.length() < 2) return Map.of();
        try {
            List<KnowledgeBaseService.ProductMatch> matches = kb.searchProducts(q, CANDIDATES);
            Map<String, Double> out = pick(matches, minScore, window, maxAi);
            log.info("[smart-search] \"{}\": nhận {} / {} sản phẩm (tối thiểu {}, cách đỉnh ≤ {}; điểm cao nhất: {})", q, out.size(),
                    matches.size(), minScore, window, matches.stream().limit(5).map(m -> String.format(Locale.ROOT, "%.3f", m.score())).toList());
            return out;
        } catch (Exception e) {
            log.warn("[smart-search] Vector DB lỗi, dùng tìm thường: {}", e.getMessage());
            return Map.of();
        }
    }

    /** Lọc kết quả Vector DB (đã xếp điểm giảm dần): đạt điểm tối thiểu, gần điểm cao nhất, tối đa {@code max} sản phẩm. */
    static Map<String, Double> pick(List<KnowledgeBaseService.ProductMatch> matches, double min, double window, int max) {
        Map<String, Double> out = new LinkedHashMap<>();
        double top = matches.stream().mapToDouble(KnowledgeBaseService.ProductMatch::score).max().orElse(0);
        double cutoff = Math.max(min, top - window);
        matches.stream().filter(m -> m.score() >= cutoff)
                .sorted(Comparator.comparingDouble(KnowledgeBaseService.ProductMatch::score).reversed())
                .limit(max).forEach(m -> out.put(m.productId(), m.score()));
        return out;
    }

    /** 0 = tên chứa từ khóa, 1 = mô tả / tags chứa, 2 = chỉ khớp ý nghĩa (AI). */
    static int textRank(Product p, String needle) {
        if (contains(p.getName(), needle)) return 0;
        if (contains(p.getDescription(), needle)) return 1;
        if (p.getTags() != null && p.getTags().stream().anyMatch(t -> contains(t, needle))) return 1;
        return 2;
    }

    /** Không phân biệt dấu / hoa thường — khớp cùng cách với truy vấn MongoDB (VietnameseText). */
    private static boolean contains(String s, String needle) {
        return com.mamais01.backend.common.text.VietnameseText.containsFolded(s, needle);
    }

    /** Mọi biến thể đều hết (theo bản sao tồn kho trong MongoDB, cùng nguồn với bộ lọc "còn hàng"). */
    static boolean soldOut(Product p) {
        return p.getVariants() == null || p.getVariants().stream().noneMatch(v -> v.getStock() != null && v.getStock() > 0);
    }
}
