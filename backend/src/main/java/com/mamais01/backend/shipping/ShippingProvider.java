package com.mamais01.backend.shipping;

import com.mamais01.backend.model.Order;

/**
 * Cổng tới hãng vận chuyển: tạo vận đơn cho 1 đơn hàng và trả về mã vận đơn in trên tem.
 *
 * <p>Bản đang dùng: {@link MockSpxProvider} (SPX Express mô phỏng — đồ án chưa có API thật). Khi có API của hãng, chỉ cần
 * viết thêm 1 lớp cài đặt interface này (gọi API tạo đơn của hãng) và chọn bằng {@code shipping.provider}; phần đơn hàng,
 * tem in, email, tra cứu không phải sửa.</p>
 */
public interface ShippingProvider {

    /** Mã hãng lưu trong đơn (cột {@code carrier}), vd "spx". */
    String code();

    /** Tên hiển thị, vd "SPX Express". */
    String displayName();

    /**
     * Tạo vận đơn cho đơn hàng, trả về mã vận đơn. Có thể được gọi lại nếu mã bị trùng — mỗi lần phải trả mã mới.
     */
    String createTrackingNumber(Order order);
}
