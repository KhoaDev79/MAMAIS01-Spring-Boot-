package com.mamais01.backend.chatbot.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/**
 * 1 dòng trong stream NDJSON trả về cho frontend.
 * type: text | products | orders | contact | suggestions | reset | error
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ChatEvent(String type, String text, List<ProductCard> products, List<OrderCard> orders, String message,
                        List<String> suggestions) {

    public static ChatEvent text(String text) {
        return new ChatEvent("text", text, null, null, null, null);
    }

    public static ChatEvent products(List<ProductCard> products) {
        return new ChatEvent("products", null, products, null, null, null);
    }

    public static ChatEvent orders(List<OrderCard> orders) {
        return new ChatEvent("orders", null, null, orders, null, null);
    }

    /** Câu gợi ý cho khách bấm thay vì gõ (hiện dưới câu trả lời). */
    public static ChatEvent suggestions(List<String> suggestions) {
        return new ChatEvent("suggestions", null, null, null, null, suggestions);
    }

    public static ChatEvent contact() {
        return new ChatEvent("contact", null, null, null, null, null);
    }

    /** Yêu cầu giao diện xóa phần trả lời dở dang (model lỗi giữa chừng, model dự phòng sẽ trả lời lại). */
    public static ChatEvent reset() {
        return new ChatEvent("reset", null, null, null, null, null);
    }

    public static ChatEvent error(String message) {
        return new ChatEvent("error", null, null, null, message, null);
    }
}
