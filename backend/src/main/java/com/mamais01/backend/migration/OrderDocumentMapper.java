package com.mamais01.backend.migration;

import com.mamais01.backend.order.dto.OrderImportRecord;
import org.bson.Document;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Đọc 1 document {@code orders} của MongoDB thành {@link OrderImportRecord}.
 * Dữ liệu cũ không đồng nhất (user khi ObjectId khi chuỗi, tiền khi Double khi Integer) → chuẩn hóa ở đây.
 * Dữ liệu sai (thiếu món, số lượng ≤ 0, trạng thái lạ, tiền âm) → báo lỗi rõ ràng, KHÔNG tự sửa tiền.
 */
final class OrderDocumentMapper {

    private static final Set<String> ORDER_STATUS = Set.of("pending", "confirmed", "shipping", "completed", "cancelled");
    private static final Set<String> PAYMENT_STATUS = Set.of("pending", "paid", "failed", "refunded");
    private static final Set<String> PAYMENT_METHOD = Set.of("cod", "bank_transfer", "momo");

    private OrderDocumentMapper() {
    }

    /**
     * @param categoryByProduct danh mục hiện tại của sản phẩm (id → category) để chụp vào món; sản phẩm đã xóa → null
     */
    static OrderImportRecord map(Document d, Map<String, String> categoryByProduct) {
        String id = UserDocumentMapper.idOf(d.get("_id"));
        String userId = UserDocumentMapper.idOf(d.get("user"));
        boolean guest = userId == null || Boolean.TRUE.equals(d.getBoolean("isGuest"));

        String orderStatus = code(d.getString("orderStatus"), "pending", ORDER_STATUS, "trạng thái đơn");
        String paymentStatus = code(d.getString("paymentStatus"), "pending", PAYMENT_STATUS, "trạng thái thanh toán");
        String paymentMethod = code(d.getString("paymentMethod"), "cod", PAYMENT_METHOD, "phương thức thanh toán");

        List<OrderImportRecord.Item> items = new ArrayList<>();
        for (Document it : d.getList("items", Document.class, List.of())) {
            String productId = UserDocumentMapper.idOf(it.get("product"));
            int qty = it.get("qty") instanceof Number n ? n.intValue() : 0;
            if (productId == null) throw new IllegalArgumentException("món thiếu mã sản phẩm");
            if (qty <= 0) throw new IllegalArgumentException("món có số lượng không hợp lệ: " + qty);
            BigDecimal price = CouponDocumentMapper.money(it.get("price"));
            if (price == null || price.signum() < 0) throw new IllegalArgumentException("món có giá không hợp lệ");
            String name = it.getString("name");
            items.add(new OrderImportRecord.Item(productId, name == null || name.isBlank() ? "(không tên)" : name,
                    it.getString("image"), categoryByProduct.get(productId), price, upper(it.getString("size")),
                    blankToNull(it.getString("color")), blankToNull(it.getString("colorName")), qty));
        }
        if (items.isEmpty()) throw new IllegalArgumentException("đơn không có món nào");

        Document ship = d.get("shippingInfo", Document.class);
        if (ship == null) ship = new Document();

        Instant createdAt = toInstant(d.get("createdAt"));
        Instant updatedAt = toInstant(d.get("updatedAt"));
        if (createdAt == null) createdAt = updatedAt != null ? updatedAt : Instant.EPOCH;
        if (updatedAt == null) updatedAt = createdAt;

        return new OrderImportRecord(id, userId, guest,
                // Địa chỉ giao: GIỮ NGUYÊN như nguồn (chỉ cắt khoảng trắng) — "" vẫn là "", thiếu vẫn là null → JSON API không đổi
                trimmed(ship.getString("fullName")), trimmed(ship.getString("email")), trimmed(ship.getString("phone")),
                trimmed(ship.getString("street")), trimmed(ship.getString("ward")), trimmed(ship.getString("district")),
                trimmed(ship.getString("province")), trimmed(ship.getString("note")),
                paymentMethod, paymentStatus, orderStatus,
                d.getString("couponCode") == null ? "" : d.getString("couponCode").trim().toUpperCase(),
                nonNegative(d.get("discountAmount"), "tiền giảm"), nonNegative(d.get("itemsPrice"), "tiền hàng"),
                nonNegative(d.get("shippingPrice"), "phí ship"), nonNegative(d.get("totalPrice"), "tổng tiền"),
                toInstant(d.get("cancelledAt")), d.getString("cancelledReason"), toInstant(d.get("deliveredAt")),
                createdAt, updatedAt, items);
    }

    private static String code(String value, String fallback, Set<String> allowed, String label) {
        if (value == null || value.isBlank()) return fallback;
        String v = value.trim().toLowerCase();
        if (!allowed.contains(v)) throw new IllegalArgumentException(label + " không hợp lệ: " + value);
        return v;
    }

    private static BigDecimal nonNegative(Object v, String label) {
        BigDecimal b = CouponDocumentMapper.money(v);
        if (b == null) return BigDecimal.ZERO.setScale(2);
        if (b.signum() < 0) throw new IllegalArgumentException(label + " âm: " + b);
        return b;
    }

    private static String upper(String s) {
        return s == null || s.isBlank() ? null : s.trim().toUpperCase();
    }

    private static String trimmed(String s) {
        return s == null ? null : s.trim();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static Instant toInstant(Object v) {
        return v instanceof Date date ? date.toInstant() : null;
    }
}
