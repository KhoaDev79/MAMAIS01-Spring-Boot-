package com.mamais01.backend.chatbot.tools;

import com.mamais01.backend.chatbot.dto.OrderCard;
import com.mamais01.backend.chatbot.knowledge.KnowledgeBaseService;
import com.mamais01.backend.chatbot.dto.ProductCard;
import com.mamais01.backend.chatbot.service.ChatTurnContext;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Coupon;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.Product;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.order.service.MembershipService;
import com.mamais01.backend.service.OrderNotifier;
import com.mamais01.backend.service.OrderService;
import com.mamais01.backend.service.ProductService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.model.ToolContext;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Các công cụ (function calling) mà AI được phép dùng.
 *
 * - AI đọc mô tả @Tool / @ToolParam để tự quyết định gọi công cụ nào, với tham số gì.
 * - Công cụ gọi thẳng các Service có sẵn của hệ thống (không qua HTTP).
 * - Kết quả trả về cho AI được rút gọn để tiết kiệm token.
 * - AI chỉ ĐỌC dữ liệu: thêm giỏ, đặt hàng, hủy đơn đều do khách tự bấm trên giao diện.
 */
@Component
public class ShopTools {

    private static final Logger log = LoggerFactory.getLogger(ShopTools.class);
    private static final int SEARCH_LIMIT = 6;
    private static final Set<String> SORTABLE = Set.of("sold", "createdAt", "price", "rating", "position");

    private final ProductService productService;
    private final CouponService couponService;
    private final OrderService orderService;
    private final KnowledgeBaseService knowledgeBase;

    public ShopTools(ProductService productService, CouponService couponService, OrderService orderService,
                     KnowledgeBaseService knowledgeBase) {
        this.productService = productService;
        this.couponService = couponService;
        this.orderService = orderService;
        this.knowledgeBase = knowledgeBase;
    }

    /** Giá chương trình khuyến mãi đang chạy (gắn qua setter: test cũ không cần). */
    private com.mamais01.backend.promotion.service.PromotionPricing promotions;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPromotions(com.mamais01.backend.promotion.service.PromotionPricing promotions) {
        this.promotions = promotions;
    }

    /**
     * Áp giá khuyến mãi đang chạy vào sản phẩm vừa đọc (bản sao mới từ CSDL, không bao giờ được lưu lại) → chatbot báo
     * đúng giá khách thấy trên website và giá khi đặt hàng.
     */
    private Product withPromotion(Product p) {
        if (promotions == null || p == null || p.getPrice() == null) return p;
        var q = promotions.quote(p.getId(), p.getPrice(), p.getOriginalPrice());
        if (q.onPromotion()) {
            p.setOriginalPrice(q.listPrice().doubleValue());
            p.setPrice(q.price().doubleValue());
        }
        return p;
    }

    // ===================== Sản phẩm =====================

    @Tool(description = "Tìm sản phẩm của shop theo từ khóa, danh mục, size, giới tính, khoảng giá, tình trạng kho. "
            + "Trả về giá và số lượng còn theo từng size.")
    public Map<String, Object> searchProducts(
            @ToolParam(required = false, description = "Từ khóa trong tên sản phẩm, thường là tiếng Anh, ví dụ 'tee', 'hoodie', 'jean'.") String search,
            @ToolParam(required = false, description = "Danh mục, một hoặc nhiều giá trị cách nhau dấu phẩy: TEES, SHORTS, SHIRTS, PANTS, HOODIES, SWEATERS, OUTERWEAR, ACCESSORIES.") String category,
            @ToolParam(required = false, description = "Size cần có, ví dụ 'M' hoặc 'S,M'.") String sizes,
            @ToolParam(required = false, description = "'nam', 'nu' hoặc 'unisex'.") String gender,
            @ToolParam(required = false, description = "Giá thấp nhất (VNĐ).") Double minPrice,
            @ToolParam(required = false, description = "Giá cao nhất (VNĐ).") Double maxPrice,
            @ToolParam(required = false, description = "'in-stock' (còn hàng) hoặc 'out-of-stock'.") String availability,
            @ToolParam(required = false, description = "Sắp xếp: 'sold-desc' (bán chạy), 'createdAt-desc' (mới nhất), 'price-asc', 'price-desc', 'rating-desc'.") String sort,
            ToolContext toolContext) {

        log.info("[chatbot] searchProducts search={} category={} sizes={} sort={}", search, category, sizes, sort);
        turn(toolContext).recordTool("searchProducts");
        String sortField = null;
        String sortOrder = "asc";
        if (sort != null && sort.contains("-")) {
            String[] parts = sort.split("-", 2);
            if (SORTABLE.contains(parts[0])) {
                sortField = parts[0];
                sortOrder = parts[1];
            }
        }

        try {
            List<Product> products = productService.getProducts(
                    blankToNull(search), blankToNull(category), blankToNull(gender), null, blankToNull(availability),
                    minPrice == null ? null : String.valueOf(minPrice.longValue()),
                    maxPrice == null ? null : String.valueOf(maxPrice.longValue()),
                    blankToNull(sizes), sortField, sortOrder, 1, SEARCH_LIMIT, null, null
            ).getContent();
            products.forEach(this::withPromotion);

            if (products.isEmpty()) return Map.of("message", "Không tìm thấy sản phẩm phù hợp.");
            products.forEach(p -> turn(toolContext).products().add(ProductCard.from(p)));
            return Map.of("products", products.stream().map(ShopTools::productForModel).toList());
        } catch (Exception e) {
            log.warn("[chatbot] searchProducts lỗi: {}", e.getMessage());
            return Map.of("error", "Không lấy được danh sách sản phẩm.");
        }
    }

    @Tool(description = "Tìm sản phẩm THEO Ý NGHĨA (Vector Database) khi khách mô tả nhu cầu, phong cách, dịp mặc hoặc chất liệu "
            + "thay vì tên / loại cụ thể. Ví dụ: 'áo mặc đi biển cho mát', 'đồ rộng thoải mái', 'áo dài tay', 'phụ kiện bằng da'. "
            + "Kết quả xếp theo độ phù hợp (matchScore 0..1); giá và tồn kho lấy trực tiếp từ database.")
    public Map<String, Object> findProductsByNeed(
            @ToolParam(description = "Mô tả nhu cầu của khách bằng lời tự nhiên.") String need,
            ToolContext toolContext) {

        log.info("[chatbot] findProductsByNeed need={}", need);
        turn(toolContext).recordTool("findProductsByNeed");
        if (need == null || need.isBlank()) return Map.of("error", "Thiếu mô tả nhu cầu.");
        if (!knowledgeBase.isReady()) {
            return Map.of("error", "Tìm theo ý nghĩa tạm thời không khả dụng. Hãy dùng searchProducts với danh mục / từ khóa phù hợp.");
        }
        try {
            List<Map<String, Object>> results = new java.util.ArrayList<>();
            for (KnowledgeBaseService.ProductMatch match : knowledgeBase.searchProducts(need, 5)) {
                Product p;
                try {
                    p = withPromotion(productService.getProductById(match.productId()));
                } catch (ApiException e) {
                    continue; // sản phẩm đã bị xóa, chờ đồng bộ
                }
                if (!p.isActive()) continue;
                turn(toolContext).products().add(ProductCard.from(p));
                Map<String, Object> m = new LinkedHashMap<>(productForModel(p));
                m.put("matchScore", Math.round(match.score() * 1000) / 1000.0);
                if (p.getDescription() != null && !p.getDescription().isBlank()) {
                    m.put("description", p.getDescription().length() > 300 ? p.getDescription().substring(0, 300) : p.getDescription());
                }
                results.add(m);
            }
            if (results.isEmpty()) return Map.of("message", "Không tìm thấy sản phẩm phù hợp với nhu cầu này.");
            return Map.of("products", results,
                    "note", "Chỉ giới thiệu những sản phẩm thực sự hợp với nhu cầu (dựa vào mô tả), không phải tất cả.");
        } catch (Exception e) {
            log.warn("[chatbot] findProductsByNeed lỗi: {}", e.getMessage());
            return Map.of("error", "Tìm theo ý nghĩa đang lỗi. Hãy dùng searchProducts với danh mục / từ khóa phù hợp.");
        }
    }

    @Tool(description = "Lấy chi tiết 1 sản phẩm: mô tả, tồn kho theo size và BẢNG SIZE (số đo cm). "
            + "Dùng khi khách hỏi kỹ về 1 sản phẩm hoặc cần tư vấn size.")
    public Map<String, Object> getProductDetails(
            @ToolParam(description = "Slug của sản phẩm (phần sau '/products/' trong url của kết quả searchProducts).") String slug,
            ToolContext toolContext) {

        log.info("[chatbot] getProductDetails slug={}", slug);
        turn(toolContext).recordTool("getProductDetails");
        if (slug == null || slug.isBlank()) return Map.of("error", "Thiếu slug sản phẩm.");
        try {
            Product p = withPromotion(productService.getProductBySlug(slug.replaceFirst("^/?products/", "").trim()));
            if (!p.isActive()) return Map.of("error", "Sản phẩm không còn kinh doanh.");
            turn(toolContext).products().add(ProductCard.from(p));

            Map<String, Object> result = new LinkedHashMap<>(productForModel(p));
            if (p.getDescription() != null && !p.getDescription().isBlank()) {
                result.put("description", p.getDescription().length() > 500 ? p.getDescription().substring(0, 500) : p.getDescription());
            }
            if (p.getNumReviews() != null && p.getNumReviews() > 0) {
                result.put("rating", p.getRating() + "/5 (" + p.getNumReviews() + " đánh giá)");
            }
            result.put("sizeGuideCm", p.getSizeGuide() == null || p.getSizeGuide().isEmpty()
                    ? "Sản phẩm chưa có bảng size."
                    : p.getSizeGuide().stream().map(s -> Map.of(
                            "size", nullToEmpty(s.getSize()),
                            "width", nullToEmpty(s.getWidth()),
                            "length", nullToEmpty(s.getLength()),
                            "sleeveLength", nullToEmpty(s.getSleeveLength()))).toList());
            return result;
        } catch (ApiException e) {
            return Map.of("error", "Không tìm thấy sản phẩm.");
        }
    }

    // ===================== Mã giảm giá =====================

    @Tool(description = "Kiểm tra mã giảm giá có hợp lệ không và giảm được bao nhiêu với giỏ hàng hiện tại của khách.")
    public Map<String, Object> checkCoupon(
            @ToolParam(description = "Mã giảm giá khách cung cấp.") String code,
            ToolContext toolContext) {

        log.info("[chatbot] checkCoupon code={}", code);
        turn(toolContext).recordTool("checkCoupon");
        double subtotal = turn(toolContext).cartSubtotal();
        try {
            ChatTurnContext t = turn(toolContext);
            // Khách đã đăng nhập: kiểm tra luôn "mỗi khách 1 lần" (C1)
            Coupon coupon = couponService.validateCoupon(code == null ? null : code.trim().toUpperCase(), subtotal,
                    t.isLoggedIn() ? t.user().getId() : null);
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("valid", true);
            result.put("code", coupon.getCode());
            result.put("description", nullToEmpty(coupon.getDescription()));
            result.put("discountType", coupon.getDiscountType());
            result.put("discountValue", coupon.getDiscountValue());
            result.put("discountForCurrentCart", couponService.calculateDiscount(coupon, subtotal));
            result.put("cartSubtotal", subtotal);
            result.put("note", "Khách nhập mã ở bước thanh toán (/checkout) để áp dụng.");
            return result;
        } catch (ApiException e) {
            return Map.of("valid", false, "reason", e.getMessage());
        }
    }

    // ===================== Khách hàng thân thiết =====================

    private MembershipService membership;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setMembership(MembershipService membership) {
        this.membership = membership;
    }

    @Tool(description = "Hạng thành viên (khách hàng thân thiết) và chiết khấu. Dùng khi khách hỏi: mình đang hạng gì, đã chi bao nhiêu, "
            + "còn bao nhiêu nữa lên hạng, đơn / giỏ hàng này được chiết khấu bao nhiêu, chương trình thành viên có những hạng nào. "
            + "Khách chưa đăng nhập vẫn gọi được để giới thiệu chương trình.")
    public Map<String, Object> getMyMembership(ToolContext toolContext) {
        ChatTurnContext turn = turn(toolContext);
        log.info("[chatbot] getMyMembership loggedIn={}", turn.isLoggedIn());
        turn.recordTool("getMyMembership");
        if (membership == null) return Map.of("error", "Chương trình thành viên tạm thời không khả dụng.");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rules", List.of(
                "Hạng xét theo TỔNG CHI TIÊU = tiền hàng (sau giảm giá, không tính phí ship) của các đơn đã giao thành công và đã thanh toán.",
                "Đạt hạng là được chiết khấu % trên tiền hàng cho MỌI đơn đặt sau đó, tự động, không cần nhập mã.",
                "KHÔNG cộng dồn với mã giảm giá: hệ thống tự áp khoản giảm nhiều tiền hơn; mã không được áp thì không bị trừ lượt.",
                "Đơn đang xử lý được cộng vào tổng chi tiêu khi giao thành công; đơn hủy / hoàn tiền không được tính."));
        out.put("tiers", membership.tiers().stream().map(t -> Map.of(
                "name", t.name(), "minSpend", t.minSpend().doubleValue(),
                "discountPercent", t.discountPercent().stripTrailingZeros().doubleValue())).toList());

        if (!turn.isLoggedIn()) {
            out.put("loggedIn", false);
            out.put("message", "Khách chưa đăng nhập: giới thiệu các hạng ở trên và mời khách đăng nhập để xem hạng, tổng chi tiêu của mình "
                    + "(trang Tài khoản > Khách hàng thân thiết).");
            return out;
        }

        Map<String, Object> card = membership.summary(turn.user().getId());
        out.put("loggedIn", true);
        out.put("spend", card.get("spend"));
        out.put("currentTier", card.get("tier"));          // null = chưa có hạng
        out.put("nextTier", card.get("nextTier"));          // null = đã ở hạng cao nhất
        out.put("remainingToNextTier", card.get("remaining"));
        out.put("progressPercent", card.get("progressPercent"));

        // Chiết khấu ước tính cho giỏ hàng đang có (server tính lại chính xác khi đặt hàng)
        double subtotal = turn.cartSubtotal();
        if (subtotal > 0 && card.get("tier") instanceof Map<?, ?> tier && tier.get("discountPercent") instanceof Number pct) {
            double amount = Math.round(subtotal * pct.doubleValue() / 100);
            out.put("cartEstimate", Map.of("cartSubtotal", subtotal, "memberDiscount", amount, "totalAfterDiscount", subtotal - amount,
                    "note", "Ước tính, chưa gồm phí ship (shop báo riêng). Nếu khách nhập mã giảm nhiều hơn thì áp mã thay vì chiết khấu thành viên."));
        }
        out.put("accountPage", "/account/membership");
        return out;
    }

    // ===================== Đơn hàng =====================

    @Tool(description = "Lấy các đơn hàng gần đây của khách ĐÃ ĐĂNG NHẬP.")
    public Map<String, Object> getMyOrders(
            @ToolParam(required = false, description = "Lọc trạng thái: 'pending', 'confirmed', 'shipping', 'completed', 'cancelled'.") String status,
            ToolContext toolContext) {

        ChatTurnContext turn = turn(toolContext);
        log.info("[chatbot] getMyOrders loggedIn={} status={}", turn.isLoggedIn(), status);
        turn(toolContext).recordTool("getMyOrders");
        if (!turn.isLoggedIn()) {
            return Map.of("error", "NOT_LOGGED_IN",
                    "message", "Khách chưa đăng nhập. Mời khách đăng nhập, hoặc cung cấp mã đơn + số điện thoại để tra cứu.");
        }
        List<Order> orders = orderService.getMyOrders(turn.user(), blankToNull(status), 1, 5).getContent();
        if (orders.isEmpty()) return Map.of("message", "Khách chưa có đơn hàng nào phù hợp.");

        orders.forEach(o -> turn.orders().add(orderCard(o.getId(), OrderNotifier.displayCode(o), o.getOrderStatus(), o.getTotalPrice(), o.getCreatedAt(),
                o.getItems().stream().mapToInt(i -> i.getQty() == null ? 0 : i.getQty()).sum(),
                o.getItems().isEmpty() ? "" : o.getItems().get(0).getName(), true)));

        return Map.of("orders", orders.stream().map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", OrderNotifier.displayCode(o));
            m.put("status", o.getOrderStatus());
            m.put("paymentMethod", o.getPaymentMethod());
            m.put("paymentStatus", o.getPaymentStatus());
            m.put("createdAt", String.valueOf(o.getCreatedAt()));
            m.put("items", o.getItems().stream().map(i -> i.getName() + " (size " + i.getSize() + ") x" + i.getQty()).toList());
            m.put("shippingPrice", o.getShippingPrice());
            m.put("discountAmount", o.getDiscountAmount());
            m.put("totalPrice", o.getTotalPrice());
            return m;
        }).toList());
    }

    @Tool(description = "Tra cứu 1 đơn hàng cho khách CHƯA đăng nhập, cần mã đơn (dạng DH2611150107; đơn cũ là 8 ký tự, ví dụ ABCD1234) VÀ số điện thoại đặt hàng. "
            + "Phải hỏi khách đủ 2 thông tin trước khi gọi.")
    @SuppressWarnings("unchecked")
    public Map<String, Object> trackOrder(
            @ToolParam(description = "Mã đơn hàng DH… (hoặc 8 ký tự với đơn cũ).") String code,
            @ToolParam(description = "Số điện thoại dùng khi đặt hàng.") String phone,
            ToolContext toolContext) {

        log.info("[chatbot] trackOrder code={}", code);
        turn(toolContext).recordTool("trackOrder");
        try {
            Map<String, Object> order = orderService.trackOrder(code, phone);
            List<Map<String, Object>> items = (List<Map<String, Object>>) order.get("items");
            turn(toolContext).orders().add(orderCard((String) order.get("id"), (String) order.get("code"), (String) order.get("orderStatus"),
                    (Double) order.get("totalPrice"), (Instant) order.get("createdAt"),
                    items.stream().mapToInt(i -> ((Number) i.get("qty")).intValue()).sum(),
                    items.isEmpty() ? "" : String.valueOf(items.get(0).get("name")), false));

            Map<String, Object> forModel = new LinkedHashMap<>(order);
            forModel.remove("id");
            forModel.put("createdAt", String.valueOf(order.get("createdAt")));
            return Map.of("found", true, "order", forModel);
        } catch (ApiException e) {
            return Map.of("found", false, "reason", e.getMessage());
        }
    }

    // ===================== Liên hệ nhân viên =====================

    @Tool(description = "Hiển thị cách liên hệ nhân viên thật (Messenger, hotline, email). Dùng khi khách muốn gặp người thật, "
            + "khiếu nại, đổi trả, hủy đơn, hoặc khi bạn không giải quyết được.")
    public Map<String, Object> contactSupport(
            @ToolParam(required = false, description = "Lý do ngắn gọn.") String reason,
            ToolContext toolContext) {

        log.info("[chatbot] contactSupport reason={}", reason);
        turn(toolContext).recordTool("contactSupport");
        turn(toolContext).requestContact();
        return Map.of("shown", true, "note", "Thẻ liên hệ (Messenger, hotline, email) đã hiển thị cho khách.");
    }

    // ===================== Helpers =====================

    private static ChatTurnContext turn(ToolContext toolContext) {
        return (ChatTurnContext) toolContext.getContext().get(ChatTurnContext.KEY);
    }

    private static Map<String, Object> productForModel(Product p) {
        Map<String, Integer> stockBySize = new LinkedHashMap<>();
        if (p.getVariants() != null) {
            p.getVariants().forEach(v -> stockBySize.put(v.getSize(), v.getStock() == null ? 0 : v.getStock()));
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", p.getName());
        m.put("price", p.getPrice());
        if (p.getOriginalPrice() != null) m.put("originalPrice", p.getOriginalPrice());
        m.put("category", p.getCategory());
        m.put("gender", p.getGender());
        m.put("inStock", stockBySize.values().stream().anyMatch(s -> s > 0));
        m.put("stockBySize", stockBySize);
        m.put("url", "/products/" + p.getSlug());
        return m;
    }

    private static OrderCard orderCard(String id, String code, String status, Double total, Instant createdAt,
                                       int itemCount, String firstItem, boolean fromAccount) {
        return new OrderCard(id, code, status, total, createdAt, itemCount, firstItem,
                fromAccount ? "/account/orders/" + id : null);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
