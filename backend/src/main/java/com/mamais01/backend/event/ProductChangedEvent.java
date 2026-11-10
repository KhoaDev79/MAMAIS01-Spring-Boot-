package com.mamais01.backend.event;

/**
 * Phát ra khi admin tạo / sửa / xóa sản phẩm.
 * Chatbot lắng nghe để cập nhật dữ liệu tìm kiếm ngữ nghĩa (Vector Database).
 *
 * @param productId id sản phẩm
 * @param deleted   true nếu sản phẩm đã bị xóa
 */
public record ProductChangedEvent(String productId, boolean deleted) {
}
