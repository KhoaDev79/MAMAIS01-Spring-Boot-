/**
 * Module Chương trình khuyến mãi (Black Friday, Outlet, Summer Sale...): admin tạo chương trình có thời gian, mức giảm và
 * danh sách sản phẩm; website tự hiển thị / gỡ theo đồng hồ. Dữ liệu: PostgreSQL ({@code promotions},
 * {@code promotion_products}).
 *
 * <ul>
 *   <li><b>Không đổi giá gốc:</b> giá trong MongoDB giữ nguyên; giá khuyến mãi được TÍNH khi trả API công khai và khi
 *       đặt hàng ({@code PromotionPricing}). Trang quản trị luôn thấy giá gốc.</li>
 *   <li><b>Trạng thái theo đồng hồ:</b> Scheduled / Active / Ended tính từ thời gian mỗi lần đọc — không cần tác vụ nền
 *       để "bật / tắt" chương trình. Tác vụ nền chỉ làm mới bộ nhớ đệm khi có thay đổi.</li>
 *   <li><b>Không cộng dồn:</b> 1 sản phẩm thuộc nhiều chương trình → chỉ áp 1 (giá thấp nhất; bằng nhau → ưu tiên cao
 *       hơn). Hàng khuyến mãi không áp mã giảm giá; ưu đãi thành viên chỉ áp khi có lợi hơn giá khuyến mãi.</li>
 * </ul>
 */
package com.mamais01.backend.promotion;
