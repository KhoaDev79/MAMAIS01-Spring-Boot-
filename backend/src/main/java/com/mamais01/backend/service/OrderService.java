package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.*;
import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.order.service.MembershipService;
import com.mamais01.backend.order.service.OrderPricing;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.promotion.service.PriceRules;
import com.mamais01.backend.promotion.service.PromotionPricing;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private final OrderStore orderStore;
    private final ProductRepository productRepository;
    private final CouponService couponService;
    private final UserAccountService accounts;
    private final OrderNotifier notifier;
    private MembershipService membership; // 9.2 — gắn qua setter (test unit cũ không cần)
    private PromotionPricing promotions;   // chương trình khuyến mãi — gắn qua setter (test unit cũ không cần)

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPromotions(PromotionPricing promotions) {
        this.promotions = promotions;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setMembership(MembershipService membership) {
        this.membership = membership;
    }
    private final InventoryService inventory;

    public OrderService(OrderStore orderStore,
                        ProductRepository productRepository,
                        CouponService couponService,
                        UserAccountService accounts,
                        OrderNotifier notifier,
                        InventoryService inventory) {
        this.orderStore = orderStore;
        this.productRepository = productRepository;
        this.couponService = couponService;
        this.accounts = accounts;
        this.notifier = notifier;
        this.inventory = inventory;
    }

    @Transactional
    public Order createOrder(Order orderRequest, User currentUser) {
        if (orderRequest.getItems() == null || orderRequest.getItems().isEmpty()) {
            throw ApiException.badRequest("Không có sản phẩm nào trong đơn hàng");
        }
        if (orderRequest.getShippingInfo() == null) {
            throw ApiException.badRequest("Thiếu thông tin giao hàng");
        }
        OrderInputRules.validateOrderInput(orderRequest);

        if (currentUser != null) {
            orderRequest.setUser(currentUser.getId());
            orderRequest.setGuest(false);
            
            // Sync phone number to User profile if it's missing
            if (orderRequest.getShippingInfo() != null && 
                orderRequest.getShippingInfo().getPhone() != null &&
                !orderRequest.getShippingInfo().getPhone().isEmpty()) {
                
                if (currentUser.getPhone() == null || currentUser.getPhone().isEmpty()) {
                    accounts.fillPhoneIfMissing(currentUser.getId(), orderRequest.getShippingInfo().getPhone());
                }
            }
        } else {
            orderRequest.setGuest(true);
            orderRequest.setUser(null); // khách vãng lai: không nhận "user" từ request (trước đây gắn được đơn vào tài khoản người khác)
        }

        // Server quyết định các trường trạng thái / thời gian: KHÔNG nhận từ trình duyệt
        // (trước đây gửi kèm "_id" ghi đè được đơn người khác, gửi "paymentStatus":"paid" thành đơn đã thanh toán...)
        OrderInputRules.resetServerControlledFields(orderRequest);

        // 1) Kiểm tra TOÀN BỘ món trước khi ghi bất cứ gì. Gộp các dòng cùng sản phẩm + size
        //    (trước đây kiểm tra từng dòng riêng → 2 dòng cùng size có thể trừ kho xuống âm; món sau lỗi thì món trước đã bị trừ kho)
        //    Tồn kho đọc từ PostgreSQL (nguồn gốc, task 4.3); MongoDB chỉ còn là bản sao để lọc / hiển thị.
        Map<String, Product> products = new LinkedHashMap<>();
        // TreeMap: trừ kho luôn theo CÙNG thứ tự khóa → 2 đơn mua (X,Y) và (Y,X) cùng lúc không deadlock
        Map<String, Integer> requested = new java.util.TreeMap<>(); // "productId|SIZE" → tổng số lượng
        BigDecimal itemsPrice = BigDecimal.ZERO;
        for (OrderItem item : orderRequest.getItems()) {
            products.computeIfAbsent(item.getProduct(), pid -> productRepository.findById(pid)
                    .orElseThrow(() -> ApiException.badRequest("Không tìm thấy sản phẩm " + item.getName())));
        }
        // Giá áp dụng = giá CSDL + chương trình khuyến mãi đang chạy ĐÚNG LÚC NÀY (đọc thẳng CSDL, không dùng bộ nhớ đệm).
        // Không có module khuyến mãi (test đơn vị cũ) → giá thường như trước.
        Map<String, PriceRules.Quote> quotes = promotions == null ? Map.of() : promotions.quotesForOrder(
                products.values().stream().collect(Collectors.toMap(Product::getId,
                        p -> new PromotionPricing.PriceInput(p.getPrice(), p.getOriginalPrice()))), Instant.now());
        BigDecimal regularItems = BigDecimal.ZERO; // tiền hàng GIÁ THƯỜNG: phần duy nhất được áp mã giảm giá
        List<MembershipService.SaleLine> saleLines = new java.util.ArrayList<>();
        for (OrderItem item : orderRequest.getItems()) {
            Product product = products.get(item.getProduct());
            if (!product.isActive()) {
                throw ApiException.badRequest("Sản phẩm " + product.getName() + " đã ngừng bán, vui lòng xóa khỏi giỏ hàng");
            }
            PriceRules.Quote quote = quotes.get(product.getId());
            double unitPrice = quote == null ? product.getPrice() : quote.price().doubleValue();
            // E1: giá lấy từ CSDL. Giá trong giỏ khác giá hiện tại (admin vừa đổi giá / chương trình khuyến mãi vừa bắt
            // đầu hoặc kết thúc / giỏ cũ / sửa request) → từ chối, không tự lấy giá mới để khách không bị tính số tiền
            // khác với số đã thấy khi bấm Đặt hàng.
            if (!OrderPricing.samePrice(item.getPrice(), unitPrice)) {
                throw ApiException.badRequest("Giá sản phẩm " + product.getName() + " đã thay đổi (giá hiện tại "
                        + OrderNotifier.formatCurrency(unitPrice) + "). Vui lòng xóa sản phẩm khỏi giỏ và thêm lại");
            }
            // Ảnh chụp lúc mua lấy từ CSDL (không tin tên / ảnh / chương trình do trình duyệt gửi)
            item.setPrice(unitPrice);
            item.setPromotionId(quote != null && quote.onPromotion() ? quote.promotion().id() : null);
            BigDecimal line = OrderPricing.lineTotal(OrderPricing.money(unitPrice), item.getQty());
            if (quote != null && quote.onPromotion()) {
                saleLines.add(new MembershipService.SaleLine(quote.listPrice(), quote.price(), item.getQty()));
            } else {
                regularItems = regularItems.add(line);
            }
            item.setName(product.getName());
            if (product.getImages() != null && !product.getImages().isEmpty()) item.setImage(product.getImages().get(0));
            String size = item.getSize().trim().toUpperCase();
            int stock = inventory.getVariant(product.getId(), size)
                    .orElseThrow(() -> ApiException.badRequest("Không tìm thấy size " + item.getSize() + " cho sản phẩm " + product.getName()))
                    .getStock();
            int totalQty = requested.merge(product.getId() + "|" + size, item.getQty(), Integer::sum);
            if (stock < totalQty) {
                throw ApiException.badRequest("Sản phẩm " + product.getName() + " (Size " + item.getSize() + ") không đủ hàng trong kho (Còn: " + stock + ")");
            }
            itemsPrice = itemsPrice.add(line);
        }

        // 2) Mã giảm giá (PostgreSQL, cùng giao dịch với việc tạo đơn): giành lượt nguyên tử, kiểm tra mỗi khách 1 lần.
        //    Mã không dùng được → 400 kèm lý do, chưa có gì bị ghi. Tạo đơn lỗi phía sau → giao dịch rollback → lượt tự trả lại.
        //    9.2 — Ưu đãi thành viên KHÔNG cộng dồn với mã: chỉ áp khoản giảm NHIỀU TIỀN HƠN (bằng nhau → thành viên).
        //    Mã chỉ được giành lượt khi thực sự được áp → mã thua ưu đãi thành viên KHÔNG bị trừ lượt, khách giữ lại.
        BigDecimal discountAmount = BigDecimal.ZERO;
        String userId = currentUser == null ? null : currentUser.getId();
        //    Hàng KHUYẾN MÃI: không áp mã giảm giá (mã chỉ tính trên tiền hàng giá thường); ưu đãi thành viên chỉ áp phần
        //    chênh khi hạng có lợi hơn giá khuyến mãi — mỗi món chỉ hưởng 1 mức giảm cao nhất, không cộng dồn.
        //    Đơn không có hàng khuyến mãi → tính y hệt trước đây.
        MembershipService.Quote member = membership == null ? MembershipService.Quote.NONE
                : saleLines.isEmpty() ? membership.quote(userId, itemsPrice) : membership.quote(userId, regularItems, saleLines);
        String couponCode = orderRequest.getCouponCode() == null ? "" : orderRequest.getCouponCode().trim();
        boolean useCoupon = !couponCode.isEmpty();
        double couponBase = regularItems.doubleValue();
        if (useCoupon && regularItems.signum() == 0) {
            throw ApiException.badRequest("Mã giảm giá không áp dụng cho sản phẩm đang khuyến mãi. Vui lòng bỏ mã để đặt hàng");
        }
        if (useCoupon && member.tier() != null) {
            // Báo giá mã (không giữ lượt); mã không hợp lệ vẫn báo lỗi như trước để khách biết
            long couponQuote = couponService.calculateDiscount(
                    couponService.validateCoupon(couponCode, couponBase, userId), couponBase);
            useCoupon = BigDecimal.valueOf(couponQuote).compareTo(member.amount()) > 0;
        }
        if (useCoupon) {
            AppliedCoupon applied = couponService.applyToOrder(couponCode, couponBase,
                    userId, orderRequest.getShippingInfo().getPhone(), orderRequest.getId());
            discountAmount = BigDecimal.valueOf(applied.discountAmount());
            couponCode = applied.code();
        } else {
            couponCode = "";
            if (member.tier() != null) {
                discountAmount = member.amount();
                orderRequest.setMemberTier(member.tier().code());
                orderRequest.setMemberDiscount(member.amount().doubleValue());
            }
        }
        orderRequest.setCouponCode(couponCode);

        // 3) Mọi kiểm tra đã qua → trừ kho NGUYÊN TỬ ở PostgreSQL (UPDATE ... WHERE stock >= qty) + ghi sổ kho + tăng đã bán,
        //    cùng giao dịch với lượt mã giảm giá. 2 khách cùng mua món cuối: chỉ 1 người được, người kia nhận 400 và
        //    toàn bộ giao dịch (cả lượt mã) được hoàn lại. Bản sao MongoDB tự đồng bộ qua outbox sau khi commit.
        String actor = currentUser != null ? currentUser.getId() : "guest";
        for (Map.Entry<String, Integer> e : requested.entrySet()) {
            String[] key = e.getKey().split("\\|", 2);
            inventory.reserveStock(key[0], key[1], e.getValue(), orderRequest.getId(), actor);
        }

        // Phí ship không tính trên website (shop liên hệ báo phí riêng) → 0; tổng = tiền hàng − giảm giá
        BigDecimal shippingPrice = OrderPricing.shipping(itemsPrice, discountAmount);
        orderRequest.setItemsPrice(itemsPrice.doubleValue());
        orderRequest.setDiscountAmount(discountAmount.doubleValue());
        orderRequest.setShippingPrice(shippingPrice.doubleValue());
        orderRequest.setTotalPrice(OrderPricing.total(itemsPrice, discountAmount, shippingPrice).doubleValue());

        // 4) Lưu đơn ở PostgreSQL — CÙNG giao dịch với lượt mã + trừ kho: lỗi ở bất kỳ bước nào → không còn gì bị ghi
        Map<String, String> categoryByProduct = new HashMap<>();
        products.values().forEach(p -> { if (p.getCategory() != null) categoryByProduct.put(p.getId(), p.getCategory()); });
        Order createdOrder = orderStore.create(orderRequest, categoryByProduct, actor);

        // 5) Email xác nhận qua outbox (B1): ghi CÙNG giao dịch, gửi SAU KHI đơn đã lưu chắc chắn, lỗi thì tự thử lại.
        //    Đặt hàng bị hoàn lại (vd. trùng khóa chống tạo trùng) → không có email "ma" cho đơn không tồn tại.
        notifier.orderPlaced(createdOrder.getId());

        return createdOrder;
    }

    /** "Đơn của tôi" có tìm kiếm (9.3). */
    public Page<Order> getMyOrders(User currentUser, String status, String query, int page, int limit) {
        return orderStore.findByUser(currentUser.getId(), status, query, page, limit);
    }

    /** Số đơn của khách theo từng trạng thái (9.3). */
    public Map<String, Long> getMyOrderCounts(User currentUser) {
        return orderStore.countByStatusForUser(currentUser.getId());
    }

    /** Dòng thời gian trạng thái của 1 đơn — chỉ chủ đơn hoặc admin (9.3). */
    public List<Map<String, Object>> getOrderTimeline(String id, User currentUser) {
        getOrderById(id, currentUser); // kiểm quyền như xem chi tiết (404 / 403)
        return orderStore.statusTimeline(id);
    }

    public Page<Order> getMyOrders(User currentUser, String status, int page, int limit) {
        return orderStore.findByUser(currentUser.getId(), status, page, limit);
    }

    /**
     * Tra cứu đơn hàng không cần đăng nhập (dùng cho chatbot / khách vãng lai).
     * Khách phải cung cấp đúng mã đơn (mã {@code DH…}, hoặc 8 ký tự cuối kiểu cũ "#ABCD1234") VÀ SĐT đặt hàng.
     * Chỉ trả về thông tin tối thiểu, không trả địa chỉ chi tiết / email.
     */
    public Map<String, Object> trackOrder(String code, String phone) {
        String normalizedCode = code == null ? "" : code.trim().replace("#", "").toLowerCase();
        String digits = phone == null ? "" : phone.replaceAll("\\D", "");
        if (normalizedCode.length() < 8 || digits.length() < 9) {
            throw ApiException.badRequest("Vui lòng cung cấp mã đơn hàng (DH… hoặc 8 ký tự) và số điện thoại đặt hàng");
        }

        // Chuẩn hóa SĐT về dạng 0xxxxxxxxx rồi sinh các cách viết phổ biến
        String local = digits.startsWith("84") ? "0" + digits.substring(2) : digits;
        if (!local.startsWith("0")) local = "0" + local;
        String national = local.substring(1);
        List<String> phoneVariants = List.of(local, "84" + national, "+84" + national, phone.trim());

        Order order = orderStore.findByShipPhones(phoneVariants).stream()
                .filter(o -> (o.getOrderNumber() != null && o.getOrderNumber().equalsIgnoreCase(normalizedCode))
                        || (o.getId() != null && o.getId().toLowerCase().endsWith(normalizedCode)))
                .findFirst()
                // Cùng một thông báo cho cả 2 trường hợp sai mã / sai SĐT để tránh dò thông tin
                .orElseThrow(() -> ApiException.notFound("Không tìm thấy đơn hàng với mã và số điện thoại này"));

        List<Map<String, Object>> items = order.getItems().stream()
                .map(i -> Map.<String, Object>of(
                        "name", String.valueOf(i.getName()),
                        "size", String.valueOf(i.getSize()),
                        "qty", i.getQty() == null ? 0 : i.getQty(),
                        "price", i.getPrice() == null ? 0.0 : i.getPrice()))
                .collect(Collectors.toList());

        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("id", order.getId());
        result.put("code", OrderNotifier.displayCode(order));
        result.put("orderStatus", order.getOrderStatus());
        result.put("paymentMethod", order.getPaymentMethod());
        result.put("paymentStatus", order.getPaymentStatus());
        result.put("items", items);
        result.put("itemsPrice", order.getItemsPrice());
        result.put("shippingPrice", order.getShippingPrice());
        result.put("discountAmount", order.getDiscountAmount());
        result.put("totalPrice", order.getTotalPrice());
        result.put("province", order.getShippingInfo() != null ? order.getShippingInfo().getProvince() : null);
        result.put("createdAt", order.getCreatedAt());
        result.put("deliveredAt", order.getDeliveredAt());
        result.put("cancelledAt", order.getCancelledAt());
        // Link tra cứu SPX (đơn đã giao cho hãng); đơn hủy thì không hiện
        boolean showTracking = !"cancelled".equals(order.getOrderStatus());
        result.put("trackingUrl", showTracking ? order.getTrackingUrl() : null);
        result.put("trackingNumber", showTracking ? order.getTrackingNumber() : null);
        return result;
    }

    public Order getOrderById(String id, User currentUser) {
        Order order = orderStore.findById(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));

        if (!java.util.Objects.equals(order.getUser(), currentUser.getId()) && !"admin".equals(currentUser.getRole())) {
            throw ApiException.forbidden("Not authorized");
        }
        
        populateUserObj(order);
        return order;
    }

    private void populateUserObj(Order order) {
        if (order.getUser() != null) {
            order.setUserObj(Order.UserDto.of(accounts.findBasicByIds(List.of(order.getUser())).get(order.getUser())));
        }
    }
}
