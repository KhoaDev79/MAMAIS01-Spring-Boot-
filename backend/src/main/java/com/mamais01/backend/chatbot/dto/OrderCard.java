package com.mamais01.backend.chatbot.dto;

import java.time.Instant;

/**
 * Thẻ tóm tắt đơn hàng trong khung chat.
 *
 * @param href link trang chi tiết (chỉ có khi khách đã đăng nhập, vì trang đó yêu cầu đăng nhập)
 */
public record OrderCard(
        String id,
        String code,
        String status,
        Double totalPrice,
        Instant createdAt,
        int itemCount,
        String firstItem,
        String href) {
}
