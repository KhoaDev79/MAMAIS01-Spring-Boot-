package com.mamais01.backend.service;

import com.mamais01.backend.coupon.service.CouponService;
import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import com.mamais01.backend.model.User;
import com.mamais01.backend.order.service.OrderStore;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Đặt hàng có chống tạo trùng (A1). Trình duyệt gửi header {@code Idempotency-Key} (1 khóa ngẫu nhiên cho mỗi lần
 * đặt): bấm "Đặt hàng" 2 lần, mạng chập chờn gửi lại, hay 2 tab cùng gửi → chỉ tạo 1 đơn, các lần sau nhận lại đúng
 * đơn đó (không trừ kho / dùng mã / gửi email lần 2). Khóa hết hạn sau 24 giờ.
 *
 * <ul>
 *   <li>Khóa chỉ được "tiêu" khi đặt hàng THÀNH CÔNG (lưu cùng giao dịch với đơn): lần đặt bị từ chối (hết hàng,
 *       giá đổi...) thì khách sửa giỏ rồi gửi lại với cùng khóa vẫn được.</li>
 *   <li>Khóa gắn với người đặt + nội dung đơn: người khác dùng lại khóa, hoặc cùng khóa mà nội dung khác → 422.</li>
 *   <li>Không gửi khóa (client cũ, công cụ khác) → đặt hàng như trước.</li>
 * </ul>
 */
@Service
public class OrderPlacementService {

    static final Duration KEY_TTL = Duration.ofHours(24);
    private static final Pattern KEY_FORMAT = Pattern.compile("[A-Za-z0-9_-]{16,128}");

    /** Kết quả đặt hàng: đơn + có phải là trả lại đơn đã tạo trước đó (gửi trùng) hay không. */
    public record Placed(Order order, boolean replayed) {
    }

    private final OrderService orders;
    private final OrderStore store;
    private final TransactionTemplate tx;

    public OrderPlacementService(OrderService orders, OrderStore store, PlatformTransactionManager txManager) {
        this.orders = orders;
        this.store = store;
        this.tx = new TransactionTemplate(txManager);
    }

    public Placed place(Order request, User currentUser, String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            return new Placed(orders.createOrder(request, currentUser), false);
        }
        String key = idempotencyKey.trim();
        if (!KEY_FORMAT.matcher(key).matches()) {
            throw ApiException.badRequest("Idempotency-Key không hợp lệ (16–128 ký tự chữ, số, '-' hoặc '_')");
        }
        String owner = owner(request, currentUser);
        String fingerprint = fingerprint(request);

        Optional<Placed> earlier = replay(key, owner, fingerprint, currentUser);
        if (earlier.isPresent()) return earlier.get();

        try {
            Order created = tx.execute(status -> {
                store.reserveIdempotencyKey(key, owner, fingerprint, KEY_TTL); // giữ khóa TRƯỚC khi giành mã / trừ kho
                Order o = orders.createOrder(request, currentUser);
                store.attachIdempotencyKey(key, o.getId());
                return o;
            });
            return new Placed(created, false);
        } catch (DataIntegrityViolationException race) {
            // Request song song cùng khóa đã tạo đơn trước → giao dịch này đã hoàn lại toàn bộ; trả đơn của request kia
            return replay(key, owner, fingerprint, currentUser).orElseThrow(() -> race);
        }
    }

    private Optional<Placed> replay(String key, String owner, String fingerprint, User currentUser) {
        return store.findIdempotencyKey(key).map(hit -> {
            if (!hit.owner().equals(owner)) {
                throw new ApiException("Idempotency-Key đã được dùng cho một đơn hàng khác", HttpStatus.UNPROCESSABLE_ENTITY);
            }
            if (!hit.requestHash().equals(fingerprint)) {
                throw new ApiException("Idempotency-Key đã được dùng cho đơn có nội dung khác. Vui lòng tải lại trang rồi đặt hàng",
                        HttpStatus.UNPROCESSABLE_ENTITY);
            }
            Order order = store.findById(hit.orderId()).orElseThrow(() -> ApiException.notFound("Order not found"));
            return new Placed(order, true);
        });
    }

    /** Người đặt: tài khoản, hoặc SĐT nhận hàng (chuẩn hóa) với khách vãng lai. */
    static String owner(Order request, User currentUser) {
        if (currentUser != null) return currentUser.getId();
        String phone = request.getShippingInfo() == null ? null : CouponService.normalizePhone(request.getShippingInfo().getPhone());
        return "guest:" + (phone == null ? "unknown" : phone);
    }

    /** SHA-256 nội dung đơn theo đúng thứ tự khách gửi (món, size, SL, giá, mã giảm giá, thanh toán, người nhận). */
    static String fingerprint(Order r) {
        StringBuilder sb = new StringBuilder();
        List<OrderItem> items = r.getItems() == null ? List.of() : r.getItems();
        for (OrderItem i : items) {
            if (i == null) continue;
            sb.append(i.getProduct()).append('|').append(norm(i.getSize())).append('|').append(i.getQty()).append('|')
                    .append(i.getPrice() == null ? "" : java.math.BigDecimal.valueOf(i.getPrice()).stripTrailingZeros().toPlainString())
                    .append('\n');
        }
        ShippingInfo s = r.getShippingInfo() == null ? new ShippingInfo() : r.getShippingInfo();
        sb.append("coupon=").append(norm(r.getCouponCode())).append('\n')
                .append("pay=").append(Objects.toString(r.getPaymentMethod(), "")).append('\n')
                .append("ship=").append(String.join("|", Objects.toString(s.getFullName(), ""), Objects.toString(s.getPhone(), ""),
                        Objects.toString(s.getStreet(), ""), Objects.toString(s.getWard(), ""), Objects.toString(s.getDistrict(), ""),
                        Objects.toString(s.getProvince(), ""), Objects.toString(s.getEmail(), "").trim().toLowerCase(),
                        Objects.toString(s.getNote(), "")));
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(sb.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String norm(String s) {
        return s == null ? "" : s.trim().toUpperCase();
    }
}
