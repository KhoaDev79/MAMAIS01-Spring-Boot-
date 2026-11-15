package com.mamais01.backend.order.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Quy tắc tiền của đơn hàng — 1 nơi duy nhất (C4, A9). Tiền tính bằng BigDecimal, làm tròn 2 chữ số.
 *
 * <ul>
 *   <li>Tiền hàng = Σ giá hiện tại × số lượng (giá lấy từ CSDL, E1).</li>
 *   <li>Phí ship: KHÔNG tính trên website (chủ shop chốt 15/11) — phí do đơn vị vận chuyển báo theo từng đơn,
 *       shop liên hệ riêng với khách. Đơn lưu {@code shippingPrice = 0}, giao diện hiện "Liên hệ".</li>
 *   <li>Tổng = tiền hàng − giảm giá (chưa gồm phí ship), không âm.</li>
 * </ul>
 */
public final class OrderPricing {

    private OrderPricing() {
    }

    public static BigDecimal money(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal lineTotal(BigDecimal price, int qty) {
        return price.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
    }

    /** Phí ship không tính trên website — shop báo phí riêng cho khách sau khi đặt (luôn 0). */
    public static BigDecimal shipping(BigDecimal itemsPrice, BigDecimal discount) {
        return BigDecimal.ZERO.setScale(2);
    }

    public static BigDecimal total(BigDecimal itemsPrice, BigDecimal discount, BigDecimal shipping) {
        return itemsPrice.subtract(discount).add(shipping).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }

    /** Giá trong giỏ có khớp giá hiện tại (so tới đồng, bỏ qua sai số double). */
    public static boolean samePrice(Double cartPrice, Double currentPrice) {
        if (cartPrice == null || currentPrice == null) return false;
        return money(cartPrice).compareTo(money(currentPrice)) == 0;
    }
}
