package com.mamais01.backend.event;

/**
 * Dữ liệu hiển thị của cửa hàng đã đổi (tồn kho, bản sao MongoDB, bộ sưu tập, đánh giá) → bỏ cache cửa hàng (task 6.1).
 * Sản phẩm tạo / sửa / xóa dùng {@link ProductChangedEvent} (cũng bỏ cache).
 *
 * @param reason lý do (ghi log / gỡ lỗi)
 */
public record CatalogChangedEvent(String reason) {
}
