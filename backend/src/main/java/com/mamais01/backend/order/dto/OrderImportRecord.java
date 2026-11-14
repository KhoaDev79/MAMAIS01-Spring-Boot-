package com.mamais01.backend.order.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * 1 đơn hàng ở dạng trung lập (chuyển dữ liệu MongoDB → PostgreSQL và đối chiếu 2 bên).
 * {@code userId}: tài khoản đặt đơn (null = khách vãng lai hoặc tài khoản không còn).
 */
public record OrderImportRecord(
        String id,
        String userId,
        boolean guest,
        String shipFullName, String shipEmail, String shipPhone, String shipStreet, String shipWard,
        String shipDistrict, String shipProvince, String shipNote,
        String paymentMethod, String paymentStatus, String orderStatus,
        String couponCode,
        BigDecimal discountAmount, BigDecimal itemsPrice, BigDecimal shippingPrice, BigDecimal totalPrice,
        Instant cancelledAt, String cancelledReason, Instant deliveredAt,
        Instant createdAt, Instant updatedAt,
        List<Item> items) {

    /** 1 món (ảnh chụp lúc mua). {@code category} lấy từ sản phẩm hiện tại khi chuyển dữ liệu (đơn cũ không lưu). */
    public record Item(String productId, String name, String image, String category, BigDecimal price,
                       String size, String color, String colorName, int qty) {
    }
}
