/**
 * Module Đơn hàng: đặt hàng (1 giao dịch), hủy, trạng thái, lịch sử trạng thái, thanh toán, chống tạo đơn trùng, tra cứu, báo cáo. Dữ liệu: PostgreSQL.
 *
 * <p>Cấu trúc bên trong module (thêm dần khi chuyển code sang):
 * <ul>
 *   <li>{@code controller}: REST API (chỉ gọi service của chính module).</li>
 *   <li>{@code service}: nghiệp vụ, giao dịch ({@code @Transactional}); là cổng DUY NHẤT để module khác dùng.</li>
 *   <li>{@code repository}: truy cập dữ liệu; module khác KHÔNG được dùng trực tiếp.</li>
 *   <li>{@code entity} / {@code document}: ánh xạ bảng PostgreSQL / document MongoDB.</li>
 *   <li>{@code dto}: dữ liệu vào / ra của API (giữ nguyên JSON hiện tại), tách khỏi entity.</li>
 *   <li>{@code event}: sự kiện nghiệp vụ module phát ra cho module khác lắng nghe.</li>
 * </ul>
 * Quy tắc được kiểm tra tự động bởi {@code ArchitectureTest}.
 */
package com.mamais01.backend.order;
