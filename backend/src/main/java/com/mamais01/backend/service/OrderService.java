package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.*;
import com.mamais01.backend.coupon.dto.AppliedCoupon;
import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.inventory.entity.InventoryMovementReason;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.order.service.MembershipService;
import com.mamais01.backend.order.service.OrderPricing;
import com.mamais01.backend.order.service.OrderStateMachine;
import com.mamais01.backend.order.service.OrderStore;
import com.mamais01.backend.promotion.service.PriceRules;
import com.mamais01.backend.promotion.service.PromotionPricing;
import com.mamais01.backend.repository.ProductRepository;
import com.mamais01.backend.user.service.UserAccountService;
import org.bson.types.ObjectId;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.DoubleSummaryStatistics;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class OrderService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(OrderService.class);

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
        validateOrderInput(orderRequest);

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
        resetServerControlledFields(orderRequest);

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
                        + formatCurrency(unitPrice) + "). Vui lòng xóa sản phẩm khỏi giỏ và thêm lại");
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

    /** Các trường do server quyết định khi tạo đơn; mã đơn do server cấp (không nhận _id từ trình duyệt). */
    static void resetServerControlledFields(Order order) {
        order.setId(new ObjectId().toHexString());
        order.setOrderStatus("pending");
        order.setPaymentStatus("pending");
        order.setDeliveredAt(null);
        order.setCancelledAt(null);
        order.setCancelledReason(null);
        order.setCreatedAt(null);
        order.setUpdatedAt(null);
        order.setUserObj(null);
        order.setDiscountAmount(0.0);
        order.setMemberTier(null);       // 9.2: ưu đãi thành viên do server tính, không nhận từ trình duyệt
        order.setMemberDiscount(0.0);
    }

    static final int MAX_ITEMS_PER_ORDER = 50;
    static final int MAX_QTY_PER_ITEM = 99;

    /**
     * Giới hạn đầu vào khi đặt hàng (A10). Quan trọng nhất là số lượng: trước đây qty âm làm tồn kho TĂNG
     * và tổng tiền âm. Độ dài thông tin giao hàng khớp với cột PostgreSQL sẽ dùng ở bảng orders.
     */
    static void validateOrderInput(Order order) {
        if (order.getItems().size() > MAX_ITEMS_PER_ORDER) {
            throw ApiException.badRequest("Đơn hàng tối đa " + MAX_ITEMS_PER_ORDER + " sản phẩm");
        }
        for (OrderItem item : order.getItems()) {
            if (item == null || item.getProduct() == null || item.getProduct().isBlank() || item.getSize() == null) {
                throw ApiException.badRequest("Sản phẩm trong đơn hàng không hợp lệ");
            }
            if (item.getQty() == null || item.getQty() < 1 || item.getQty() > MAX_QTY_PER_ITEM) {
                throw ApiException.badRequest("Số lượng mỗi sản phẩm phải từ 1 đến " + MAX_QTY_PER_ITEM);
            }
            if (item.getPrice() == null || item.getPrice() < 0) {
                throw ApiException.badRequest("Giá sản phẩm trong đơn hàng không hợp lệ");
            }
        }
        validateShipping(order.getShippingInfo());
        requireShipping(order.getShippingInfo());
        maxLength(order.getCouponCode(), 50, "Mã giảm giá");
    }

    private static final java.util.regex.Pattern EMAIL = java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    /**
     * Đặt hàng phải có đủ thông tin để giao + liên lạc: họ tên, SĐT hợp lệ, địa chỉ, tỉnh / thành; email (nếu có) đúng định dạng.
     * SĐT được lưu ở dạng chuẩn 0xxxxxxxxx (trước đây lưu nguyên "0912 345 678" → khách tra cứu đơn bằng số viết liền không ra).
     */
    static void requireShipping(ShippingInfo s) {
        if (isBlank(s.getFullName())) throw ApiException.badRequest("Vui lòng nhập họ tên người nhận");
        String phone = com.mamais01.backend.coupon.service.CouponService.normalizePhone(s.getPhone());
        if (phone == null || !phone.matches("0\\d{9}")) throw ApiException.badRequest("Số điện thoại không hợp lệ");
        s.setPhone(phone);
        if (isBlank(s.getStreet())) throw ApiException.badRequest("Vui lòng nhập địa chỉ giao hàng");
        if (isBlank(s.getProvince())) throw ApiException.badRequest("Vui lòng chọn tỉnh / thành");
        if (!isBlank(s.getEmail())) {
            s.setEmail(s.getEmail().trim());
            if (!EMAIL.matcher(s.getEmail()).matches()) throw ApiException.badRequest("Email không hợp lệ");
        }
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }

    /** Giới hạn thông tin giao hàng (khớp độ dài cột PostgreSQL) — dùng khi đặt hàng và khi admin sửa địa chỉ. */
    static void validateShipping(ShippingInfo s) {
        maxLength(s.getFullName(), 100, "Họ tên người nhận");
        maxLength(s.getEmail(), 255, "Email");
        maxLength(s.getPhone(), 20, "Số điện thoại");
        maxLength(s.getStreet(), 255, "Địa chỉ");
        maxLength(s.getWard(), 100, "Phường / xã");
        maxLength(s.getDistrict(), 100, "Quận / huyện");
        maxLength(s.getProvince(), 100, "Tỉnh / thành");
        maxLength(s.getNote(), 500, "Ghi chú");
    }

    private static void maxLength(String value, int max, String label) {
        if (value != null && value.length() > max) {
            throw ApiException.badRequest(label + " quá dài (tối đa " + max + " ký tự)");
        }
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

    public Page<Order> getAllOrders(String status, String paymentStatus, String search, String sortField, String orderDir, int page, int limit) {
        Page<Order> result = orderStore.search(status, paymentStatus, search, sortField, orderDir, page, limit);

        result.forEach(this::populateUserObj);
        return result;
    }

    @Transactional
    public Order updateOrderStatus(String id, String orderStatus, String paymentStatus) {
        return updateOrderStatus(id, orderStatus, paymentStatus, "admin");
    }

    /**
     * Admin đổi trạng thái đơn / thanh toán theo máy trạng thái (A4): chỉ đi tiến từng bước, hủy trước khi hoàn tất,
     * không quay ngược. Mỗi lần đổi ghi lịch sử (A3) kèm người đổi. Gửi lại đúng trạng thái hiện tại → không đổi gì.
     */
    @Transactional
    public Order updateOrderStatus(String id, String orderStatus, String paymentStatus, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (orderStatus == null && paymentStatus == null) {
            throw ApiException.badRequest("Thiếu trạng thái cần cập nhật");
        }

        String previousStatus = order.getOrderStatus();
        String previousPayment = order.getPaymentStatus();
        boolean statusChanges = orderStatus != null && OrderStateMachine.checkOrder(previousStatus, orderStatus);
        boolean paymentChanges = paymentStatus != null && OrderStateMachine.checkPayment(previousPayment, paymentStatus);
        if (!statusChanges && !paymentChanges) {
            populateUserObj(order);
            return order; // không có gì thay đổi → không ghi lịch sử, không gửi email
        }

        // Ràng buộc giữa trạng thái đơn và thanh toán (trạng thái SAU khi đổi)
        String nextStatus = statusChanges ? orderStatus : previousStatus;
        String nextPayment = paymentChanges ? paymentStatus : previousPayment;
        if (paymentChanges && "paid".equals(paymentStatus) && "cancelled".equals(nextStatus)) {
            throw ApiException.badRequest("Đơn đã hủy, không thể ghi nhận đã thanh toán");
        }
        if (statusChanges && ("shipping".equals(orderStatus) || "completed".equals(orderStatus))
                && "bank_transfer".equals(order.getPaymentMethod()) && !"paid".equals(nextPayment)) {
            throw ApiException.badRequest("Đơn chuyển khoản chưa nhận được tiền, chưa thể giao hàng");
        }
        if (statusChanges && "cancelled".equals(orderStatus) && "paid".equals(nextPayment)) {
            // Không để đơn "đã hủy" mà vẫn "đã thanh toán" (không ai biết phải hoàn tiền): hủy kèm hoàn tiền
            throw ApiException.badRequest("Đơn đã thanh toán: hãy hoàn tiền cho khách và chọn \"Đã hoàn tiền\" khi hủy đơn");
        }

        if (statusChanges) order.setOrderStatus(orderStatus);
        if (paymentChanges) order.setPaymentStatus(paymentStatus);
        String note = "Admin cập nhật trạng thái";

        // Trả hàng: đơn đã giao xong được hoàn tiền → hàng về lại kho
        if (paymentChanges && "refunded".equals(paymentStatus) && "completed".equals(nextStatus)) {
            note = "Khách trả hàng, đã hoàn tiền, nhập lại kho";
            restoreStock(order, InventoryMovementReason.RETURN_RESTOCK, actor, note);
        }

        if (statusChanges && "completed".equals(orderStatus)) {
            order.setDeliveredAt(Instant.now());
            note = "Giao hàng thành công";
            // C3: COD giao thành công = đã thu tiền (trừ khi admin chỉ định trạng thái thanh toán khác)
            if (paymentStatus == null && "cod".equals(order.getPaymentMethod()) && "pending".equals(order.getPaymentStatus())) {
                order.setPaymentStatus("paid");
                note = "Giao hàng thành công, đã thu tiền COD";
            }
        }

        if (statusChanges && "cancelled".equals(orderStatus)) {
            order.setCancelledAt(Instant.now());
            // Hủy khi đang giao = giao không thành công (hàng quay về kho); còn lại là hủy trước khi giao
            boolean deliveryFailed = "shipping".equals(previousStatus);
            note = deliveryFailed ? "Giao hàng không thành công, hàng về kho" : "Admin hủy đơn";
            if (order.getCancelledReason() == null || order.getCancelledReason().isBlank()) order.setCancelledReason(note);
            restoreStock(order, deliveryFailed ? InventoryMovementReason.DELIVERY_FAILED : InventoryMovementReason.ORDER_CANCELLED,
                    actor, note);
            // E3: chỉ hoàn lượt khi hủy TRƯỚC khi giao (chờ xác nhận / đã xác nhận)
            if (!deliveryFailed) {
                couponService.releaseForOrder(order.getId());
            }
        }

        Order saved = orderStore.update(order, actor, note);

        // Báo khách khi đơn được xác nhận / đang giao / giao thành công / bị hủy (qua outbox, gửi sau khi lưu xong)
        if (statusChanges && OrderNotifier.NOTIFIED_STATUSES.contains(orderStatus)) {
            notifier.statusChanged(saved.getId());
        }

        return saved;
    }

    /** Tên miền được phép cho link tra cứu vận chuyển (SPX và tên miền con) — link này được gửi cho khách qua email. */
    static final java.util.Set<String> TRACKING_HOSTS = java.util.Set.of("spx.vn");
    private static final java.util.regex.Pattern TRACKING_NUMBER = java.util.regex.Pattern.compile("^[A-Z0-9-]{4,40}$");
    /** Trạng thái được gắn link tra cứu: đã xác nhận (vừa tạo vận đơn trên SPX), đang giao, đã giao (sửa lại link). */
    private static final java.util.Set<String> TRACKING_STATUSES = java.util.Set.of("confirmed", "shipping", "completed");

    /**
     * Admin gắn link tra cứu SPX (và mã vận đơn, tùy chọn) vào đơn sau khi tạo vận đơn trên SPX. Để trống link = gỡ link.
     * {@code notify}: đơn "Đã xác nhận" → chuyển sang "Đang giao" (khách nhận email kèm link); đơn "Đang giao" → gửi lại
     * email "Đang giao" có link mới. Đơn đã giao không gửi email.
     */
    @Transactional
    public Order updateTracking(String id, String trackingUrl, String trackingNumber, boolean notify, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        String status = order.getOrderStatus();
        if (!TRACKING_STATUSES.contains(status)) {
            throw ApiException.badRequest("Chỉ gắn link vận chuyển cho đơn đã xác nhận, đang giao hoặc đã giao (đơn đang \""
                    + OrderStateMachine.label(status) + "\")");
        }
        String url = normalizeTrackingUrl(trackingUrl);
        String number = trackingNumber == null || trackingNumber.isBlank() ? null : trackingNumber.trim().toUpperCase();
        if (number != null && !TRACKING_NUMBER.matcher(number).matches()) {
            throw ApiException.badRequest("Mã vận đơn chỉ gồm chữ, số, dấu gạch ngang (4–40 ký tự)");
        }
        if (url == null && number != null) throw ApiException.badRequest("Vui lòng nhập link tra cứu vận chuyển");
        if (url == null && notify) throw ApiException.badRequest("Chưa có link tra cứu để gửi cho khách");

        boolean changed = !java.util.Objects.equals(url, order.getTrackingUrl())
                || !java.util.Objects.equals(number, order.getTrackingNumber());
        order.setTrackingUrl(url);
        order.setTrackingNumber(number);
        Order saved = changed
                ? orderStore.update(order, actor, url == null ? "Gỡ link vận chuyển" : "Cập nhật link vận chuyển SPX")
                : order;

        if (notify) {
            if ("confirmed".equals(status)) {
                // Đã giao cho SPX → "Đang giao": cùng kiểm tra + lịch sử + email như đổi trạng thái thường
                return updateOrderStatus(id, "shipping", null, actor);
            }
            if ("shipping".equals(status)) notifier.statusChanged(saved.getId());
        }
        populateUserObj(saved);
        return saved;
    }

    /** Link tra cứu: https, đúng tên miền SPX, không chứa thông tin đăng nhập; trống → null. */
    static String normalizeTrackingUrl(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String s = raw.trim();
        if (s.length() > 500) throw ApiException.badRequest("Link tra cứu quá dài (tối đa 500 ký tự)");
        java.net.URI uri;
        try {
            uri = new java.net.URI(s);
        } catch (java.net.URISyntaxException e) {
            throw ApiException.badRequest("Link tra cứu không hợp lệ");
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
        boolean allowedHost = TRACKING_HOSTS.stream().anyMatch(h -> host.equals(h) || host.endsWith("." + h));
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getUserInfo() != null || !allowedHost) {
            throw ApiException.badRequest("Link tra cứu phải là link https của SPX (spx.vn)");
        }
        return s;
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo) {
        return updateOrderShippingInfo(id, newShippingInfo, "admin");
    }

    @Transactional
    public Order updateOrderShippingInfo(String id, ShippingInfo newShippingInfo, String actor) {
        Order order = orderStore.findByIdForUpdate(id)
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        if (!OrderStateMachine.canEditShipping(order.getOrderStatus())) {
            throw ApiException.badRequest("Đơn đang ở trạng thái \"" + OrderStateMachine.label(order.getOrderStatus())
                    + "\", không sửa được thông tin giao hàng (chỉ sửa khi chưa giao)");
        }
        if (newShippingInfo == null) throw ApiException.badRequest("Thiếu thông tin giao hàng");

        ShippingInfo currentShippingInfo = order.getShippingInfo();
        if (currentShippingInfo == null) {
            currentShippingInfo = new ShippingInfo();
        }

        // Update fields if provided
        if (newShippingInfo.getFullName() != null) currentShippingInfo.setFullName(newShippingInfo.getFullName());
        if (newShippingInfo.getEmail() != null) currentShippingInfo.setEmail(newShippingInfo.getEmail());
        if (newShippingInfo.getPhone() != null) currentShippingInfo.setPhone(newShippingInfo.getPhone());
        if (newShippingInfo.getStreet() != null) currentShippingInfo.setStreet(newShippingInfo.getStreet());
        if (newShippingInfo.getWard() != null) currentShippingInfo.setWard(newShippingInfo.getWard());
        if (newShippingInfo.getDistrict() != null) currentShippingInfo.setDistrict(newShippingInfo.getDistrict());
        if (newShippingInfo.getProvince() != null) currentShippingInfo.setProvince(newShippingInfo.getProvince());
        if (newShippingInfo.getNote() != null) currentShippingInfo.setNote(newShippingInfo.getNote());

        order.setShippingInfo(currentShippingInfo);

        for (String required : new String[]{currentShippingInfo.getFullName(), currentShippingInfo.getPhone(), currentShippingInfo.getStreet()}) {
            if (required == null || required.isBlank()) {
                throw ApiException.badRequest("Họ tên, số điện thoại và địa chỉ người nhận không được để trống");
            }
        }
        validateShipping(currentShippingInfo);

        return orderStore.update(order, actor, "Admin sửa thông tin giao hàng");
    }

    /** Hoàn kho ở PostgreSQL cho mọi món của đơn (gộp cùng sản phẩm + size), ghi sổ kho kèm lý do; sản phẩm đã xóa thì bỏ qua. */
    private void restoreStock(Order order, InventoryMovementReason reason, String actor, String note) {
        Map<String, Integer> qty = new java.util.TreeMap<>(); // cùng thứ tự khóa với lúc trừ kho → không deadlock
        for (OrderItem item : order.getItems()) {
            if (item.getProduct() == null || item.getSize() == null || item.getQty() == null) continue;
            qty.merge(item.getProduct() + "|" + item.getSize().trim().toUpperCase(), item.getQty(), Integer::sum);
        }
        for (Map.Entry<String, Integer> e : qty.entrySet()) {
            String[] key = e.getKey().split("\\|", 2);
            inventory.releaseStock(key[0], key[1], e.getValue(), order.getId(), actor, reason, note);
        }
    }
    
    private void populateUserObj(Order order) {
        if (order.getUser() != null) {
            accounts.findById(order.getUser()).ifPresent(u -> {
                Order.UserDto dto = new Order.UserDto();
                dto.setId(u.getId());
                dto.setName(u.getName());
                dto.setEmail(u.getEmail());
                order.setUserObj(dto);
            });
        }
    }

    /** Tiền hiển thị kiểu Việt Nam: 390.000đ. */
    static String formatCurrency(Double amount) {
        if (amount == null) return "0đ";
        java.text.NumberFormat format = java.text.NumberFormat.getInstance(new java.util.Locale("vi", "VN"));
        return format.format(amount) + "đ";
    }

    /** Mã đơn 8 ký tự cuối của id, viết hoa — giống mã hiển thị trên website và dùng để tra cứu đơn. */
    static String getShortId(String id) {
        return OrderNotifier.shortId(id);
    }
}
