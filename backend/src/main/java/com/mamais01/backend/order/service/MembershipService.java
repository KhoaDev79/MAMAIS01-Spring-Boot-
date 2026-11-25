package com.mamais01.backend.order.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.order.entity.MembershipTierEntity;
import com.mamais01.backend.order.repository.MembershipTierRepository;
import com.mamais01.backend.order.repository.OrderJpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Hạng thành viên theo tổng chi tiêu (task 9.2, chủ shop chốt 15/11).
 *
 * <ul>
 *   <li>Tổng chi tiêu = tiền hàng sau giảm giá (không tính ship) của đơn ĐÃ GIAO THÀNH CÔNG + ĐÃ THU TIỀN. Đơn hủy /
 *       hoàn tiền tự không tính (tính lại bằng SQL mỗi lần, không lưu số cộng dồn dễ lệch).</li>
 *   <li>Đạt mốc → giảm % trên tiền hàng cho MỌI đơn đặt sau đó.</li>
 *   <li>KHÔNG cộng dồn với mã giảm giá — quyết định ở {@code OrderService} (chỉ áp khoản giảm nhiều tiền hơn).</li>
 *   <li>Mốc và % lưu trong bảng {@code membership_tiers}, admin chỉnh được.</li>
 * </ul>
 */
@Service
public class MembershipService {

    /** Ưu đãi thành viên cho 1 đơn: hạng + số tiền giảm (đồng). {@code tier == null} → không có hạng. */
    public record Quote(Tier tier, BigDecimal amount) {
        public static final Quote NONE = new Quote(null, BigDecimal.ZERO);
    }

    public record Tier(String code, String name, BigDecimal minSpend, BigDecimal discountPercent) {
    }

    private final MembershipTierRepository tiers;
    private final OrderJpaRepository orders;

    public MembershipService(MembershipTierRepository tiers, OrderJpaRepository orders) {
        this.tiers = tiers;
        this.orders = orders;
    }

    @Transactional(readOnly = true)
    public List<Tier> tiers() {
        return tiers.findAllByOrderByMinSpendAsc().stream()
                .map(t -> new Tier(t.getCode(), t.getName(), t.getMinSpend(), t.getDiscountPercent())).toList();
    }

    @Transactional(readOnly = true)
    public BigDecimal spend(String userId) {
        BigDecimal v = orders.sumSpend(userId);
        return v == null ? BigDecimal.ZERO : v.setScale(2, RoundingMode.HALF_UP);
    }

    /** Hạng cao nhất mà tổng chi tiêu đã đạt. */
    static Optional<Tier> tierFor(BigDecimal spend, List<Tier> all) {
        Tier best = null;
        for (Tier t : all) if (spend.compareTo(t.minSpend()) >= 0) best = t;
        return Optional.ofNullable(best);
    }

    /** Ưu đãi thành viên cho tiền hàng {@code itemsPrice} của khách (đọc trong giao dịch đặt hàng). Khách vãng lai → NONE. */
    @Transactional(readOnly = true)
    public Quote quote(String userId, BigDecimal itemsPrice) {
        if (userId == null) return Quote.NONE;
        return tierFor(spend(userId), tiers())
                .map(t -> new Quote(t, itemsPrice.multiply(t.discountPercent())
                        .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP).min(itemsPrice).setScale(2)))
                .orElse(Quote.NONE);
    }

    /** 1 dòng hàng đang khuyến mãi: giá niêm yết, giá khuyến mãi khách trả, số lượng. */
    public record SaleLine(BigDecimal listPrice, BigDecimal salePrice, int qty) {
    }

    /**
     * Ưu đãi thành viên khi đơn có hàng khuyến mãi — KHÔNG cộng dồn, mỗi món chỉ hưởng mức giảm CAO NHẤT:
     * <ul>
     *   <li>Món giá thường ({@code regularItems}): giảm % hạng như trước.</li>
     *   <li>Món khuyến mãi: khách trả min(giá khuyến mãi, giá niêm yết × (1 − % hạng)). Phần giảm thành viên của món
     *       = max(0, giá khuyến mãi − giá niêm yết × (1 − % hạng)) — chỉ phần CHÊNH khi hạng có lợi hơn.</li>
     * </ul>
     * Không có món khuyến mãi → kết quả y hệt {@link #quote(String, BigDecimal)}.
     */
    @Transactional(readOnly = true)
    public Quote quote(String userId, BigDecimal regularItems, List<SaleLine> saleLines) {
        if (userId == null) return Quote.NONE;
        Optional<Tier> tier = tierFor(spend(userId), tiers());
        return tier.map(t -> new Quote(t, memberAmount(t.discountPercent(), regularItems, saleLines))).orElse(Quote.NONE);
    }

    /** Tiền giảm thành viên theo quy tắc ở {@link #quote(String, BigDecimal, List)} (đồng, làm tròn). */
    static BigDecimal memberAmount(BigDecimal percent, BigDecimal regularItems, List<SaleLine> saleLines) {
        BigDecimal hundred = BigDecimal.valueOf(100);
        BigDecimal regular = regularItems.multiply(percent).divide(hundred, 0, RoundingMode.HALF_UP).min(regularItems);
        BigDecimal extra = BigDecimal.ZERO;
        BigDecimal keep = hundred.subtract(percent);
        for (SaleLine l : saleLines) {
            BigDecimal memberPrice = l.listPrice().multiply(keep).divide(hundred, 4, RoundingMode.HALF_UP);
            BigDecimal gain = l.salePrice().subtract(memberPrice);
            if (gain.signum() > 0) extra = extra.add(gain.multiply(BigDecimal.valueOf(l.qty())));
        }
        return regular.add(extra.setScale(0, RoundingMode.HALF_UP)).setScale(2);
    }

    /** Thẻ thành viên: tổng chi tiêu, hạng hiện tại, hạng kế tiếp, số tiền còn thiếu, % tiến độ trong khoảng hạng. */
    @Transactional(readOnly = true)
    public Map<String, Object> summary(String userId) {
        List<Tier> all = tiers();
        BigDecimal spend = spend(userId);
        Tier current = tierFor(spend, all).orElse(null);
        Tier next = all.stream().filter(t -> spend.compareTo(t.minSpend()) < 0).findFirst().orElse(null);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("spend", spend.doubleValue());
        out.put("tier", current == null ? null : view(current));
        out.put("nextTier", next == null ? null : view(next));
        out.put("remaining", next == null ? 0.0 : next.minSpend().subtract(spend).doubleValue());
        out.put("progressPercent", progress(spend, current, next));
        out.put("tiers", all.stream().map(MembershipService::view).toList());
        return out;
    }

    /** % thanh tiến trình TRONG KHOẢNG hạng hiện tại → hạng kế (vd BẠC 10tr, VÀNG 20tr, chi 14tr → 40). Hạng cao nhất → 100. */
    static double progress(BigDecimal spend, Tier current, Tier next) {
        if (next == null) return 100.0;
        BigDecimal from = current == null ? BigDecimal.ZERO : current.minSpend();
        BigDecimal span = next.minSpend().subtract(from);
        return spend.subtract(from).multiply(BigDecimal.valueOf(100)).divide(span, 1, RoundingMode.DOWN).max(BigDecimal.ZERO).doubleValue();
    }

    /** Admin chỉnh mốc / % / tên. Mốc và % phải TĂNG DẦN theo hạng (hạng cao hơn luôn chi nhiều hơn và giảm nhiều hơn). */
    @Transactional
    public List<Tier> update(List<Tier> changes) {
        Map<String, MembershipTierEntity> byCode = new LinkedHashMap<>();
        tiers.findAll().forEach(t -> byCode.put(t.getCode(), t));
        for (Tier c : changes) {
            MembershipTierEntity e = byCode.get(c.code());
            if (e == null) throw ApiException.badRequest("Hạng không tồn tại: " + c.code());
            if (c.name() != null) {
                String n = c.name().trim();
                if (n.isEmpty() || n.length() > 50) throw ApiException.badRequest("Tên hạng 1–50 ký tự");
                e.setName(n);
            }
            if (c.minSpend() != null) {
                if (c.minSpend().signum() <= 0) throw ApiException.badRequest("Mốc chi tiêu phải lớn hơn 0");
                e.setMinSpend(c.minSpend().setScale(2, RoundingMode.HALF_UP));
            }
            if (c.discountPercent() != null) {
                if (c.discountPercent().signum() <= 0 || c.discountPercent().compareTo(BigDecimal.valueOf(50)) > 0) {
                    throw ApiException.badRequest("Mức giảm phải từ trên 0% đến 50%");
                }
                e.setDiscountPercent(c.discountPercent().setScale(2, RoundingMode.HALF_UP));
            }
        }
        List<MembershipTierEntity> sorted = new ArrayList<>(byCode.values());
        sorted.sort((a, b) -> a.getMinSpend().compareTo(b.getMinSpend()));
        for (int i = 1; i < sorted.size(); i++) {
            if (sorted.get(i).getMinSpend().compareTo(sorted.get(i - 1).getMinSpend()) == 0) {
                throw ApiException.badRequest("Hai hạng không được cùng mốc chi tiêu");
            }
            if (sorted.get(i).getDiscountPercent().compareTo(sorted.get(i - 1).getDiscountPercent()) <= 0) {
                throw ApiException.badRequest("Hạng cao hơn phải được giảm nhiều hơn hạng thấp hơn");
            }
        }
        tiers.saveAllAndFlush(byCode.values());
        return tiers();
    }

    private static Map<String, Object> view(Tier t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", t.code());
        m.put("name", t.name());
        m.put("minSpend", t.minSpend().doubleValue());
        m.put("discountPercent", t.discountPercent().stripTrailingZeros().doubleValue());
        return m;
    }
}
