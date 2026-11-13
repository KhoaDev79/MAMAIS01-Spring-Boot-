package com.mamais01.backend.inventory.entity;

/**
 * Lý do biến động số lượng tồn kho (khớp với ràng buộc CHECK của bảng {@code inventory_movements}).
 */
public enum InventoryMovementReason {
    /** Chuyển dữ liệu ban đầu từ MongoDB sang PostgreSQL. */
    MIGRATION,

    /** Khách đặt hàng: trừ tồn kho (giữ hàng). */
    ORDER_PLACED,

    /** Hủy đơn hàng: hoàn tồn kho. */
    ORDER_CANCELLED,

    /** Giao hàng thất bại: hàng hoàn về kho. */
    DELIVERY_FAILED,

    /** Đổi trả / nhập lại kho. */
    RETURN_RESTOCK,

    /** Quản trị viên điều chỉnh thủ công qua trang quản lý. */
    ADMIN_ADJUST,

    /** Job đối soát tự động điều chỉnh lệch kho giữa các hệ thống. */
    RECONCILIATION
}

