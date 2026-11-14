package com.mamais01.backend.order.service;

import com.mamais01.backend.exception.ApiException;

import java.util.Map;
import java.util.Set;

/**
 * Quy tắc đổi trạng thái đơn (A4) và thanh toán — 1 nơi duy nhất.
 *
 * <pre>
 *   pending ──► confirmed ──► shipping ──► completed
 *      │            │             │
 *      └────────────┴─────────────┴──► cancelled   (hủy khi đang giao = giao hàng thất bại)
 * </pre>
 * Chỉ đi tiến TỪNG BƯỚC (không nhảy cóc: chưa giao thì không hoàn tất được), không quay ngược,
 * hoàn tất / đã hủy là trạng thái cuối.
 *
 * <p>Thanh toán: chờ thu → đã thu / thất bại; thất bại → chờ thu (thử lại) / đã thu; đã thu → đã hoàn tiền.</p>
 */
public final class OrderStateMachine {

    private static final Map<String, Set<String>> ORDER = Map.of(
            "pending", Set.of("confirmed", "cancelled"),
            "confirmed", Set.of("shipping", "cancelled"),
            "shipping", Set.of("completed", "cancelled"),
            "completed", Set.of(),
            "cancelled", Set.of());

    private static final Map<String, Set<String>> PAYMENT = Map.of(
            "pending", Set.of("paid", "failed"),
            "failed", Set.of("pending", "paid"),
            "paid", Set.of("refunded"),
            "refunded", Set.of());

    private static final Map<String, String> ORDER_LABEL = Map.of(
            "pending", "Chờ xác nhận", "confirmed", "Đã xác nhận", "shipping", "Đang giao",
            "completed", "Hoàn tất", "cancelled", "Đã hủy");

    private static final Map<String, String> PAYMENT_LABEL = Map.of(
            "pending", "Chờ thanh toán", "paid", "Đã thanh toán", "failed", "Thanh toán thất bại", "refunded", "Đã hoàn tiền");

    private OrderStateMachine() {
    }

    public static boolean isOrderStatus(String s) {
        return s != null && ORDER.containsKey(s);
    }

    /** Kiểm tra chuyển trạng thái đơn; cùng trạng thái → không đổi gì (trả false). Sai quy tắc → 400 kèm lý do. */
    public static boolean checkOrder(String from, String to) {
        if (!isOrderStatus(to)) throw ApiException.badRequest("Trạng thái đơn hàng không hợp lệ: " + to);
        if (to.equals(from)) return false;
        if (ORDER.getOrDefault(from, Set.of()).contains(to)) return true;
        String reason = "completed".equals(from) || "cancelled".equals(from)
                ? ("completed".equals(from) ? "đơn đã hoàn tất" : "đơn đã bị hủy") + ", không đổi được nữa"
                : order(to) < order(from) ? "không được quay lại trạng thái trước"
                : "phải chuyển lần lượt từng bước (tiếp theo: " + label(next(from)) + ")";
        throw ApiException.badRequest("Không thể chuyển đơn từ \"" + label(from) + "\" sang \"" + label(to) + "\": " + reason);
    }

    /** Kiểm tra chuyển trạng thái thanh toán; cùng trạng thái → false. */
    public static boolean checkPayment(String from, String to) {
        if (to == null || !PAYMENT.containsKey(to)) throw ApiException.badRequest("Trạng thái thanh toán không hợp lệ: " + to);
        if (to.equals(from)) return false;
        if (PAYMENT.getOrDefault(from, Set.of()).contains(to)) return true;
        throw ApiException.badRequest("Không thể chuyển thanh toán từ \"" + PAYMENT_LABEL.getOrDefault(from, from)
                + "\" sang \"" + PAYMENT_LABEL.get(to) + "\"");
    }

    /** Admin chỉ sửa địa chỉ giao khi hàng chưa rời kho. */
    public static boolean canEditShipping(String status) {
        return "pending".equals(status) || "confirmed".equals(status);
    }

    /** Khách tự hủy được khi đơn chưa giao. */
    public static boolean customerCanCancel(String status) {
        return "pending".equals(status) || "confirmed".equals(status);
    }

    public static String label(String status) {
        return ORDER_LABEL.getOrDefault(status, status);
    }

    private static String next(String from) {
        return switch (from) {
            case "pending" -> "confirmed";
            case "confirmed" -> "shipping";
            default -> "completed";
        };
    }

    private static int order(String s) {
        return switch (s) {
            case "pending" -> 0;
            case "confirmed" -> 1;
            case "shipping" -> 2;
            case "completed" -> 3;
            default -> 4;
        };
    }
}
