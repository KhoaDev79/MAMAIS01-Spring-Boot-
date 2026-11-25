package com.mamais01.backend.promotion.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.promotion.dto.PromotionRequest;
import com.mamais01.backend.promotion.entity.PromotionEntity;
import com.mamais01.backend.promotion.entity.PromotionItem;
import com.mamais01.backend.promotion.repository.PromotionRepository;
import com.mamais01.backend.promotion.service.PriceRules.Quote;
import com.mamais01.backend.promotion.service.PriceRules.Rule;
import com.mamais01.backend.service.ProductService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Nghiệp vụ chương trình khuyến mãi: admin tạo / sửa / công khai / tạm dừng / kết thúc / xóa; dò trùng thời gian; xem
 * trước; trang chương trình công khai; đồng bộ giá giỏ hàng.
 *
 * <p>Vòng đời (state do admin đặt → trạng thái hiển thị tính theo đồng hồ, xem {@link PromotionStatus}):
 * <pre>
 *   DRAFT ──công khai──▶ PUBLISHED (Scheduled → Active → Ended theo giờ)
 *                          │  ▲
 *                 tạm dừng ▼  │ chạy lại
 *                        PAUSED
 *   PUBLISHED / PAUSED ──kết thúc──▶ ENDED (chỉ xem, giữ lịch sử)
 * </pre>
 * Chỉ xóa được chương trình CHƯA TỪNG CHẠY và chưa có đơn; chương trình đã chạy chỉ kết thúc để giữ lịch sử.
 */
@Service
public class PromotionService {

    public static final Set<String> TYPES = Set.of("OUTLET", "BLACK_FRIDAY", "SEASONAL", "FLASH", "HOLIDAY", "CUSTOM");
    private static final Set<String> DISCOUNT_TYPES = Set.of(
            PromotionEntity.DISCOUNT_PERCENT, PromotionEntity.DISCOUNT_FIXED, PromotionEntity.DISCOUNT_CUSTOM);
    static final int MAX_ITEMS = 500;
    static final int MAX_PRICE_LOOKUP = 100;
    private static final Pattern SLUG = Pattern.compile("^[a-z0-9]+(?:-[a-z0-9]+)*$");
    private static final Pattern OBJECT_ID = Pattern.compile("^[a-f0-9]{24}$");

    private final PromotionRepository repo;
    private final PromotionPricing pricing;
    private final ProductService products;
    private final ObjectMapper json;

    public PromotionService(PromotionRepository repo, PromotionPricing pricing, ProductService products, ObjectMapper json) {
        this.repo = repo;
        this.pricing = pricing;
        this.products = products;
        this.json = json;
    }

    // ===================================================================== Admin: đọc

    /** Danh sách cho trang quản trị, lọc theo trạng thái hiển thị / loại / khoảng thời gian (giao nhau với [from, to]). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> list(String status, String type, Instant from, Instant to) {
        Instant now = Instant.now();
        return repo.findAllByOrderByStartsAtDescIdDesc().stream()
                .filter(p -> status == null || status.isBlank() || PromotionStatus.of(p, now).name().equalsIgnoreCase(status))
                .filter(p -> type == null || type.isBlank() || p.getType().equalsIgnoreCase(type))
                .filter(p -> from == null || p.getEndsAt().isAfter(from))
                .filter(p -> to == null || p.getStartsAt().isBefore(to))
                .map(p -> summary(p, now))
                .toList();
    }

    /** Chi tiết + từng sản phẩm: giá gốc, mức giảm, giá sau giảm dự kiến (chỉ tính chương trình này). */
    @Transactional(readOnly = true)
    public Map<String, Object> detail(long id) {
        return detailOf(find(id));
    }

    private Map<String, Object> detailOf(PromotionEntity p) {
        Instant now = Instant.now();
        Map<String, Object> out = summary(p, now);
        out.put("description", p.getDescription());
        out.put("marqueeText", p.getMarqueeText());
        out.put("bannerUrl", p.getBannerUrl());
        Rule rule = Rule.of(p);
        Map<String, Product> byId = products.findLiveByIds(p.getItems().stream().map(PromotionItem::getProductId).toList())
                .stream().collect(Collectors.toMap(Product::getId, Function.identity()));
        List<Map<String, Object>> items = new ArrayList<>();
        for (PromotionItem i : p.getItems()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("productId", i.getProductId());
            m.put("customPrice", i.getCustomPrice() == null ? null : i.getCustomPrice().doubleValue());
            Product pr = byId.get(i.getProductId());
            m.put("missing", pr == null);
            if (pr != null) {
                BigDecimal current = PromotionPricing.money(pr.getPrice());
                BigDecimal list = PriceRules.listPrice(current, pr.getOriginalPrice() == null ? null : PromotionPricing.money(pr.getOriginalPrice()));
                BigDecimal promo = PriceRules.promoPrice(rule, pr.getId(), list);
                boolean applies = promo != null && promo.compareTo(current) < 0;
                BigDecimal finalPrice = applies ? promo : current;
                m.put("name", pr.getName());
                m.put("slug", pr.getSlug());
                m.put("image", pr.getImages() == null || pr.getImages().isEmpty() ? null : pr.getImages().get(0));
                m.put("category", pr.getCategory());
                m.put("isActive", pr.isActive());
                m.put("price", current.doubleValue());
                m.put("listPrice", list.doubleValue());
                m.put("promoPrice", finalPrice.doubleValue());
                m.put("applies", applies);
                m.put("discountPercent", percentOff(list, finalPrice));
            }
            items.add(m);
        }
        out.put("items", items);
        return out;
    }

    private Map<String, Object> summary(PromotionEntity p, Instant now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("slug", p.getSlug());
        m.put("name", p.getName());
        m.put("type", p.getType());
        m.put("headline", p.getHeadline());
        m.put("discountType", p.getDiscountType());
        m.put("discountValue", p.getDiscountValue().stripTrailingZeros().doubleValue());
        m.put("priority", p.getPriority());
        m.put("startsAt", p.getStartsAt().toString());
        m.put("endsAt", p.getEndsAt().toString());
        m.put("state", p.getState());
        m.put("status", PromotionStatus.of(p, now).name());
        m.put("productCount", p.getItems().size());
        m.put("endedAt", p.getEndedAt() == null ? null : p.getEndedAt().toString());
        m.put("createdAt", p.getCreatedAt() == null ? null : p.getCreatedAt().toString());
        m.put("updatedAt", p.getUpdatedAt() == null ? null : p.getUpdatedAt().toString());
        m.put("version", p.getVersion());
        return m;
    }

    // ===================================================================== Admin: ghi

    @Transactional
    public Map<String, Object> create(PromotionRequest req, String actor) {
        PromotionEntity e = new PromotionEntity();
        e.setState(PromotionEntity.STATE_DRAFT);
        e.setCreatedBy(actor);
        apply(req, e);
        PromotionEntity saved = repo.saveAndFlush(e);
        takeOver(req, saved);
        pricing.reloadAfterCommit();
        return detailOf(saved);
    }

    @Transactional
    public Map<String, Object> update(long id, PromotionRequest req) {
        PromotionEntity e = find(id);
        checkVersion(e, req.version());
        Instant now = Instant.now();
        if (PromotionStatus.of(e, now) == PromotionStatus.ENDED) {
            throw ApiException.badRequest("Chương trình đã kết thúc nên không sửa được. Hãy nhân bản để tạo chương trình mới");
        }
        apply(req, e);
        if (!PromotionEntity.STATE_DRAFT.equals(e.getState())) {
            requirePublishable(e, now);
        }
        PromotionEntity saved = repo.saveAndFlush(e);
        takeOver(req, saved);
        pricing.reloadAfterCommit();
        return detailOf(saved);
    }

    @Transactional
    public Map<String, Object> publish(long id, Long version) {
        PromotionEntity e = find(id);
        checkVersion(e, version);
        if (!PromotionEntity.STATE_DRAFT.equals(e.getState())) {
            throw ApiException.badRequest("Chỉ công khai được chương trình đang là bản nháp");
        }
        requirePublishable(e, Instant.now());
        e.setState(PromotionEntity.STATE_PUBLISHED);
        return saveState(e);
    }

    @Transactional
    public Map<String, Object> pause(long id, Long version) {
        PromotionEntity e = find(id);
        checkVersion(e, version);
        PromotionStatus s = PromotionStatus.of(e, Instant.now());
        if (s != PromotionStatus.ACTIVE && s != PromotionStatus.SCHEDULED) {
            throw ApiException.badRequest("Chỉ tạm dừng được chương trình đang chạy hoặc đã lên lịch");
        }
        e.setState(PromotionEntity.STATE_PAUSED);
        return saveState(e);
    }

    @Transactional
    public Map<String, Object> resume(long id, Long version) {
        PromotionEntity e = find(id);
        checkVersion(e, version);
        if (PromotionStatus.of(e, Instant.now()) != PromotionStatus.PAUSED) {
            throw ApiException.badRequest("Chỉ chạy lại được chương trình đang tạm dừng (và chưa hết giờ)");
        }
        e.setState(PromotionEntity.STATE_PUBLISHED);
        return saveState(e);
    }

    @Transactional
    public Map<String, Object> end(long id, Long version) {
        PromotionEntity e = find(id);
        checkVersion(e, version);
        PromotionStatus s = PromotionStatus.of(e, Instant.now());
        if (s == PromotionStatus.DRAFT) throw ApiException.badRequest("Bản nháp chưa chạy: hãy xóa thay vì kết thúc");
        if (s == PromotionStatus.ENDED && PromotionEntity.STATE_ENDED.equals(e.getState())) {
            throw ApiException.badRequest("Chương trình đã kết thúc");
        }
        e.setState(PromotionEntity.STATE_ENDED);
        e.setEndedAt(Instant.now().truncatedTo(ChronoUnit.MILLIS));
        return saveState(e);
    }

    /** Xóa hẳn — chỉ chương trình CHƯA TỪNG CHẠY và chưa có đơn; đã chạy → 409, hãy kết thúc để giữ lịch sử. */
    @Transactional
    public void delete(long id) {
        PromotionEntity e = find(id);
        Instant now = Instant.now();
        Instant liveUntil = PromotionEntity.STATE_ENDED.equals(e.getState()) && e.getEndedAt() != null
                ? min(e.getEndedAt(), e.getEndsAt()) : min(now, e.getEndsAt());
        boolean neverRan = PromotionEntity.STATE_DRAFT.equals(e.getState()) || e.getStartsAt().isAfter(liveUntil);
        if (!neverRan || repo.countOrderItems(e.getId()) > 0) {
            throw new ApiException("Chương trình đã chạy hoặc đã có đơn hàng nên không xóa được (cần giữ lịch sử). "
                    + "Hãy dùng Kết thúc", HttpStatus.CONFLICT);
        }
        repo.delete(e);
        pricing.reloadAfterCommit();
    }

    /** Nhân bản thành bản nháp mới (vd chạy lại Black Friday năm sau). */
    @Transactional
    public Map<String, Object> duplicate(long id, String actor) {
        PromotionEntity src = find(id);
        PromotionEntity e = new PromotionEntity();
        String name = (src.getName() + " (bản sao)");
        e.setName(name.length() > 80 ? name.substring(0, 80) : name);
        e.setSlug(uniqueSlug(src.getSlug() + "-copy", -1));
        e.setType(src.getType());
        e.setHeadline(src.getHeadline());
        e.setDescription(src.getDescription());
        e.setMarqueeText(src.getMarqueeText());
        e.setBannerUrl(src.getBannerUrl());
        e.setDiscountType(src.getDiscountType());
        e.setDiscountValue(src.getDiscountValue());
        e.setPriority(src.getPriority());
        e.setStartsAt(src.getStartsAt());
        e.setEndsAt(src.getEndsAt());
        e.setState(PromotionEntity.STATE_DRAFT);
        e.setCreatedBy(actor);
        e.setItems(src.getItems().stream().map(i -> new PromotionItem(i.getProductId(), i.getCustomPrice()))
                .collect(Collectors.toCollection(ArrayList::new)));
        return detailOf(repo.saveAndFlush(e));
    }

    /**
     * Sản phẩm đang thuộc chương trình KHÁC (đã công khai / tạm dừng, chưa kết thúc) có thời gian giao với [startsAt, endsAt).
     * Chỉ cảnh báo: được phép trùng (hệ thống áp giá thấp nhất, không cộng dồn) hoặc admin chọn gỡ khỏi chương trình cũ.
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> conflicts(Collection<String> productIds, Instant startsAt, Instant endsAt, Long excludeId) {
        if (productIds == null || productIds.isEmpty() || startsAt == null || endsAt == null) return List.of();
        Instant now = Instant.now();
        Set<String> wanted = new HashSet<>(productIds);
        Map<String, List<Map<String, Object>>> byProduct = new LinkedHashMap<>();
        for (PromotionEntity other : overlapping(wanted, startsAt, endsAt, excludeId == null ? -1 : excludeId, now)) {
            Map<String, Object> ref = new LinkedHashMap<>();
            ref.put("id", other.getId());
            ref.put("name", other.getName());
            ref.put("status", PromotionStatus.of(other, now).name());
            ref.put("startsAt", other.getStartsAt().toString());
            ref.put("endsAt", other.getEndsAt().toString());
            for (PromotionItem i : other.getItems()) {
                if (wanted.contains(i.getProductId())) byProduct.computeIfAbsent(i.getProductId(), k -> new ArrayList<>()).add(ref);
            }
        }
        List<Map<String, Object>> out = new ArrayList<>();
        byProduct.forEach((pid, promos) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("productId", pid);
            m.put("promotions", promos);
            out.add(m);
        });
        return out;
    }

    // ===================================================================== Công khai

    /** Trang chương trình: chỉ khi đang ACTIVE; sản phẩm đang bán, giá áp theo đúng quy tắc của cửa hàng. */
    @Transactional(readOnly = true)
    public Map<String, Object> publicDetail(String slug) {
        Instant now = Instant.now();
        PromotionEntity p = repo.findBySlug(slug == null ? "" : slug.trim())
                .filter(x -> PromotionStatus.of(x, now) == PromotionStatus.ACTIVE)
                .orElseThrow(() -> ApiException.notFound("Chương trình không tồn tại hoặc đã kết thúc"));
        List<Rule> rules = repo.findLive(now).stream().map(Rule::of).toList();
        return pageBody(p, rules, now);
    }

    /** Admin xem trước trang chương trình ở mọi trạng thái, giá tính như thể chương trình đang chạy. */
    @Transactional(readOnly = true)
    public Map<String, Object> preview(long id) {
        PromotionEntity p = find(id);
        Instant now = Instant.now();
        Instant at = p.getStartsAt().isAfter(now) ? p.getStartsAt() : now;
        if (!at.isBefore(p.getEndsAt())) at = p.getEndsAt().minusMillis(1);
        Rule r = Rule.of(p);
        Rule asLive = new Rule(r.id(), r.slug(), r.name(), r.type(), PromotionEntity.STATE_PUBLISHED, r.discountType(),
                r.discountValue(), r.priority(), r.startsAt(), r.endsAt(), r.headline(), r.description(),
                r.marqueeText(), r.bannerUrl(), r.items());
        Map<String, Object> body = pageBody(p, List.of(asLive), at);
        body.put("status", PromotionStatus.of(p, now).name());
        body.put("preview", true);
        return body;
    }

    private Map<String, Object> pageBody(PromotionEntity p, List<Rule> rules, Instant at) {
        List<Product> list = products.findLiveByIds(p.getItems().stream().map(PromotionItem::getProductId).toList())
                .stream().filter(Product::isActive).toList();
        ArrayNode arr = json.valueToTree(list);
        pricing.applyAll(arr, rules, at);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("promotion", PromotionPricing.publicView(Rule.of(p)));
        out.put("products", arr);
        return out;
    }

    /**
     * Giá hiện tại của các sản phẩm trong giỏ (đồng bộ giỏ khi chương trình bắt đầu / kết thúc). Sản phẩm đã xóa không có
     * trong kết quả. Chỉ để hiển thị — đặt hàng vẫn tính lại ở server.
     */
    public Map<String, Object> currentPrices(Collection<String> ids) {
        List<String> clean = ids == null ? List.of() : ids.stream()
                .filter(s -> s != null && OBJECT_ID.matcher(s).matches()).distinct().limit(MAX_PRICE_LOOKUP).toList();
        Map<String, Object> prices = new LinkedHashMap<>();
        for (Product p : products.findLiveByIds(clean)) {
            Quote q = pricing.quote(p.getId(), p.getPrice(), p.getOriginalPrice());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("price", q.price().doubleValue());
            Double original = q.onPromotion() ? Double.valueOf(q.listPrice().doubleValue()) : p.getOriginalPrice();
            m.put("originalPrice", original);
            m.put("promotion", q.onPromotion() ? pricing.promotionRef(q.promotion()) : null);
            m.put("isActive", p.isActive());
            prices.put(p.getId(), m);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("prices", prices);
        return out;
    }

    // ===================================================================== kiểm tra dữ liệu

    private void apply(PromotionRequest req, PromotionEntity e) {
        if (req == null) throw ApiException.badRequest("Thiếu dữ liệu chương trình");
        String name = trim(req.name());
        if (name == null || name.length() < 2 || name.length() > 80) throw ApiException.badRequest("Tên chương trình 2–80 ký tự");
        String type = upper(req.type());
        if (type == null || !TYPES.contains(type)) throw ApiException.badRequest("Loại chương trình không hợp lệ");
        String headline = limit(req.headline(), 120, "Tiêu đề hiển thị");
        String description = limit(req.description(), 500, "Mô tả");
        String marquee = limit(req.marqueeText(), 160, "Nội dung thanh thông báo");
        String banner = trim(req.bannerUrl());
        if (banner != null && (banner.length() > 500 || !banner.startsWith("https://"))) {
            throw ApiException.badRequest("Ảnh banner phải là đường dẫn https (tối đa 500 ký tự)");
        }

        String slug = trim(req.slug());
        long selfId = e.getId() == null ? -1 : e.getId();
        if (slug == null) {
            slug = uniqueSlug(slugify(name), selfId);
        } else {
            slug = slug.toLowerCase(Locale.ROOT);
            if (slug.length() < 2 || slug.length() > 80 || !SLUG.matcher(slug).matches()) {
                throw ApiException.badRequest("Đường dẫn (slug) chỉ gồm chữ thường không dấu, số và dấu gạch ngang, 2–80 ký tự");
            }
            if (repo.existsBySlugExcept(slug, selfId)) throw ApiException.badRequest("Đường dẫn (slug) đã được dùng cho chương trình khác");
        }

        String discountType = upper(req.discountType());
        if (discountType == null || !DISCOUNT_TYPES.contains(discountType)) throw ApiException.badRequest("Kiểu giảm giá không hợp lệ");
        BigDecimal value = req.discountValue() == null ? BigDecimal.ZERO : req.discountValue();
        switch (discountType) {
            case PromotionEntity.DISCOUNT_PERCENT -> {
                if (value.compareTo(BigDecimal.ONE) < 0 || value.compareTo(BigDecimal.valueOf(90)) > 0) {
                    throw ApiException.badRequest("Mức giảm phần trăm phải từ 1% đến 90%");
                }
                if (value.stripTrailingZeros().scale() > 2) throw ApiException.badRequest("Phần trăm tối đa 2 chữ số thập phân");
            }
            case PromotionEntity.DISCOUNT_FIXED -> {
                if (value.compareTo(PriceRules.MIN_PRICE) < 0 || value.stripTrailingZeros().scale() > 0) {
                    throw ApiException.badRequest("Số tiền giảm phải là số nguyên từ 1.000đ");
                }
            }
            default -> value = BigDecimal.ZERO;
        }
        int priority = req.priority() == null ? 0 : req.priority();
        if (priority < 0 || priority > 100) throw ApiException.badRequest("Độ ưu tiên từ 0 đến 100");

        if (req.startsAt() == null || req.endsAt() == null) throw ApiException.badRequest("Vui lòng chọn thời gian bắt đầu và kết thúc");
        Instant startsAt = req.startsAt().truncatedTo(ChronoUnit.SECONDS);
        Instant endsAt = req.endsAt().truncatedTo(ChronoUnit.SECONDS);
        if (!endsAt.isAfter(startsAt)) throw ApiException.badRequest("Thời gian kết thúc phải sau thời gian bắt đầu");

        List<PromotionItem> items = items(req.items(), discountType, value);

        e.setName(name);
        e.setSlug(slug);
        e.setType(type);
        e.setHeadline(headline);
        e.setDescription(description);
        e.setMarqueeText(marquee);
        e.setBannerUrl(banner);
        e.setDiscountType(discountType);
        e.setDiscountValue(value.setScale(2, RoundingMode.HALF_UP));
        e.setPriority(priority);
        e.setStartsAt(startsAt);
        e.setEndsAt(endsAt);
        e.getItems().clear();
        e.getItems().addAll(items);
    }

    /** Danh sách sản phẩm: tồn tại, không trùng, giá đặt riêng hợp lệ, giá sau giảm ≥ 1.000đ và thấp hơn giá niêm yết. */
    private List<PromotionItem> items(List<PromotionRequest.Item> raw, String discountType, BigDecimal value) {
        if (raw == null) return List.of();
        if (raw.size() > MAX_ITEMS) throw ApiException.badRequest("Tối đa " + MAX_ITEMS + " sản phẩm mỗi chương trình");
        Map<String, BigDecimal> wanted = new LinkedHashMap<>();
        for (PromotionRequest.Item i : raw) {
            String pid = i == null ? null : trim(i.productId());
            if (pid == null || !OBJECT_ID.matcher(pid).matches()) throw ApiException.badRequest("Mã sản phẩm không hợp lệ");
            BigDecimal custom = i.customPrice();
            if (custom != null && (custom.compareTo(PriceRules.MIN_PRICE) < 0 || custom.stripTrailingZeros().scale() > 0)) {
                throw ApiException.badRequest("Giá khuyến mãi riêng phải là số nguyên từ 1.000đ");
            }
            if (custom == null && PromotionEntity.DISCOUNT_CUSTOM.equals(discountType)) {
                throw ApiException.badRequest("Kiểu \"giá riêng\": mỗi sản phẩm cần có giá khuyến mãi");
            }
            wanted.put(pid, custom == null ? null : custom.setScale(2, RoundingMode.HALF_UP));
        }
        Map<String, Product> found = products.findLiveByIds(wanted.keySet()).stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));
        List<String> missing = wanted.keySet().stream().filter(id -> !found.containsKey(id)).toList();
        if (!missing.isEmpty()) throw ApiException.badRequest("Có " + missing.size() + " sản phẩm không tồn tại hoặc đã bị xóa");

        List<String> invalid = new ArrayList<>();
        List<PromotionItem> out = new ArrayList<>();
        wanted.forEach((pid, custom) -> {
            Product p = found.get(pid);
            BigDecimal list = PriceRules.listPrice(PromotionPricing.money(p.getPrice()),
                    p.getOriginalPrice() == null ? null : PromotionPricing.money(p.getOriginalPrice()));
            BigDecimal promo = custom != null ? custom
                    : PromotionEntity.DISCOUNT_FIXED.equals(discountType) ? list.subtract(value) : null;
            if (promo != null && (promo.compareTo(PriceRules.MIN_PRICE) < 0 || promo.compareTo(list) >= 0)) invalid.add(p.getName());
            out.add(new PromotionItem(pid, custom));
        });
        if (!invalid.isEmpty()) {
            throw ApiException.badRequest("Giá sau giảm phải từ 1.000đ và thấp hơn giá gốc: " + String.join(", ", invalid.stream().limit(5).toList())
                    + (invalid.size() > 5 ? "… (+" + (invalid.size() - 5) + ")" : ""));
        }
        return out;
    }

    private static void requirePublishable(PromotionEntity e, Instant now) {
        if (e.getItems().isEmpty()) throw ApiException.badRequest("Chương trình cần ít nhất 1 sản phẩm");
        if (!e.getEndsAt().isAfter(now)) throw ApiException.badRequest("Thời gian kết thúc đã qua — hãy chọn thời gian kết thúc trong tương lai");
    }

    /** Admin xác nhận "gỡ khỏi chương trình cũ": bỏ các sản phẩm này khỏi chương trình khác đang trùng thời gian. */
    private void takeOver(PromotionRequest req, PromotionEntity saved) {
        if (!Boolean.TRUE.equals(req.takeOver()) || saved.getItems().isEmpty()) return;
        Set<String> mine = saved.getItems().stream().map(PromotionItem::getProductId).collect(Collectors.toSet());
        for (PromotionEntity other : overlapping(mine, saved.getStartsAt(), saved.getEndsAt(), saved.getId(), Instant.now())) {
            other.getItems().removeIf(i -> mine.contains(i.getProductId()));
            repo.save(other);
        }
        repo.flush();
    }

    private List<PromotionEntity> overlapping(Set<String> productIds, Instant startsAt, Instant endsAt, long excludeId, Instant now) {
        return repo.findOpenContaining(productIds, excludeId, now).stream()
                .filter(o -> PromotionEntity.STATE_PUBLISHED.equals(o.getState()) || PromotionEntity.STATE_PAUSED.equals(o.getState()))
                .filter(o -> o.getStartsAt().isBefore(endsAt) && o.getEndsAt().isAfter(startsAt))
                .toList();
    }

    private Map<String, Object> saveState(PromotionEntity e) {
        PromotionEntity saved = repo.saveAndFlush(e);
        pricing.reloadAfterCommit();
        return detailOf(saved);
    }

    private PromotionEntity find(long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("Không tìm thấy chương trình"));
    }

    private static void checkVersion(PromotionEntity e, Long version) {
        if (version != null && version != e.getVersion()) {
            throw new ApiException("Chương trình vừa được thay đổi ở nơi khác, vui lòng tải lại trang và thử lại", HttpStatus.CONFLICT);
        }
    }

    private String uniqueSlug(String base, long selfId) {
        String b = base.length() > 70 ? base.substring(0, 70).replaceAll("-+$", "") : base;
        if (b.length() < 2) b = "sale";
        String s = b;
        for (int n = 2; repo.existsBySlugExcept(s, selfId); n++) s = b + "-" + n;
        return s;
    }

    /** "Black Friday 2026 – Giảm đến 50%" → "black-friday-2026-giam-den-50". */
    static String slugify(String text) {
        String s = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        return s.isEmpty() ? "sale" : s;
    }

    static int percentOff(BigDecimal list, BigDecimal price) {
        if (list.signum() <= 0 || price.compareTo(list) >= 0) return 0;
        return list.subtract(price).multiply(BigDecimal.valueOf(100)).divide(list, 0, RoundingMode.HALF_UP).intValue();
    }

    private static Instant min(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }

    private static String trim(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    private static String upper(String s) {
        String t = trim(s);
        return t == null ? null : t.toUpperCase(Locale.ROOT);
    }

    private static String limit(String s, int max, String label) {
        String t = trim(s);
        if (t != null && t.length() > max) throw ApiException.badRequest(label + " tối đa " + max + " ký tự");
        return t;
    }
}
