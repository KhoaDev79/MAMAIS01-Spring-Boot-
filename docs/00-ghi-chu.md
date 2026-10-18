# Ghi chú: Chức năng chưa hiện thực

Tài liệu này ghi nhận các chức năng mà một đồ án website thương mại điện tử thường được yêu cầu, nhưng **chưa có hoặc chưa hoàn thiện** trong mã nguồn hiện tại của MAMAIS01. Mục đích là giúp nhận diện các điểm cần bổ sung trong tương lai và tránh nhầm lẫn khi đánh giá phạm vi chức năng.

## 1. Thanh toán trực tuyến tự động

**Tình trạng:** Chưa có.

Hiện tại, hệ thống hỗ trợ hai phương thức thanh toán: COD (thanh toán khi nhận hàng) và chuyển khoản ngân hàng. Tuy nhiên, phương thức chuyển khoản được xử lý **hoàn toàn thủ công** — frontend hiển thị mã QR từ VietQR API để người dùng tự chuyển khoản, sau đó người dùng phải gửi ảnh xác nhận qua Zalo, và quản trị viên cập nhật `paymentStatus` bằng tay trên trang admin.

Hệ thống chưa tích hợp bất kỳ cổng thanh toán trực tuyến (payment gateway) nào như MoMo, VNPAY, ZaloPay, hoặc Stripe. Trường `paymentMethod` trong model `Order` có liệt kê giá trị `"momo"`, nhưng không có logic xử lý tương ứng trong code. Trường `paymentStatus` cũng chỉ được cập nhật thủ công bởi admin, không có webhook hay callback tự động từ nhà cung cấp thanh toán.

## 2. Quên mật khẩu / Đặt lại mật khẩu

**Tình trạng:** Model có sẵn, logic chưa được triển khai.

Document `User` đã có sẵn hai trường `resetPasswordToken` (String) và `resetPasswordExpire` (Instant), cả hai đều được đánh dấu `@JsonIgnore`. Tuy nhiên, không có endpoint API nào trong `AuthController` xử lý luồng quên mật khẩu (gửi email chứa link đặt lại, xác thực token, cho phép đặt mật khẩu mới). `EmailService` đã sẵn sàng và có thể sử dụng để gửi email đặt lại mật khẩu, nhưng chưa được kết nối vào luồng này.

## 3. Giỏ hàng phía server (Server-side Cart)

**Tình trạng:** Chưa có.

Giỏ hàng hiện tại được quản lý **hoàn toàn phía client** bằng Zustand store, persist vào `localStorage` của trình duyệt. Điều này có nghĩa là giỏ hàng sẽ bị mất khi người dùng xóa dữ liệu trình duyệt, đổi thiết bị, hoặc đăng nhập trên thiết bị khác. Không có document "Cart" trong MongoDB và không có API endpoint nào cho việc lưu/đồng bộ giỏ hàng phía server.

Thiết kế này phù hợp cho giai đoạn hiện tại của dự án vì đơn giản và nhanh chóng, nhưng có thể cần bổ sung giỏ hàng phía server nếu muốn hỗ trợ đa thiết bị hoặc tính năng "giỏ hàng bị bỏ rơi" (abandoned cart).

## 4. Quản lý tồn kho nâng cao

**Tình trạng:** Cơ bản, chưa nâng cao.

Hệ thống hiện tại quản lý tồn kho ở mức cơ bản: mỗi `Variant` (biến thể theo size) có trường `stock`, được trừ khi đặt hàng và cộng lại khi hủy đơn. Tuy nhiên, chưa có các tính năng quản lý tồn kho nâng cao như: cảnh báo hết hàng (low stock alert), lịch sử nhập/xuất kho, quản lý theo lô (batch), quản lý theo màu sắc (color — hiện tại color chỉ là metadata trong OrderItem, không liên kết với variant), hay tự động ẩn sản phẩm khi toàn bộ variant hết hàng.

## 5. Tìm kiếm toàn văn (Full-text Search)

**Tình trạng:** Cơ bản (regex), chưa có full-text search.

Chức năng tìm kiếm sản phẩm hiện tại sử dụng MongoDB regex (`$regex` với `$options: "i"`) trên trường `name` trong `ProductRepositoryCustomImpl`. Đây là cách tiếp cận đơn giản, chỉ hỗ trợ tìm kiếm chuỗi con, không hỗ trợ tìm kiếm theo ngữ nghĩa, đồng nghĩa, hoặc xếp hạng kết quả theo độ liên quan. Chưa sử dụng MongoDB Text Index hay tích hợp các dịch vụ tìm kiếm chuyên dụng như Elasticsearch hoặc Algolia.

## 6. Đánh giá sản phẩm nâng cao

**Tình trạng:** Cơ bản.

Hệ thống cho phép người dùng đánh giá sản phẩm (rating + comment), nhưng chưa có các tính năng nâng cao: upload ảnh/video trong review, đánh dấu review hữu ích (helpful), trả lời review (admin reply), lọc review theo số sao, kiểm duyệt review trước khi hiển thị, hoặc xác minh "đã mua hàng" (chỉ cho phép review sau khi có đơn hàng completed). Hiện tại, bất kỳ user đã đăng nhập nào cũng có thể review, không kiểm tra lịch sử mua hàng.

## 7. Theo dõi vận chuyển (Shipping Tracking)

**Tình trạng:** Chưa có.

Hệ thống có trường `orderStatus` theo dõi trạng thái đơn hàng ở mức tổng quan (pending → confirmed → shipping → completed), nhưng chưa tích hợp bất kỳ đơn vị vận chuyển (carrier) nào như GHN, GHTK, Viettel Post. Không có mã vận đơn (tracking number), không có API theo dõi giao hàng realtime, và phí vận chuyển được tính cố định (30.000đ hoặc miễn phí) thay vì dựa trên khoảng cách/trọng lượng thực tế.

## 8. Hệ thống thông báo (Notification)

**Tình trạng:** Chỉ có email, chưa có in-app notification.

Hệ thống hiện tại gửi email HTML khi đơn hàng được tạo và khi trạng thái chuyển sang "confirmed" hoặc "shipping". Tuy nhiên, chưa có hệ thống thông báo trong ứng dụng (in-app notification), push notification, hoặc thông báo realtime qua WebSocket. Người dùng phải kiểm tra email hoặc truy cập trang đơn hàng để biết cập nhật.

## 9. Xuất hóa đơn / Báo cáo

**Tình trạng:** Báo cáo cơ bản, chưa có xuất file.

Trang admin cung cấp thống kê tổng quan và báo cáo doanh thu theo ngày (dùng biểu đồ Recharts), nhưng chưa có chức năng xuất hóa đơn (invoice) cho từng đơn hàng dưới dạng PDF, hoặc xuất báo cáo doanh thu dưới dạng Excel/CSV.

## 10. Đa ngôn ngữ / Đa tiền tệ

**Tình trạng:** Chưa có.

Giao diện hiện tại sử dụng kết hợp tiếng Việt (checkout, thông báo lỗi) và tiếng Anh (phần lớn label, button). Chưa có hệ thống i18n (internationalization) để chuyển đổi ngôn ngữ. Hệ thống chỉ hỗ trợ VNĐ, chưa có tính năng đa tiền tệ hoặc tự động chuyển đổi tỷ giá.

---

> **Lưu ý:** Các chức năng trên được liệt kê để minh bạch về phạm vi hiện tại của hệ thống. Việc chưa triển khai không đồng nghĩa với thiếu sót — nhiều chức năng phụ thuộc vào quy mô, thời gian, và yêu cầu cụ thể của đồ án. Hệ thống hiện tại đã đáp ứng đầy đủ các chức năng cốt lõi cần thiết cho một website thương mại điện tử thời trang: duyệt/tìm/lọc sản phẩm, quản lý giỏ hàng, đặt hàng (cả guest và user), xác thực đa kênh (email + Google), phân quyền RBAC, quản lý đơn hàng, mã giảm giá, và bảng quản trị toàn diện.
