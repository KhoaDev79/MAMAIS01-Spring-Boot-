package com.mamais01.backend.chatbot.dto;

import java.util.List;

/**
 * Dữ liệu frontend gửi lên POST /api/chat.
 *
 * @param messages lịch sử hội thoại (tin cuối cùng là câu hỏi mới của khách)
 * @param cart     tóm tắt giỏ hàng hiện tại (để tư vấn sản phẩm, mã giảm giá)
 * @param tracking id ẩn danh / id phiên của trình duyệt, chỉ gửi khi khách đồng ý tracking (có thể null)
 * @param lang     ngôn ngữ khách đang dùng trên website: "vi" | "en" (thiếu / khác → tiếng Việt)
 */
public record ChatRequest(List<Message> messages, Cart cart, Tracking tracking, String lang) {

    public record Tracking(String anonymousId, String sessionId) {}

    public record Message(String role, String content) {}

    public record Cart(List<CartItem> items) {}

    public record CartItem(String name, String size, Integer qty, Double price) {}
}
