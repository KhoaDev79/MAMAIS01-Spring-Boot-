package com.mamais01.backend.promotion.service;

import com.mamais01.backend.promotion.entity.PromotionEntity;
import com.mamais01.backend.promotion.entity.PromotionItem;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Map;

/**
 * Quy tắc tính giá khuyến mãi — hàm thuần (không đọc CSDL), dùng chung cho: hiển thị cửa hàng, chatbot, đồng bộ giỏ hàng,
 * xem trước của admin và ĐẶT HÀNG. Một bộ quy tắc duy nhất → giá khách thấy luôn khớp giá server xác nhận.
 *
 * <ul>
 *   <li><b>Giá niêm yết</b> = max(giá gốc {@code originalPrice}, giá đang bán {@code price}). Mức giảm % / số tiền tính
 *       trên giá niêm yết; sản phẩm đã giảm thủ công thì lấy giá THẤP HƠN, không giảm chồng 2 lần.</li>
 *   <li>Giá khuyến mãi % làm tròn tới 1.000đ; giá đặt riêng (custom) giữ nguyên số admin nhập.</li>
 *   <li>Chỉ áp khi giá khuyến mãi THẤP HƠN giá đang bán — khuyến mãi không bao giờ làm giá tăng.</li>
 *   <li>Sản phẩm thuộc nhiều chương trình đang chạy → chỉ áp 1: giá thấp nhất; bằng nhau → ưu tiên (priority) cao hơn →
 *       bắt đầu sớm hơn → id nhỏ hơn. Không bao giờ cộng dồn giữa các chương trình.</li>
 * </ul>
 */
public final class PriceRules {

    /** Giá thấp nhất cho phép sau giảm (tránh 0đ do cấu hình sai). */
    public static final BigDecimal MIN_PRICE = BigDecimal.valueOf(1000);
    private static final BigDecimal THOUSAND = BigDecimal.valueOf(1000);
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private PriceRules() {
    }

    /** Ảnh chụp bất biến của 1 chương trình (đủ để tính giá, không giữ entity JPA). */
    public record Rule(long id, String slug, String name, String type, String state, String discountType,
                       BigDecimal discountValue, int priority, Instant startsAt, Instant endsAt,
                       String headline, String description, String marqueeText, String bannerUrl,
                       Map<String, BigDecimal> items) {

        /** productId → giá đặt riêng (null = dùng mức giảm chung). Có khóa = sản phẩm thuộc chương trình. */
        public boolean contains(String productId) {
            return items.containsKey(productId);
        }

        public PromotionStatus status(Instant now) {
            return PromotionStatus.of(state, startsAt, endsAt, now);
        }

        public static Rule of(PromotionEntity p) {
            Map<String, BigDecimal> items = new HashMap<>();
            for (PromotionItem i : p.getItems()) items.put(i.getProductId(), i.getCustomPrice());
            return new Rule(p.getId(), p.getSlug(), p.getName(), p.getType(), p.getState(), p.getDiscountType(),
                    p.getDiscountValue(), p.getPriority(), p.getStartsAt(), p.getEndsAt(), p.getHeadline(),
                    p.getDescription(), p.getMarqueeText(), p.getBannerUrl(), Collections.unmodifiableMap(items));
        }
    }

    /** Kết quả cho 1 sản phẩm: giá áp dụng, giá niêm yết, chương trình được áp (null = giá thường). */
    public record Quote(BigDecimal price, BigDecimal listPrice, Rule promotion) {
        public boolean onPromotion() {
            return promotion != null;
        }
    }

    public static BigDecimal listPrice(BigDecimal price, BigDecimal originalPrice) {
        return originalPrice != null && originalPrice.compareTo(price) > 0 ? originalPrice : price;
    }

    /** Giá khuyến mãi của chương trình cho 1 sản phẩm (chưa so với giá đang bán); null = không tính được. */
    public static BigDecimal promoPrice(Rule r, String productId, BigDecimal listPrice) {
        BigDecimal custom = r.items().get(productId);
        BigDecimal v;
        if (custom != null) {
            v = custom;
        } else if (PromotionEntity.DISCOUNT_PERCENT.equals(r.discountType())) {
            v = listPrice.multiply(HUNDRED.subtract(r.discountValue())).divide(HUNDRED, 2, RoundingMode.HALF_UP);
            v = v.divide(THOUSAND, 0, RoundingMode.HALF_UP).multiply(THOUSAND);
        } else if (PromotionEntity.DISCOUNT_FIXED.equals(r.discountType())) {
            v = listPrice.subtract(r.discountValue());
        } else {
            return null; // CUSTOM nhưng sản phẩm chưa có giá riêng
        }
        return v.compareTo(MIN_PRICE) < 0 ? null : v.setScale(2, RoundingMode.HALF_UP);
    }

    /**
     * Giá áp dụng cho sản phẩm tại thời điểm {@code now} trong số {@code rules} (chỉ xét chương trình đang ACTIVE).
     * @param price         giá đang bán (MongoDB)
     * @param originalPrice giá gốc (có thể null)
     */
    public static Quote quote(String productId, BigDecimal price, BigDecimal originalPrice, Instant now,
                              Collection<Rule> rules) {
        BigDecimal current = price.setScale(2, RoundingMode.HALF_UP);
        BigDecimal list = listPrice(current, originalPrice == null ? null : originalPrice.setScale(2, RoundingMode.HALF_UP));
        Rule best = null;
        BigDecimal bestPrice = null;
        Comparator<Rule> tieBreak = Comparator.comparingInt(Rule::priority).reversed()
                .thenComparing(Rule::startsAt).thenComparingLong(Rule::id);
        for (Rule r : rules) {
            if (!r.contains(productId) || r.status(now) != PromotionStatus.ACTIVE) continue;
            BigDecimal p = promoPrice(r, productId, list);
            if (p == null || p.compareTo(current) >= 0) continue;
            int cmp = bestPrice == null ? -1 : p.compareTo(bestPrice);
            if (cmp < 0 || (cmp == 0 && tieBreak.compare(r, best) < 0)) {
                best = r;
                bestPrice = p;
            }
        }
        return best == null ? new Quote(current, list, null) : new Quote(bestPrice, list, best);
    }
}
