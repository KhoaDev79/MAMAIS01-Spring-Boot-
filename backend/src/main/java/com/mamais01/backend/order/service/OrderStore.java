package com.mamais01.backend.order.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.order.entity.OrderEntity;
import com.mamais01.backend.order.entity.OrderItemEntity;
import com.mamais01.backend.order.entity.OrderStatus;
import com.mamais01.backend.order.entity.OrderStatusHistoryEntity;
import com.mamais01.backend.order.entity.PaymentEntity;
import com.mamais01.backend.order.entity.PaymentMethod;
import com.mamais01.backend.order.entity.PaymentStatus;
import com.mamais01.backend.order.repository.OrderJpaRepository;
import com.mamais01.backend.order.repository.OrderStatusHistoryRepository;
import com.mamais01.backend.order.repository.PaymentRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Lưu / đọc đơn hàng ở PostgreSQL (nguồn gốc từ task 5.3) cho {@code OrderService}.
 *
 * <p>Trả về đúng model {@link Order} cũ → JSON của API giữ nguyên (contract). Mỗi lần tạo / đổi trạng thái ghi thêm
 * lịch sử ({@code order_status_history}) và giữ bản ghi thanh toán ({@code payments}) khớp với đơn. Ghi tham gia giao dịch
 * của người gọi: đặt hàng = lượt mã + trừ kho + lưu đơn trong CÙNG 1 giao dịch PostgreSQL.</p>
 */
@Service
public class OrderStore {

    /** Trường admin được sắp xếp (tên trong JSON → thuộc tính entity); trường lạ → mặc định ngày tạo. */
    private static final Map<String, String> SORTABLE = Map.of(
            "createdAt", "createdAt", "updatedAt", "updatedAt", "totalPrice", "totalPrice",
            "orderStatus", "orderStatus", "paymentStatus", "paymentStatus", "deliveredAt", "deliveredAt");

    private final OrderJpaRepository orders;
    private final OrderStatusHistoryRepository history;
    private final PaymentRepository payments;
    private final OrderNumberGenerator numbers;
    private final InventoryService inventory;
    private final com.mamais01.backend.order.repository.IdempotencyKeyRepository keys;

    public OrderStore(OrderJpaRepository orders, OrderStatusHistoryRepository history, PaymentRepository payments,
                      OrderNumberGenerator numbers, InventoryService inventory,
                      com.mamais01.backend.order.repository.IdempotencyKeyRepository keys) {
        this.orders = orders;
        this.history = history;
        this.payments = payments;
        this.numbers = numbers;
        this.inventory = inventory;
        this.keys = keys;
    }

    // ------------------------------------------------------------------ chống tạo đơn trùng (A1)

    /** Khóa đã dùng (còn hạn, đã gắn đơn): đơn nào, của ai, nội dung gì. */
    public record IdempotencyHit(String orderId, String owner, String requestHash) {
    }

    @Transactional(readOnly = true)
    public Optional<IdempotencyHit> findIdempotencyKey(String key) {
        return keys.findById(key)
                .filter(k -> k.getOrderId() != null && k.getExpiresAt().isAfter(Instant.now()))
                .map(k -> new IdempotencyHit(k.getOrderId(), k.getOwner(), k.getRequestHash()));
    }

    /**
     * Giữ khóa NGAY ĐẦU giao dịch đặt hàng (trước khi giành mã / trừ kho). 2 request cùng khóa chạy song song:
     * request sau bị CSDL giữ lại ở lệnh INSERT tới khi request trước xong → trùng khóa chính → toàn bộ giao dịch của
     * nó hoàn lại (không trừ kho / không dùng mã lần 2), tầng service trả đơn của request trước.
     */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void reserveIdempotencyKey(String key, String owner, String requestHash, java.time.Duration ttl) {
        keys.deleteIfExpired(key, Instant.now());
        keys.saveAndFlush(new com.mamais01.backend.order.entity.IdempotencyKeyEntity(key, owner, requestHash, Instant.now().plus(ttl)));
    }

    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public void attachIdempotencyKey(String key, String orderId) {
        keys.findById(key).orElseThrow().setOrderId(orderId);
        keys.flush();
    }

    /** Dọn khóa hết hạn mỗi ngày lúc 03:30 giờ VN. */
    @org.springframework.scheduling.annotation.Scheduled(cron = "0 30 3 * * *", zone = "Asia/Ho_Chi_Minh")
    @Transactional
    public int purgeExpiredIdempotencyKeys() {
        int removed = keys.deleteExpired(Instant.now());
        if (removed > 0) org.slf4j.LoggerFactory.getLogger(OrderStore.class).info("Đã dọn {} khóa chống trùng hết hạn", removed);
        return removed;
    }

    // ------------------------------------------------------------------ ghi

    /**
     * Lưu đơn mới: cấp mã đơn dễ đọc, chụp danh mục / SKU / biến thể lúc mua, ghi lịch sử "Đặt hàng" và 1 lần thanh toán
     * chờ thu. Bắt buộc chạy trong giao dịch của người gọi (để rollback cùng lượt mã + trừ kho).
     */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Order create(Order order, Map<String, String> categoryByProduct, String actor) {
        OrderEntity e = new OrderEntity();
        e.setId(order.getId());
        e.setOrderNumber(numbers.next());
        e.setUserId(order.getUser());
        e.setGuest(order.isGuest());
        applyShipping(e, order.getShippingInfo());
        e.setPaymentMethod(paymentMethod(order.getPaymentMethod()));
        e.setPaymentStatus(PaymentStatus.PENDING);
        e.setOrderStatus(OrderStatus.PENDING);
        e.setCouponCode(order.getCouponCode() == null ? "" : order.getCouponCode());
        e.setDiscountAmount(money(order.getDiscountAmount()));
        e.setMemberTier(order.getMemberTier());
        e.setMemberDiscount(money(order.getMemberDiscount()));
        e.setItemsPrice(money(order.getItemsPrice()));
        e.setShippingPrice(money(order.getShippingPrice()));
        e.setTotalPrice(money(order.getTotalPrice()));
        for (OrderItem it : order.getItems()) {
            e.addItem(toEntity(it, categoryByProduct.get(it.getProduct())));
        }
        orders.saveAndFlush(e);

        history.save(new OrderStatusHistoryEntity(e.getId(), null, OrderStatus.PENDING, null, PaymentStatus.PENDING,
                actor, "Đặt hàng"));
        payments.save(new PaymentEntity(e.getId(), e.getPaymentMethod(), e.getTotalPrice()));
        return toModel(e);
    }

    /**
     * Ghi thay đổi của đơn đã có: trạng thái đơn / thanh toán, thời điểm hủy / giao, địa chỉ giao. Món hàng và tiền
     * KHÔNG đổi sau khi đặt. Đổi trạng thái → thêm 1 dòng lịch sử (ai đổi, từ → tới) và cập nhật lần thanh toán.
     */
    @Transactional
    public Order update(Order order, String actor, String note) {
        OrderEntity e = orders.findWithItemsById(order.getId())
                .orElseThrow(() -> ApiException.notFound("Order not found"));
        OrderStatus fromStatus = e.getOrderStatus();
        PaymentStatus fromPayment = e.getPaymentStatus();
        OrderStatus toStatus = orderStatus(order.getOrderStatus());
        PaymentStatus toPayment = orderPaymentStatus(order.getPaymentStatus());

        e.setOrderStatus(toStatus);
        e.setPaymentStatus(toPayment);
        e.setCancelledAt(millis(order.getCancelledAt()));
        e.setCancelledReason(order.getCancelledReason());
        e.setDeliveredAt(millis(order.getDeliveredAt()));
        // Vận đơn: chỉ ghi khi có (không bao giờ xóa mã đã tạo)
        if (order.getTrackingNumber() != null) {
            e.setCarrier(order.getCarrier());
            e.setTrackingNumber(order.getTrackingNumber());
            e.setShippedAt(millis(order.getShippedAt()));
        }
        applyShipping(e, order.getShippingInfo());
        orders.saveAndFlush(e);

        if (fromStatus != toStatus || fromPayment != toPayment) {
            history.save(new OrderStatusHistoryEntity(e.getId(), fromStatus, toStatus, fromPayment, toPayment, actor, note));
            syncPayment(e);
        }
        return toModel(e);
    }

    /** Lần thanh toán mới nhất đi theo đơn: đã thu / hoàn / lỗi theo đơn; đơn hủy khi chưa thu → lần thanh toán bị hủy. */
    private void syncPayment(OrderEntity e) {
        List<PaymentEntity> list = payments.findByOrderIdOrderByCreatedAtAsc(e.getId());
        PaymentEntity p = list.isEmpty() ? new PaymentEntity(e.getId(), e.getPaymentMethod(), e.getTotalPrice())
                : list.get(list.size() - 1);
        PaymentStatus target = e.getPaymentStatus() == PaymentStatus.PENDING && e.getOrderStatus() == OrderStatus.CANCELLED
                ? PaymentStatus.CANCELLED : e.getPaymentStatus();
        if (p.getId() != null && p.getStatus() == target) return;
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        if (target == PaymentStatus.PAID && p.getPaidAt() == null) p.setPaidAt(now);
        if (target == PaymentStatus.REFUNDED && p.getRefundedAt() == null) p.setRefundedAt(now);
        p.setStatus(target);
        payments.save(p);
    }

    // ------------------------------------------------------------------ đọc

    /** Đọc đơn KÈM KHÓA dòng tới hết giao dịch — dùng trước mọi thao tác đổi trạng thái / sửa đơn. */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Optional<Order> findByIdForUpdate(String id) {
        if (id == null) return Optional.empty();
        return orders.lockById(id).map(OrderStore::toModel);
    }

    @Transactional(readOnly = true)
    public Optional<Order> findById(String id) {
        if (id == null) return Optional.empty();
        return orders.findWithItemsById(id).map(OrderStore::toModel);
    }

    @Transactional(readOnly = true)
    public Page<Order> findByUser(String userId, String status, int page, int limit) {
        return findByUser(userId, status, null, page, limit);
    }

    /**
     * "Đơn của tôi" (9.3): lọc trạng thái + TÌM theo mã 8 ký tự ("#2D4DFFB3"), mã DH…, hoặc tên sản phẩm có trong đơn.
     * Chỉ đơn của chính khách. Mới nhất trước.
     */
    @Transactional(readOnly = true)
    public Page<Order> findByUser(String userId, String status, String query, int page, int limit) {
        PageRequest pageable = PageRequest.of(page - 1, limit,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        Specification<OrderEntity> spec = (root, q, cb) -> cb.equal(root.get("userId"), userId);
        if (status != null && !status.isEmpty()) {
            Optional<OrderStatus> s = OrderStatus.fromCode(status);
            if (s.isEmpty()) return Page.empty(pageable); // trạng thái lạ → không có đơn nào (như trước)
            spec = spec.and((root, q, cb) -> cb.equal(root.get("orderStatus"), s.get()));
        }
        String text = query == null ? "" : query.trim().replace("#", "").toLowerCase();
        if (!text.isEmpty()) {
            String like = "%" + escapeLike(text) + "%";
            spec = spec.and((root, q, cb) -> {
                var sub = q.subquery(Long.class);
                var item = sub.from(OrderItemEntity.class);
                sub.select(cb.literal(1L)).where(cb.equal(item.get("order"), root), cb.like(cb.lower(item.get("name")), like, '\\'));
                return cb.or(cb.like(cb.lower(root.get("id")), like, '\\'),
                        cb.like(cb.lower(root.get("orderNumber")), like, '\\'),
                        cb.exists(sub));
            });
        }
        return orders.findAll(spec, pageable).map(OrderStore::toModel);
    }

    /** Số đơn của khách theo từng trạng thái (9.3), đủ 5 trạng thái (0 nếu không có). */
    @Transactional(readOnly = true)
    public Map<String, Long> countByStatusForUser(String userId) {
        Map<String, Long> out = new LinkedHashMap<>();
        for (OrderStatus s : OrderStatus.values()) out.put(s.code(), 0L);
        for (Object[] row : orders.countByStatusForUser(userId)) out.put(((OrderStatus) row[0]).code(), (Long) row[1]);
        return out;
    }

    /**
     * Dòng thời gian trạng thái cho khách xem (9.3): mỗi lần ĐỔI TRẠNG THÁI ĐƠN — trạng thái + thời điểm. KHÔNG trả người
     * đổi / ghi chú nội bộ (chỉ dành cho shop).
     */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> statusTimeline(String orderId) {
        List<Map<String, Object>> out = new java.util.ArrayList<>();
        for (OrderStatusHistoryEntity h : history.findByOrderIdOrderByChangedAtAscIdAsc(orderId)) {
            if (h.getFromStatus() == h.getToStatus()) continue; // chỉ đổi trạng thái thanh toán
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("status", h.getToStatus().code());
            m.put("at", h.getChangedAt());
            out.add(m);
        }
        return out;
    }

    /**
     * Danh sách đơn cho admin: lọc trạng thái đơn / thanh toán, sắp xếp theo trường cho phép, và TÌM (lỗi #8 — trước chỉ
     * tìm được theo mã giảm giá) theo: mã đơn 8 ký tự ("#ABCD1234"), mã đơn DH…, SĐT (09… / +84…), tên, email người nhận,
     * mã giảm giá. Tìm kết hợp được với bộ lọc trạng thái.
     */
    @Transactional(readOnly = true)
    public Page<Order> search(String status, String paymentStatus, String query, String sortField, String dir,
                              int page, int limit) {
        Sort.Direction direction = "asc".equalsIgnoreCase(dir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String property = SORTABLE.getOrDefault(sortField == null ? "" : sortField, "createdAt");
        Sort sort = Sort.by(direction, property).and(Sort.by(Sort.Direction.DESC, "id")); // thứ tự ổn định khi trùng
        PageRequest pageable = PageRequest.of(page - 1, limit, sort);

        Specification<OrderEntity> spec = (root, q, cb) -> cb.conjunction();
        String text = query == null ? "" : query.trim().replace("#", "").toLowerCase();
        if (!text.isEmpty()) {
            String like = "%" + escapeLike(text) + "%";
            String digits = text.replaceAll("\\D", "");
            String phone = digits.startsWith("84") && digits.length() >= 11 ? "0" + digits.substring(2) : digits;
            spec = spec.and((root, q, cb) -> {
                List<jakarta.persistence.criteria.Predicate> any = new java.util.ArrayList<>(List.of(
                        cb.like(cb.lower(root.get("id")), like, '\\'),
                        cb.like(cb.lower(root.get("orderNumber")), like, '\\'),
                        cb.like(cb.lower(root.get("shipFullName")), like, '\\'),
                        cb.like(cb.lower(root.get("shipEmail")), like, '\\'),
                        cb.like(cb.lower(root.get("couponCode")), like, '\\')));
                if (phone.length() >= 4) {
                    any.add(cb.like(cb.function("regexp_replace", String.class, root.get("shipPhone"), cb.literal("\\D"),
                            cb.literal(""), cb.literal("g")), "%" + phone.substring(phone.startsWith("0") ? 1 : 0) + "%"));
                }
                return cb.or(any.toArray(jakarta.persistence.criteria.Predicate[]::new));
            });
        }
        if (status != null && !status.isEmpty()) {
            Optional<OrderStatus> s = OrderStatus.fromCode(status);
            if (s.isEmpty()) return Page.empty(pageable);
            spec = spec.and((root, q, cb) -> cb.equal(root.get("orderStatus"), s.get()));
        }
        if (paymentStatus != null && !paymentStatus.isEmpty()) {
            Optional<PaymentStatus> p = PaymentStatus.fromCode(paymentStatus);
            if (p.isEmpty()) return Page.empty(pageable);
            spec = spec.and((root, q, cb) -> cb.equal(root.get("paymentStatus"), p.get()));
        }
        return orders.findAll(spec, pageable).map(OrderStore::toModel);
    }

    /** Tra đơn theo các cách viết SĐT đặt hàng (lọc tiếp theo mã ở tầng service). */
    @Transactional(readOnly = true)
    public List<Order> findByShipPhones(Collection<String> phones) {
        return orders.findByShipPhoneIn(List.copyOf(phones)).stream().map(OrderStore::toModel).toList();
    }

    /** Mã vận đơn đã thuộc về 1 đơn nào chưa (sinh mã ngẫu nhiên thì kiểm tra trùng). */
    @Transactional(readOnly = true)
    public boolean trackingNumberExists(String trackingNumber) {
        return orders.existsByTrackingNumber(trackingNumber);
    }

    // ------------------------------------------------------------------ chuyển đổi

    static Order toModel(OrderEntity e) {
        Order o = toSummaryModel(e);
        o.setItems(new java.util.ArrayList<>(e.getItems().stream().map(OrderStore::toModel).toList()));
        return o;
    }

    private static Order toSummaryModel(OrderEntity e) {
        Order o = new Order();
        o.setId(e.getId());
        o.setOrderNumber(e.getOrderNumber());
        o.setUser(e.getUserId());
        o.setGuest(e.isGuest());
        ShippingInfo s = new ShippingInfo();
        s.setFullName(e.getShipFullName());
        s.setEmail(e.getShipEmail());
        s.setPhone(e.getShipPhone());
        s.setStreet(e.getShipStreet());
        s.setWard(e.getShipWard());
        s.setDistrict(e.getShipDistrict());
        s.setProvince(e.getShipProvince());
        s.setNote(e.getShipNote());
        o.setShippingInfo(s);
        o.setPaymentMethod(e.getPaymentMethod().code());
        o.setPaymentStatus(e.getPaymentStatus().code());
        o.setOrderStatus(e.getOrderStatus().code());
        o.setCouponCode(e.getCouponCode());
        o.setDiscountAmount(toDouble(e.getDiscountAmount()));
        o.setMemberTier(e.getMemberTier());
        o.setMemberDiscount(toDouble(e.getMemberDiscount()));
        o.setItemsPrice(toDouble(e.getItemsPrice()));
        o.setShippingPrice(toDouble(e.getShippingPrice()));
        o.setTotalPrice(toDouble(e.getTotalPrice()));
        o.setCancelledAt(e.getCancelledAt());
        o.setCancelledReason(e.getCancelledReason());
        o.setDeliveredAt(e.getDeliveredAt());
        o.setCarrier(e.getCarrier());
        o.setTrackingNumber(e.getTrackingNumber());
        o.setShippedAt(e.getShippedAt());
        o.setCreatedAt(e.getCreatedAt());
        o.setUpdatedAt(e.getUpdatedAt());
        return o;
    }

    private static OrderItem toModel(OrderItemEntity i) {
        OrderItem m = new OrderItem();
        m.setProduct(i.getProductId());
        m.setName(i.getName());
        m.setImage(i.getImage());
        m.setPrice(toDouble(i.getPrice()));
        m.setSize(i.getSize());
        m.setColor(i.getColor());
        m.setColorName(i.getColorName());
        m.setQty(i.getQty());
        return m;
    }

    private OrderItemEntity toEntity(OrderItem it, String category) {
        OrderItemEntity e = new OrderItemEntity();
        String size = it.getSize() == null ? null : it.getSize().trim().toUpperCase();
        e.setProductId(it.getProduct());
        e.setName(it.getName() == null || it.getName().isBlank() ? "Sản phẩm" : it.getName());
        e.setImage(it.getImage());
        e.setCategory(category);
        e.setPrice(money(it.getPrice()));
        e.setSize(size);
        e.setQty(it.getQty());
        // P3: không dùng màu — giữ null (màu nằm trong tên sản phẩm)
        Optional<ProductVariantEntity> v = size == null ? Optional.empty() : inventory.getVariant(it.getProduct(), size);
        v.ifPresent(x -> {
            e.setVariantId(x.getId());
            e.setSku(x.getSku());
        });
        return e;
    }

    private static void applyShipping(OrderEntity e, ShippingInfo s) {
        if (s == null) return;
        e.setShipFullName(s.getFullName());
        e.setShipEmail(s.getEmail());
        e.setShipPhone(s.getPhone());
        e.setShipStreet(s.getStreet());
        e.setShipWard(s.getWard());
        e.setShipDistrict(s.getDistrict());
        e.setShipProvince(s.getProvince());
        e.setShipNote(s.getNote());
    }

    private static final Set<PaymentStatus> ORDER_PAYMENT_STATUSES =
            Set.of(PaymentStatus.PENDING, PaymentStatus.PAID, PaymentStatus.FAILED, PaymentStatus.REFUNDED);

    private static OrderStatus orderStatus(String code) {
        return OrderStatus.fromCode(code)
                .orElseThrow(() -> ApiException.badRequest("Trạng thái đơn hàng không hợp lệ: " + code));
    }

    private static PaymentStatus orderPaymentStatus(String code) {
        return PaymentStatus.fromCode(code).filter(ORDER_PAYMENT_STATUSES::contains)
                .orElseThrow(() -> ApiException.badRequest("Trạng thái thanh toán không hợp lệ: " + code));
    }

    private static PaymentMethod paymentMethod(String code) {
        if (code == null || code.isBlank()) return PaymentMethod.COD;
        return PaymentMethod.fromCode(code)
                .orElseThrow(() -> ApiException.badRequest("Phương thức thanh toán không hợp lệ: " + code));
    }

    private static BigDecimal money(Double v) {
        return BigDecimal.valueOf(Objects.requireNonNullElse(v, 0.0)).setScale(2, RoundingMode.HALF_UP);
    }

    private static Double toDouble(BigDecimal v) {
        return v == null ? null : v.doubleValue();
    }

    private static Instant millis(Instant t) {
        return t == null ? null : t.truncatedTo(ChronoUnit.MILLIS);
    }

    private static String escapeLike(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
