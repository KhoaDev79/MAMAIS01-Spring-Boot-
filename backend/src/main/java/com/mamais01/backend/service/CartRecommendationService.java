package com.mamais01.backend.service;

import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.order.service.OrderStatsService;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.tracking.ShopperProfileService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Gợi ý "Hoàn thiện set đồ" ở giỏ hàng và trang thanh toán — kiểu các nhà mốt cao cấp: ít món (mặc định 4),
 * món PHỐI ĐƯỢC với đồ trong giỏ chứ không phải món na ná, không đẩy hàng giảm giá.
 *
 * <p>Điểm của mỗi ứng viên (cộng dồn):
 * <ol>
 *   <li><b>Hay mua cùng</b> (đơn thật, chưa hủy): tối đa +3 — tín hiệu mạnh nhất khi đã có dữ liệu.</li>
 *   <li><b>Phối được</b>: danh mục bổ trợ cho đồ trong giỏ (áo → quần / áo khoác / phụ kiện…) +2; phụ kiện thêm +0.5
 *       ("điểm nhấn" giá nhẹ). Cùng danh mục với món đã có trong giỏ −1 (tránh gợi ý thêm 1 cái áo y hệt).</li>
 *   <li><b>Đúng size khách mặc</b>: còn hàng ở size khách đang chọn trong giỏ +0.5.</li>
 *   <li>Độ phổ biến (đã bán) tối đa +0.5, sản phẩm nổi bật +0.3.</li>
 *   <li><b>Cá nhân hoá</b> (chỉ khi khách đồng ý cookie, xem {@link Shopper}): danh mục khách hay xem / thêm giỏ / mua
 *       tối đa +1.5; món khách đã xem kỹ mà chưa mua tối đa +1 (nhắc lại nhẹ); đúng tầm giá khách quen chọn +0.3.
 *       Món khách vừa mua trong 30 ngày thì không gợi ý lại.</li>
 * </ol>
 *
 * <p>Luôn loại: món đã trong giỏ, món ẩn / đã xóa, món hết sạch hàng, món khác giới (giỏ toàn đồ nam → không gợi ý đồ
 * nữ), món đắt hơn 1,5 lần món đắt nhất trong giỏ (gợi ý là "thêm vào", không phải đổi sang món khác).
 * Đa dạng: tối đa 2 món cùng danh mục.
 */
@Service
public class CartRecommendationService {

    private static final Logger log = LoggerFactory.getLogger(CartRecommendationService.class);

    static final int MAX_CART_IDS = 20;
    static final int MAX_LIMIT = 12;
    private static final int MAX_PER_CATEGORY = 2;
    /** Giỏ trống (gợi ý tới 3 dòng): nới để đủ món mà vẫn không 1 loại chiếm hết. */
    private static final int MAX_PER_CATEGORY_EMPTY_CART = 4;
    private static final double PRICE_CAP_RATIO = 1.5;
    private static final String ACCESSORIES = "ACCESSORIES";

    /** Danh mục phối được với từng danh mục (đồ trên ↔ đồ dưới, lớp ngoài, phụ kiện). */
    static final Map<String, Set<String>> COMPLEMENTS = Map.of(
            "TEES", Set.of("PANTS", "SHORTS", "OUTERWEAR", ACCESSORIES),
            "SHIRTS", Set.of("PANTS", "SHORTS", "OUTERWEAR", ACCESSORIES),
            "SHORTS", Set.of("TEES", "SHIRTS", ACCESSORIES),
            "PANTS", Set.of("TEES", "SHIRTS", "HOODIES", "SWEATERS", "OUTERWEAR", ACCESSORIES),
            "HOODIES", Set.of("PANTS", "SHORTS", ACCESSORIES),
            "SWEATERS", Set.of("PANTS", "SHIRTS", ACCESSORIES),
            "OUTERWEAR", Set.of("TEES", "SHIRTS", "HOODIES", "SWEATERS", "PANTS", ACCESSORIES),
            ACCESSORIES, Set.of("TEES", "SHIRTS", "HOODIES")
    );

    /**
     * Hành vi của khách đang xem: interest = id sản phẩm → điểm quan tâm (xem / thêm giỏ, nguội dần theo thời gian);
     * purchased = id sản phẩm đã mua gần đây → số lượng. Rỗng = khách mới / không đồng ý cookie → gợi ý chung.
     */
    public record Shopper(Map<String, Double> interest, Map<String, Long> purchased) {
        public static final Shopper NONE = new Shopper(Map.of(), Map.of());

        public boolean isEmpty() {
            return interest.isEmpty() && purchased.isEmpty();
        }
    }

    /** Kết quả: danh sách gợi ý + nguồn chính (để đo hiệu quả ở tracking). */
    public record Result(List<Product> products, String strategy) {}

    private final ProductRepository products;
    private final ObjectProvider<OrderStatsService> orders;
    private final ObjectProvider<InventoryService> inventory;
    private final ObjectProvider<ShopperProfileService> profiles;

    public CartRecommendationService(ProductRepository products,
                                     ObjectProvider<OrderStatsService> orders,
                                     ObjectProvider<InventoryService> inventory,
                                     ObjectProvider<ShopperProfileService> profiles) {
        this.products = products;
        this.orders = orders;
        this.inventory = inventory;
        this.profiles = profiles;
    }

    /** Số ngày "vừa mua": món mua trong khoảng này tính vào gu và không được gợi ý lại. */
    static final int RECENT_PURCHASE_DAYS = 30;

    /**
     * Hồ sơ hành vi của khách: userId (từ JWT) và / hoặc anonymousId của trình duyệt. Gọi CHỈ khi khách đã đồng ý cookie
     * (giao diện chỉ gửi anonymousId khi đồng ý). Lỗi Mongo / PostgreSQL → coi như khách mới.
     */
    public Shopper shopperFor(String userId, String anonymousId) {
        Map<String, Double> interest = Map.of();
        ShopperProfileService ps = profiles.getIfAvailable();
        if (ps != null) interest = ps.productInterest(userId, anonymousId);
        Map<String, Long> bought = Map.of();
        OrderStatsService stats = orders.getIfAvailable();
        if (stats != null && userId != null) {
            try {
                bought = stats.recentPurchases(userId, RECENT_PURCHASE_DAYS);
            } catch (Exception e) {
                log.warn("[cart-recs] Không đọc được đơn gần đây của khách: {}", e.getMessage());
            }
        }
        return new Shopper(interest, bought);
    }

    public Result forCart(Collection<String> cartIds, Collection<String> cartSizes, int limit) {
        return forCart(cartIds, cartSizes, limit, Shopper.NONE);
    }

    public Result forCart(Collection<String> cartIds, Collection<String> cartSizes, int limit, Shopper shopper) {
        Shopper me = shopper == null ? Shopper.NONE : shopper;
        int n = Math.max(1, Math.min(limit, MAX_LIMIT));
        Set<String> ids = new LinkedHashSet<>();
        if (cartIds != null) cartIds.stream().filter(s -> s != null && !s.isBlank()).limit(MAX_CART_IDS).forEach(ids::add);
        Set<String> sizes = new HashSet<>();
        if (cartSizes != null) cartSizes.stream().filter(s -> s != null && !s.isBlank()).forEach(s -> sizes.add(s.trim().toUpperCase()));

        List<Product> catalog = products.findAll().stream().filter(CartRecommendationService::visible).toList();
        List<Product> cart = catalog.stream().filter(p -> ids.contains(p.getId())).toList();

        // Hay mua cùng (đơn thật). PostgreSQL lỗi / chưa có → bỏ qua, vẫn gợi ý theo cách phối đồ.
        Map<String, Long> together = boughtTogether(ids);
        long maxTogether = together.values().stream().mapToLong(Long::longValue).max().orElse(0);

        Set<String> cartCats = new HashSet<>();
        Set<String> wanted = new HashSet<>();
        cart.forEach(p -> {
            if (p.getCategory() != null) {
                cartCats.add(p.getCategory());
                wanted.addAll(COMPLEMENTS.getOrDefault(p.getCategory(), Set.of()));
            }
        });
        String excludedGender = excludedGender(cart);
        double priceCap = cart.stream().mapToDouble(p -> p.getPrice() == null ? 0 : p.getPrice()).max().orElse(0) * PRICE_CAP_RATIO;
        int maxSold = catalog.stream().mapToInt(p -> p.getSold() == null ? 0 : p.getSold()).max().orElse(0);
        Taste taste = Taste.of(me, catalog);

        List<Product> candidates = catalog.stream()
                .filter(p -> !ids.contains(p.getId()))
                .filter(p -> !me.purchased().containsKey(p.getId())) // vừa mua rồi → không gợi ý lại
                .filter(p -> excludedGender == null || !excludedGender.equals(p.getGender()))
                .filter(p -> priceCap <= 0 || p.getPrice() == null || p.getPrice() <= priceCap)
                .toList();
        InventoryService inv = inventory.getIfAvailable();
        if (inv != null) inv.hydrateVariantsBatch(candidates);

        Map<String, Double> score = new HashMap<>();
        Set<String> personal = new HashSet<>(); // món được đẩy lên nhờ sở thích của khách
        for (Product p : candidates) {
            if (!inStock(p)) continue;
            double s = 0;
            Long t = together.get(p.getId());
            if (t != null && maxTogether > 0) s += 3.0 * t / maxTogether;
            String cat = p.getCategory();
            if (cat != null && wanted.contains(cat) && !cartCats.contains(cat)) s += 2;
            if (ACCESSORIES.equals(cat) && !cartCats.contains(cat)) s += 0.5;
            if (cat != null && cartCats.contains(cat)) s -= 1;
            if (!sizes.isEmpty() && fitsSize(p, sizes)) s += 0.5;
            if (maxSold > 0 && p.getSold() != null) s += 0.5 * p.getSold() / maxSold;
            if (p.isFeatured()) s += 0.3;
            double mine = taste.bonus(p);
            if (mine >= 0.5) personal.add(p.getId());
            score.put(p.getId(), s + mine);
        }

        List<Product> ranked = candidates.stream()
                .filter(p -> score.containsKey(p.getId()))
                .sorted(Comparator.<Product>comparingDouble(p -> -score.get(p.getId()))
                        .thenComparingInt(p -> p.getPosition() == null ? 9999 : p.getPosition()))
                .toList();

        List<Product> picked = new ArrayList<>();
        Map<String, Integer> perCat = new HashMap<>();
        int perCatMax = cart.isEmpty() ? MAX_PER_CATEGORY_EMPTY_CART : MAX_PER_CATEGORY;
        for (Product p : ranked) {
            String cat = Objects.toString(p.getCategory(), "");
            if (perCat.getOrDefault(cat, 0) >= perCatMax) continue;
            perCat.merge(cat, 1, Integer::sum);
            picked.add(p);
            if (picked.size() == n) break;
        }
        // Kho ít loại (vd. đa số là áo thun) → lượt trên chưa đủ số: bù bằng món điểm cao còn lại, bỏ giới hạn theo loại
        for (Product p : ranked) {
            if (picked.size() >= n) break;
            if (!picked.contains(p)) picked.add(p);
        }

        boolean usedTogether = picked.stream().anyMatch(p -> together.containsKey(p.getId()));
        boolean usedPersonal = picked.stream().anyMatch(p -> personal.contains(p.getId()));
        String strategy = usedPersonal ? "personal" : usedTogether ? "bought_together" : cart.isEmpty() ? "popular" : "complete_look";
        return new Result(picked, strategy);
    }

    /** Gu của khách tính từ lịch sử: mức thích từng danh mục, mức quan tâm từng món, tầm giá quen chọn. */
    record Taste(Map<String, Double> category, Map<String, Double> product, double avgPrice) {
        static final double PURCHASE_WEIGHT = 4; // mua = tín hiệu mạnh nhất về gu (mạnh hơn thêm giỏ = 3, xem = 1)

        static Taste of(Shopper me, List<Product> catalog) {
            if (me.isEmpty()) return new Taste(Map.of(), Map.of(), 0);
            Map<String, Product> byId = new HashMap<>();
            catalog.forEach(p -> byId.put(p.getId(), p));
            Map<String, Double> all = new HashMap<>(me.interest());
            me.purchased().forEach((id, n) -> all.merge(id, PURCHASE_WEIGHT * n, Double::sum));

            Map<String, Double> cat = new HashMap<>();
            double priceSum = 0, weightSum = 0;
            for (var e : all.entrySet()) {
                Product p = byId.get(e.getKey());
                if (p == null) continue;
                if (p.getCategory() != null) cat.merge(p.getCategory(), e.getValue(), Double::sum);
                if (p.getPrice() != null) { priceSum += p.getPrice() * e.getValue(); weightSum += e.getValue(); }
            }
            return new Taste(normalize(cat), normalize(me.interest()), weightSum > 0 ? priceSum / weightSum : 0);
        }

        double bonus(Product p) {
            double b = 0;
            if (p.getCategory() != null) b += 1.5 * category.getOrDefault(p.getCategory(), 0.0);
            b += 1.0 * product.getOrDefault(p.getId(), 0.0);
            if (avgPrice > 0 && p.getPrice() != null && Math.abs(p.getPrice() - avgPrice) <= 0.4 * avgPrice) b += 0.3;
            return b;
        }

        private static Map<String, Double> normalize(Map<String, Double> m) {
            double max = m.values().stream().mapToDouble(Double::doubleValue).max().orElse(0);
            if (max <= 0) return Map.of();
            Map<String, Double> out = new HashMap<>();
            m.forEach((k, v) -> out.put(k, v / max));
            return out;
        }
    }

    private Map<String, Long> boughtTogether(Set<String> ids) {
        OrderStatsService stats = orders.getIfAvailable();
        if (stats == null || ids.isEmpty()) return Map.of();
        try {
            return stats.boughtTogether(ids, 30);
        } catch (Exception e) {
            log.warn("[cart-recs] Không đọc được dữ liệu mua cùng: {}", e.getMessage());
            return Map.of();
        }
    }

    private static boolean visible(Product p) {
        return p.isActive() && p.getDeletedAt() == null;
    }

    private static boolean inStock(Product p) {
        return p.getVariants() != null && p.getVariants().stream().anyMatch(v -> v.getStock() != null && v.getStock() > 0);
    }

    /** Còn hàng ở 1 trong các size khách đang mua, hoặc là món không chia size (phụ kiện) — mặc vừa chắc chắn. */
    private static boolean fitsSize(Product p, Set<String> sizes) {
        if (!p.isHasSizes()) return true;
        return p.getVariants() != null && p.getVariants().stream()
                .anyMatch(v -> v.getStock() != null && v.getStock() > 0 && v.getSize() != null && sizes.contains(v.getSize().toUpperCase()));
    }

    /** Giỏ toàn đồ nam → loại đồ nữ (và ngược lại). Có đồ unisex / cả hai → không loại gì. */
    static String excludedGender(List<Product> cart) {
        Set<String> g = new HashSet<>();
        cart.forEach(p -> g.add(Objects.toString(p.getGender(), "all")));
        if (g.equals(Set.of("nam"))) return "nu";
        if (g.equals(Set.of("nu"))) return "nam";
        return null;
    }
}
