package com.mamais01.backend.promotion.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.mamais01.backend.promotion.repository.PromotionRepository;
import com.mamais01.backend.promotion.service.PriceRules.Quote;
import com.mamais01.backend.promotion.service.PriceRules.Rule;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Giá khuyến mãi cho cửa hàng.
 *
 * <ul>
 *   <li><b>Bộ nhớ đệm trong RAM</b> các chương trình CÒN CÓ THỂ CHẠY (đã công khai / tạm dừng, chưa hết giờ). Trạng thái
 *       vẫn tính theo đồng hồ ở MỖI lần đọc → chương trình tự bắt đầu / kết thúc đúng giây mà không cần làm mới.
 *       Làm mới ngay sau khi admin lưu (sau commit) và mỗi 30 giây (phòng khi chạy nhiều máy chủ).</li>
 *   <li><b>Áp giá SAU cache Redis:</b> cache sản phẩm giữ giá gốc; giá khuyến mãi được áp vào JSON ở mỗi phản hồi →
 *       không bao giờ có giá khuyến mãi "cũ" nằm trong cache khi chương trình vừa kết thúc.</li>
 *   <li><b>Đặt hàng</b> đọc thẳng CSDL trong giao dịch ({@link #quotesForOrder}) — nguồn xác nhận cuối cùng.</li>
 * </ul>
 */
@Service
public class PromotionPricing {

    private static final Logger log = LoggerFactory.getLogger(PromotionPricing.class);

    private final PromotionRepository promotions;
    private final ObjectMapper json;
    private volatile List<Rule> live;
    /** Mức giảm % cao nhất thực có của từng chương trình (id → %), tính lại mỗi lần làm mới — thanh chữ chạy "UP TO X%". */
    private volatile Map<Long, Integer> maxPercent = Map.of();
    private com.mamais01.backend.service.ProductService products; // gắn qua setter (không có → không tính mức giảm cao nhất)

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setProducts(com.mamais01.backend.service.ProductService products) {
        this.products = products;
    }

    public PromotionPricing(PromotionRepository promotions, ObjectMapper json) {
        this.promotions = promotions;
        this.json = json;
    }

    // ===================================================================== bộ nhớ đệm

    /** Đọc lại danh sách chương trình còn có thể chạy. Lỗi CSDL → giữ bản cũ (website vẫn chạy, giá thường). */
    @Scheduled(fixedDelayString = "${promotion.refresh-ms:30000}", initialDelayString = "${promotion.refresh-ms:30000}")
    public void reload() {
        try {
            live = promotions.findLive(Instant.now()).stream().map(Rule::of).toList();
            maxPercent = computeMaxPercent(live);
        } catch (RuntimeException e) {
            log.warn("Không tải được chương trình khuyến mãi: {}", e.getMessage());
            if (live == null) live = List.of();
        }
    }

    /** Gọi sau khi admin đổi chương trình: làm mới ngay sau khi giao dịch commit (không đọc dữ liệu chưa commit). */
    public void reloadAfterCommit() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    reload();
                }
            });
        } else {
            reload();
        }
    }

    public List<Rule> liveRules() {
        List<Rule> l = live;
        if (l == null) {
            reload();
            l = live;
        }
        return l;
    }

    // ===================================================================== tính giá

    /** Giá áp dụng lúc này cho 1 sản phẩm (hiển thị, chatbot, đồng bộ giỏ). */
    public Quote quote(String productId, Double price, Double originalPrice) {
        return PriceRules.quote(productId, money(price), originalPrice == null ? null : money(originalPrice),
                Instant.now(), liveRules());
    }

    /**
     * Giá áp dụng cho các sản phẩm của 1 đơn hàng: đọc chương trình thẳng từ CSDL trong giao dịch đặt hàng (không dùng
     * bộ nhớ đệm) và tính theo đúng thời điểm {@code now}.
     */
    @Transactional(readOnly = true)
    public Map<String, Quote> quotesForOrder(Map<String, PriceInput> priceByProduct, Instant now) {
        List<Rule> rules = promotions.findLive(now).stream().map(Rule::of).toList();
        Map<String, Quote> out = new LinkedHashMap<>();
        priceByProduct.forEach((id, p) -> out.put(id, PriceRules.quote(id, money(p.price()),
                p.originalPrice() == null ? null : money(p.originalPrice()), now, rules)));
        return out;
    }

    /** Giá trong MongoDB của 1 sản phẩm: giá đang bán + giá gốc (có thể null). */
    public record PriceInput(Double price, Double originalPrice) {
    }

    // ===================================================================== áp giá vào JSON công khai

    /**
     * Áp giá khuyến mãi vào phản hồi API sản phẩm công khai: mọi đối tượng sản phẩm trong {@code product} /
     * {@code products}. Sản phẩm đang khuyến mãi: {@code price} = giá khuyến mãi, {@code originalPrice} = giá niêm yết,
     * thêm {@code promotion} = {id, slug, name, endsAt}. Không có chương trình nào chạy → trả nguyên phản hồi.
     */
    public Object overlay(Object body) {
        List<Rule> rules = liveRules();
        Instant now = Instant.now();
        if (body == null || rules.stream().noneMatch(r -> r.status(now) == PromotionStatus.ACTIVE)) return body;
        JsonNode root = body instanceof JsonNode n ? n : json.valueToTree(body);
        if (!(root instanceof ObjectNode obj)) return body;
        if (obj.get("product") instanceof ObjectNode p) apply(p, rules, now);
        if (obj.get("products") instanceof ArrayNode arr) {
            for (JsonNode n : arr) if (n instanceof ObjectNode p) apply(p, rules, now);
        }
        return obj;
    }

    /** Áp giá cho danh sách sản phẩm dạng JSON (trang chương trình, xem trước). */
    public void applyAll(ArrayNode products, List<Rule> rules, Instant now) {
        for (JsonNode n : products) if (n instanceof ObjectNode p) apply(p, rules, now);
    }

    private void apply(ObjectNode p, List<Rule> rules, Instant now) {
        JsonNode id = p.get("_id");
        JsonNode price = p.get("price");
        if (id == null || !id.isTextual() || price == null || !price.isNumber()) return;
        JsonNode orig = p.get("originalPrice");
        Quote q = PriceRules.quote(id.asText(), price.decimalValue(),
                orig != null && orig.isNumber() ? orig.decimalValue() : null, now, rules);
        if (!q.onPromotion()) return;
        p.put("price", q.price().doubleValue());
        p.put("originalPrice", q.listPrice().doubleValue());
        p.set("promotion", promotionRef(q.promotion()));
    }

    /** Thông tin chương trình gắn kèm sản phẩm đang khuyến mãi. */
    public ObjectNode promotionRef(Rule r) {
        ObjectNode ref = json.createObjectNode();
        ref.put("id", r.id());
        ref.put("slug", r.slug());
        ref.put("name", r.name());
        ref.put("endsAt", r.endsAt().toString());
        return ref;
    }

    // ===================================================================== chương trình đang chạy (Navbar / Marquee)

    /** Chương trình đang ACTIVE (có sản phẩm), ưu tiên cao trước; kèm thời điểm thay đổi kế tiếp để giao diện tự làm mới. */
    public Map<String, Object> activeView() {
        Instant now = Instant.now();
        List<Rule> rules = liveRules();
        List<Rule> active = new ArrayList<>(rules.stream()
                .filter(r -> r.status(now) == PromotionStatus.ACTIVE && !r.items().isEmpty()).toList());
        active.sort(Comparator.comparingInt(Rule::priority).reversed().thenComparing(Rule::startsAt).thenComparingLong(Rule::id));
        Instant next = null;
        for (Rule r : rules) {
            if (!com.mamais01.backend.promotion.entity.PromotionEntity.STATE_PUBLISHED.equals(r.state())) continue;
            for (Instant t : new Instant[]{r.startsAt(), r.endsAt()}) {
                if (t.isAfter(now) && (next == null || t.isBefore(next))) next = t;
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        Map<Long, Integer> max = maxPercent;
        out.put("promotions", active.stream().map(r -> {
            Map<String, Object> v = publicView(r);
            v.put("maxPercent", max.get(r.id()));
            return v;
        }).toList());
        out.put("nextChangeAt", next == null ? null : next.toString());
        out.put("serverTime", now.toString());
        return out;
    }

    /**
     * Id sản phẩm thuộc chương trình đang ACTIVE có slug này (bộ lọc "Chương trình" ở trang Shop), đã sắp xếp.
     * Chương trình không tồn tại / chưa bắt đầu / đã kết thúc → danh sách rỗng (lọc ra 0 sản phẩm).
     */
    public List<String> activeProductIds(String slug) {
        Instant now = Instant.now();
        return liveRules().stream()
                .filter(r -> r.slug() != null && r.slug().equals(slug) && r.status(now) == PromotionStatus.ACTIVE)
                .findFirst()
                .map(r -> r.items().keySet().stream().sorted().toList())
                .orElse(List.of());
    }

    public static Map<String, Object> publicView(Rule r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.id());
        m.put("slug", r.slug());
        m.put("name", r.name());
        m.put("type", r.type());
        m.put("headline", r.headline());
        m.put("description", r.description());
        m.put("marqueeText", r.marqueeText());
        m.put("bannerUrl", r.bannerUrl());
        m.put("discountType", r.discountType());
        m.put("discountValue", r.discountValue().stripTrailingZeros().doubleValue());
        m.put("priority", r.priority());
        m.put("startsAt", r.startsAt().toString());
        m.put("endsAt", r.endsAt().toString());
        return m;
    }

    /**
     * Mức giảm % cao nhất mà khách thực sự được hưởng trong từng chương trình: với mỗi sản phẩm đang bán, giá chương trình
     * (cùng quy tắc PriceRules, chỉ tính khi thấp hơn giá đang bán) so với giá niêm yết. Lỗi đọc sản phẩm → bỏ qua (không có số).
     */
    private Map<Long, Integer> computeMaxPercent(List<Rule> rules) {
        if (products == null || rules.isEmpty()) return Map.of();
        try {
            java.util.Set<String> ids = new java.util.HashSet<>();
            rules.forEach(r -> ids.addAll(r.items().keySet()));
            Map<String, com.mamais01.backend.model.Product> byId = new java.util.HashMap<>();
            products.findLiveByIds(ids).forEach(p -> byId.put(p.getId(), p));
            Map<Long, Integer> out = new java.util.HashMap<>();
            for (Rule r : rules) {
                int best = 0;
                for (String pid : r.items().keySet()) {
                    com.mamais01.backend.model.Product p = byId.get(pid);
                    if (p == null || !p.isActive() || p.getPrice() == null) continue;
                    BigDecimal current = money(p.getPrice());
                    BigDecimal list = PriceRules.listPrice(current, p.getOriginalPrice() == null ? null : money(p.getOriginalPrice()));
                    BigDecimal promo = PriceRules.promoPrice(r, pid, list);
                    if (promo != null && promo.compareTo(current) < 0) best = Math.max(best, PromotionService.percentOff(list, promo));
                }
                if (best > 0) out.put(r.id(), best);
            }
            return out;
        } catch (RuntimeException e) {
            log.warn("Không tính được mức giảm cao nhất của chương trình: {}", e.getMessage());
            return maxPercent;
        }
    }

    static BigDecimal money(Double v) {
        return BigDecimal.valueOf(v == null ? 0.0 : v);
    }
}
