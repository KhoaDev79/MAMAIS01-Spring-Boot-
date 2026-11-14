package com.mamais01.backend.order.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Quy tắc tiền của đơn hàng — 1 nơi duy nhất (C4, A9). Tiền tính bằng BigDecimal, làm tròn 2 chữ số.
 *
 * <ul>
 *   <li>Tiền hàng = Σ giá hiện tại × số lượng (giá lấy từ CSDL, E1).</li>
 *   <li>Phí ship: miễn phí khi tiền hàng SAU giảm giá ≥ 500.000đ, còn lại 30.000đ (khớp giỏ hàng trên website;
 *       trước đây backend tính trước giảm giá → khách thấy 1 số, đơn lưu số khác — lỗi #10).</li>
 *   <li>Tổng = tiền hàng − giảm giá + phí ship, không âm.</li>
 * </ul>
 */
public final class OrderPricing {

    public static final BigDecimal FREE_SHIPPING_THRESHOLD = new BigDecimal("500000");
    public static final BigDecimal SHIPPING_FEE = new BigDecimal("30000");

    private OrderPricing() {
    }

    public static BigDecimal money(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal lineTotal(BigDecimal price, int qty) {
        return price.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
    }

    /** Phí ship theo tiền hàng sau giảm giá. */
    public static BigDecimal shipping(BigDecimal itemsPrice, BigDecimal discount) {
        BigDecimal afterDiscount = itemsPrice.subtract(discount);
        return afterDiscount.compareTo(FREE_SHIPPING_THRESHOLD) >= 0 ? BigDecimal.ZERO.setScale(2) : SHIPPING_FEE.setScale(2);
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
