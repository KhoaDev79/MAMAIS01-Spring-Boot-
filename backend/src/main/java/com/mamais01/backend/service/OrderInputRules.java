package com.mamais01.backend.service;

import com.mamais01.backend.exception.ApiException;
import com.mamais01.backend.model.Order;
import com.mamais01.backend.model.OrderItem;
import com.mamais01.backend.model.ShippingInfo;
import org.bson.types.ObjectId;

/**
 * Quy tắc dữ liệu đầu vào của đơn hàng (tách khỏi OrderService): trường do server quyết định, giới hạn số món / số lượng,
 * thông tin giao hàng bắt buộc + độ dài tối đa. Dùng khi khách đặt hàng và khi admin sửa thông tin giao hàng.
 */
final class OrderInputRules {

    private OrderInputRules() {
    }

    /** Các trường do server quyết định khi tạo đơn; mã đơn do server cấp (không nhận _id từ trình duyệt). */
    static void resetServerControlledFields(Order order) {
        order.setId(new ObjectId().toHexString());
        order.setOrderStatus("pending");
        order.setPaymentStatus("pending");
        order.setDeliveredAt(null);
        order.setCancelledAt(null);
        order.setCancelledReason(null);
        order.setCreatedAt(null);
        order.setUpdatedAt(null);
        order.setUserObj(null);
        order.setDiscountAmount(0.0);
        order.setMemberTier(null);       // 9.2: ưu đãi thành viên do server tính, không nhận từ trình duyệt
        order.setMemberDiscount(0.0);
    }

    static final int MAX_ITEMS_PER_ORDER = 50;
    static final int MAX_QTY_PER_ITEM = 99;

    /**
     * Giới hạn đầu vào khi đặt hàng (A10). Quan trọng nhất là số lượng: trước đây qty âm làm tồn kho TĂNG
     * và tổng tiền âm. Độ dài thông tin giao hàng khớp với cột PostgreSQL sẽ dùng ở bảng orders.
     */
    static void validateOrderInput(Order order) {
        if (order.getItems().size() > MAX_ITEMS_PER_ORDER) {
            throw ApiException.badRequest("Đơn hàng tối đa " + MAX_ITEMS_PER_ORDER + " sản phẩm");
        }
        for (OrderItem item : order.getItems()) {
            if (item == null || item.getProduct() == null || item.getProduct().isBlank() || item.getSize() == null) {
                throw ApiException.badRequest("Sản phẩm trong đơn hàng không hợp lệ");
            }
            if (item.getQty() == null || item.getQty() < 1 || item.getQty() > MAX_QTY_PER_ITEM) {
                throw ApiException.badRequest("Số lượng mỗi sản phẩm phải từ 1 đến " + MAX_QTY_PER_ITEM);
            }
            if (item.getPrice() == null || item.getPrice() < 0) {
                throw ApiException.badRequest("Giá sản phẩm trong đơn hàng không hợp lệ");
            }
        }
        validateShipping(order.getShippingInfo());
        requireShipping(order.getShippingInfo());
        maxLength(order.getCouponCode(), 50, "Mã giảm giá");
    }

    private static final java.util.regex.Pattern EMAIL = java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    /**
     * Đặt hàng phải có đủ thông tin để giao + liên lạc: họ tên, SĐT hợp lệ, địa chỉ, tỉnh / thành; email (nếu có) đúng định dạng.
     * SĐT được lưu ở dạng chuẩn 0xxxxxxxxx (trước đây lưu nguyên "0912 345 678" → khách tra cứu đơn bằng số viết liền không ra).
     */
    static void requireShipping(ShippingInfo s) {
        if (isBlank(s.getFullName())) throw ApiException.badRequest("Vui lòng nhập họ tên người nhận");
        String phone = com.mamais01.backend.coupon.service.CouponService.normalizePhone(s.getPhone());
        if (phone == null || !phone.matches("0\\d{9}")) throw ApiException.badRequest("Số điện thoại không hợp lệ");
        s.setPhone(phone);
        if (isBlank(s.getStreet())) throw ApiException.badRequest("Vui lòng nhập địa chỉ giao hàng");
        if (isBlank(s.getProvince())) throw ApiException.badRequest("Vui lòng chọn tỉnh / thành");
        if (!isBlank(s.getEmail())) {
            s.setEmail(s.getEmail().trim());
            if (!EMAIL.matcher(s.getEmail()).matches()) throw ApiException.badRequest("Email không hợp lệ");
        }
    }

    private static boolean isBlank(String v) {
        return v == null || v.isBlank();
    }

    /** Giới hạn thông tin giao hàng (khớp độ dài cột PostgreSQL) — dùng khi đặt hàng và khi admin sửa địa chỉ. */
    static void validateShipping(ShippingInfo s) {
        maxLength(s.getFullName(), 100, "Họ tên người nhận");
        maxLength(s.getEmail(), 255, "Email");
        maxLength(s.getPhone(), 20, "Số điện thoại");
        maxLength(s.getStreet(), 255, "Địa chỉ");
        maxLength(s.getWard(), 100, "Phường / xã");
        maxLength(s.getDistrict(), 100, "Quận / huyện");
        maxLength(s.getProvince(), 100, "Tỉnh / thành");
        maxLength(s.getNote(), 500, "Ghi chú");
    }

    private static void maxLength(String value, int max, String label) {
        if (value != null && value.length() > max) {
            throw ApiException.badRequest(label + " quá dài (tối đa " + max + " ký tự)");
        }
    }
}
