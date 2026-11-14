package com.mamais01.backend.order.service;

import com.mamais01.backend.inventory.entity.ProductVariantEntity;
import com.mamais01.backend.inventory.service.InventoryService;
import com.mamais01.backend.order.dto.OrderImportRecord;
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
import com.mamais01.backend.user.service.UserAccountService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.Optional;

/**
 * Nhập đơn hàng vào PostgreSQL (chuyển dữ liệu từ MongoDB). Chạy lại an toàn; mặc định KHÔNG ghi đè đơn đã có.
 * Khi tạo: cấp mã đơn theo ngày đặt, gắn biến thể / SKU tồn kho, dựng lịch sử trạng thái (A3) và bản ghi thanh toán (E4)
 * từ dữ liệu sẵn có (người thực hiện: "migration"). Tiền giữ NGUYÊN như nguồn (không tự tính lại).
 */
@Service
public class OrderImportService {

    public enum Result { CREATED, UPDATED, UNCHANGED, KEPT_TARGET }

    static final String ACTOR = "migration";

    private final OrderJpaRepository orders;
    private final OrderStatusHistoryRepository history;
    private final PaymentRepository payments;
    private final OrderNumberGenerator numbers;
    private final UserAccountService accounts;
    private final InventoryService inventory;

    public OrderImportService(OrderJpaRepository orders, OrderStatusHistoryRepository history, PaymentRepository payments,
                              OrderNumberGenerator numbers, UserAccountService accounts, InventoryService inventory) {
        this.orders = orders;
        this.history = history;
        this.payments = payments;
        this.numbers = numbers;
        this.accounts = accounts;
        this.inventory = inventory;
    }

    /** Tài khoản không còn tồn tại ở PostgreSQL → bỏ liên kết (đơn vẫn giữ, như khi xóa tài khoản: ON DELETE SET NULL). */
    @Transactional(readOnly = true)
    public OrderImportRecord resolveUser(OrderImportRecord r) {
        if (r.userId() == null || accounts.findEmailById(r.userId()).isPresent()) return r;
        return withUser(r, null);
    }

    @Transactional
    public Result upsert(OrderImportRecord source, boolean overwriteExisting) {
        OrderImportRecord r = normalize(resolveUser(source));
        Optional<OrderImportRecord> current = export(r.id());
        if (current.isPresent() && current.get().equals(r)) return Result.UNCHANGED;
        if (current.isPresent() && !overwriteExisting) return Result.KEPT_TARGET;

        boolean created = current.isEmpty();
        OrderEntity o = created ? new OrderEntity() : orders.findWithItemsById(r.id()).orElseThrow();
        o.setPreserveTimestamps(true); // giữ đúng thời gian của dữ liệu gốc (bật TRƯỚC mọi lần lưu)
        if (created) {
            o.setId(r.id());
            o.setOrderNumber(numbers.nextFor(r.createdAt()));
        } else {
            o.getItems().clear();               // thay toàn bộ món: xóa trước rồi mới thêm (tránh trùng số dòng)
            orders.saveAndFlush(o);
        }
        apply(o, r);
        for (OrderImportRecord.Item it : r.items()) o.addItem(toEntity(it));
        orders.saveAndFlush(o);

        if (created) {
            writeHistory(r);
            payments.saveAndFlush(payment(r));
        }
        return created ? Result.CREATED : Result.UPDATED;
    }

    /** Đọc lại đơn từ PostgreSQL ở dạng record để đối chiếu với nguồn. */
    @Transactional(readOnly = true)
    public Optional<OrderImportRecord> export(String id) {
        return orders.findWithItemsById(id).map(o -> normalize(new OrderImportRecord(o.getId(), o.getUserId(), o.isGuest(),
                o.getShipFullName(), o.getShipEmail(), o.getShipPhone(), o.getShipStreet(), o.getShipWard(), o.getShipDistrict(),
                o.getShipProvince(), o.getShipNote(), o.getPaymentMethod().code(), o.getPaymentStatus().code(),
                o.getOrderStatus().code(), o.getCouponCode(), o.getDiscountAmount(), o.getItemsPrice(), o.getShippingPrice(),
                o.getTotalPrice(), o.getCancelledAt(), o.getCancelledReason(), o.getDeliveredAt(), o.getCreatedAt(),
                o.getUpdatedAt(), o.getItems().stream().map(i -> new OrderImportRecord.Item(i.getProductId(), i.getName(),
                        i.getImage(), i.getCategory(), i.getPrice(), i.getSize(), i.getColor(), i.getColorName(), i.getQty())).toList())));
    }

    @Transactional(readOnly = true)
    public long count() {
        return orders.count();
    }

    @Transactional(readOnly = true)
    public BigDecimal sumTotal() {
        return orders.findAll().stream().map(OrderEntity::getTotalPrice).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Transactional(readOnly = true)
    public Optional<String> orderNumberOf(String id) {
        return orders.findById(id).map(OrderEntity::getOrderNumber);
    }

    // ------------------------------------------------------------------ hàm phụ

    private void apply(OrderEntity o, OrderImportRecord r) {
        o.setUserId(r.userId());
        o.setGuest(r.guest());
        o.setShipFullName(r.shipFullName());
        o.setShipEmail(r.shipEmail());
        o.setShipPhone(r.shipPhone());
        o.setShipStreet(r.shipStreet());
        o.setShipWard(r.shipWard());
        o.setShipDistrict(r.shipDistrict());
        o.setShipProvince(r.shipProvince());
        o.setShipNote(r.shipNote());
        o.setPaymentMethod(PaymentMethod.fromCode(r.paymentMethod()).orElseThrow());
        o.setPaymentStatus(PaymentStatus.fromCode(r.paymentStatus()).orElseThrow());
        o.setOrderStatus(OrderStatus.fromCode(r.orderStatus()).orElseThrow());
        o.setCouponCode(r.couponCode());
        o.setDiscountAmount(r.discountAmount());
        o.setItemsPrice(r.itemsPrice());
        o.setShippingPrice(r.shippingPrice());
        o.setTotalPrice(r.totalPrice());
        o.setCancelledAt(r.cancelledAt());
        o.setCancelledReason(r.cancelledReason());
        o.setDeliveredAt(r.deliveredAt());
        o.setCreatedAt(r.createdAt());
        o.setUpdatedAt(r.updatedAt());
    }

    private OrderItemEntity toEntity(OrderImportRecord.Item it) {
        OrderItemEntity e = new OrderItemEntity();
        e.setProductId(it.productId());
        e.setName(it.name());
        e.setImage(it.image());
        e.setCategory(it.category());
        e.setPrice(it.price());
        e.setSize(it.size());
        e.setColor(it.color());
        e.setColorName(it.colorName());
        e.setQty(it.qty());
        // Gắn biến thể tồn kho (nếu sản phẩm / size còn) để báo cáo theo SKU; sản phẩm đã xóa → giữ ảnh chụp, không gắn
        Optional<ProductVariantEntity> v = it.size() == null ? Optional.empty() : inventory.getVariant(it.productId(), it.size());
        v.ifPresent(x -> {
            e.setVariantId(x.getId());
            e.setSku(x.getSku());
        });
        return e;
    }

    /** Lịch sử ban đầu: lúc tạo đơn (chờ xác nhận) và trạng thái tại thời điểm chuyển dữ liệu (nếu khác). */
    private void writeHistory(OrderImportRecord r) {
        OrderStatusHistoryEntity created = new OrderStatusHistoryEntity(r.id(), null, OrderStatus.PENDING, null,
                PaymentStatus.PENDING, ACTOR, "Đặt hàng (chuyển từ MongoDB)");
        created.setChangedAt(r.createdAt());
        history.saveAndFlush(created);

        OrderStatus status = OrderStatus.fromCode(r.orderStatus()).orElseThrow();
        PaymentStatus pay = PaymentStatus.fromCode(r.paymentStatus()).orElseThrow();
        if (status != OrderStatus.PENDING || pay != PaymentStatus.PENDING) {
            Instant at = status == OrderStatus.COMPLETED && r.deliveredAt() != null ? r.deliveredAt()
                    : status == OrderStatus.CANCELLED && r.cancelledAt() != null ? r.cancelledAt() : r.updatedAt();
            OrderStatusHistoryEntity current = new OrderStatusHistoryEntity(r.id(), OrderStatus.PENDING, status,
                    PaymentStatus.PENDING, pay, ACTOR, "Trạng thái tại thời điểm chuyển dữ liệu");
            current.setChangedAt(at);
            history.saveAndFlush(current);
        }
    }

    private static PaymentEntity payment(OrderImportRecord r) {
        PaymentEntity p = new PaymentEntity(r.id(), PaymentMethod.fromCode(r.paymentMethod()).orElseThrow(), r.totalPrice());
        PaymentStatus status = PaymentStatus.fromCode(r.paymentStatus()).orElseThrow();
        // Đơn đã hủy mà chưa thu tiền → lần thanh toán bị hủy theo đơn
        if (status == PaymentStatus.PENDING && "cancelled".equals(r.orderStatus())) status = PaymentStatus.CANCELLED;
        p.setStatus(status);
        if (status == PaymentStatus.PAID) p.setPaidAt(r.deliveredAt() != null ? r.deliveredAt() : r.updatedAt());
        p.setCreatedAt(r.createdAt());
        p.setUpdatedAt(r.updatedAt());
        return p;
    }

    /** So sánh cùng độ chính xác: tiền 2 chữ số thập phân, thời gian tới mili giây. */
    public static OrderImportRecord normalize(OrderImportRecord r) {
        return new OrderImportRecord(r.id(), r.userId(), r.guest(), r.shipFullName(), r.shipEmail(), r.shipPhone(), r.shipStreet(),
                r.shipWard(), r.shipDistrict(), r.shipProvince(), r.shipNote(), r.paymentMethod(), r.paymentStatus(), r.orderStatus(),
                r.couponCode() == null ? "" : r.couponCode(), money(r.discountAmount()), money(r.itemsPrice()),
                money(r.shippingPrice()), money(r.totalPrice()), millis(r.cancelledAt()), r.cancelledReason(),
                millis(r.deliveredAt()), millis(r.createdAt()), millis(r.updatedAt()),
                r.items().stream().map(i -> new OrderImportRecord.Item(i.productId(), i.name(), i.image(), i.category(),
                        money(i.price()), i.size(), i.color(), i.colorName(), i.qty())).toList());
    }

    private static OrderImportRecord withUser(OrderImportRecord r, String userId) {
        return new OrderImportRecord(r.id(), userId, r.guest(), r.shipFullName(), r.shipEmail(), r.shipPhone(), r.shipStreet(),
                r.shipWard(), r.shipDistrict(), r.shipProvince(), r.shipNote(), r.paymentMethod(), r.paymentStatus(), r.orderStatus(),
                r.couponCode(), r.discountAmount(), r.itemsPrice(), r.shippingPrice(), r.totalPrice(), r.cancelledAt(),
                r.cancelledReason(), r.deliveredAt(), r.createdAt(), r.updatedAt(), r.items());
    }

    private static BigDecimal money(BigDecimal v) {
        return v == null ? null : v.setScale(2, RoundingMode.HALF_UP);
    }

    private static Instant millis(Instant t) {
        return t == null ? null : t.truncatedTo(ChronoUnit.MILLIS);
    }

    /** Kiểm tra tổng tiền của 1 đơn có khớp công thức tiền hàng + ship − giảm (chỉ để báo cáo, không sửa). */
    public static boolean totalConsistent(OrderImportRecord r) {
        BigDecimal expected = r.itemsPrice().add(r.shippingPrice()).subtract(r.discountAmount());
        return Objects.equals(money(expected), money(r.totalPrice()));
    }

    /** Kiểm tra tiền hàng có khớp tổng các món (chỉ để báo cáo, không sửa). */
    public static boolean itemsConsistent(OrderImportRecord r) {
        BigDecimal sum = r.items().stream().map(i -> i.price().multiply(BigDecimal.valueOf(i.qty())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return Objects.equals(money(sum), money(r.itemsPrice()));
    }

}
