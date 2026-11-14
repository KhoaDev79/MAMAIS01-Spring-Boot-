# Việc còn lại sau nâng cấp database

Tài liệu này tổng hợp những việc còn chờ chủ shop hoặc người quản lý dự án quyết định hay làm. Mỗi mục có đề xuất và ước lượng công sức.

Phần nâng cấp chính đã hoàn tất, website đang chạy ổn định:
- PostgreSQL giữ tiền và hàng.
- MongoDB giữ nội dung, Vector DB và tracking.
- Redis lo cache và giới hạn tần suất.

Toàn bộ 263 test tự động và các kịch bản trình duyệt đều đạt.

## 1. Cần làm sớm (không phải sửa code)

| # | Việc | Vì sao | Cách làm |
|---|---|---|---|
| 1 | **Hoàn tiền 1 đơn đã hủy nhưng đã thu tiền** | Shop đang giữ tiền của khách cho một đơn đã hủy. | Tìm đơn đã hủy có trạng thái thanh toán "paid" trong Admin / Orders, hoặc trong Adminer với điều kiện `order_status = 'cancelled' AND payment_status = 'paid'`. Hoàn tiền cho khách rồi đổi trạng thái thanh toán sang "refunded". Dashboard có số `refundPendingOrders` để theo dõi. |
| 2 | **Chép bản sao lưu ra ngoài máy** | Bản sao lưu đang nằm cùng máy với database. Ổ đĩa hỏng thì mất cả hai. | Định kỳ chép `backups/postgres/` (và `backups/mongodb/`) sang Google Drive hoặc ổ ngoài. |
| 3 | **Ảnh banner trang đăng nhập lấy từ trang của thương hiệu khác** (`latuiatelier.com`) | Có rủi ro bản quyền, và ảnh có thể mất bất cứ lúc nào. | Tải ảnh của shop lên Cloudinary rồi thay đường dẫn. Khoảng 10 phút. |
| 4 | **Trước khi đưa lên server thật** | Cấu hình hiện tại dành cho chạy trên máy cá nhân. | Bật HTTPS. Nếu đặt sau Nginx hoặc Cloudflare, khai báo IP proxy trong `security.trusted-proxies`; nếu không, mọi khách sẽ bị giới hạn tần suất chung một IP. Đặt mật khẩu mạnh cho database và Redis. |

## 2. Giao diện nhỏ, backend đã sẵn (chỉ cần quyết "có làm không")

| # | Việc | Hiện trạng | Đề xuất | Công sức |
|---|---|---|---|---|
| 5 | Ô **tìm đơn** ở Admin / Orders | API đã tìm được theo mã đơn, mã DH, SĐT, tên, email và mã giảm giá, nhưng trang chưa có ô tìm kiếm. | **Nên làm**: admin tìm đơn khi khách gọi điện sẽ nhanh hơn nhiều. | ~30 phút |
| 6 | Dashboard hiện **doanh thu dự kiến** và **đơn cần hoàn tiền** | API đã trả 2 số này, giao diện chưa hiện. | **Nên làm**: tránh hiểu nhầm "doanh thu" (hiện ô này là tiền đã thu thật). | ~20 phút |
| 7 | Nút **"Hủy đơn"** cho khách | API cho phép khách tự hủy khi đơn chưa giao, nhưng trang đơn hàng chưa có nút. | **Nên làm**: giảm việc khách phải nhắn shop để hủy. | ~30 phút |
| 8 | Dropdown trạng thái đơn **chỉ hiện các bước hợp lệ** | Hiện dropdown liệt kê mọi trạng thái; chọn sai thì server chặn và báo lý do. | Tùy chọn. | ~20 phút |
| 9 | Giỏ hàng **tự cập nhật khi giá đổi** | Giá đổi thì đặt hàng bị chặn, kèm thông báo "Giá sản phẩm X đã thay đổi"; khách phải xóa rồi thêm lại sản phẩm. | Tùy chọn (giỏ tự lấy giá mới và báo cho khách). | ~1 giờ |
| 10 | Form mã giảm giá có ô **"số lượt mỗi khách"** | Hiện chỉ chỉnh được qua API; mặc định mỗi khách 1 lượt. | Nên làm nếu shop hay tạo mã dùng nhiều lần. | ~20 phút |
| 11 | **Thùng rác** (khôi phục sản phẩm đã xóa) | Xóa giờ là xóa mềm; API khôi phục đã có, chưa có trang. | Tùy chọn. | ~45 phút |
| 12 | Gỡ **nút tim / trang Yêu thích** | Shop đã quyết không làm trang Yêu thích, nhưng nút tim và trang `/wishlist` vẫn còn trên giao diện. | **Nên gỡ** để tránh khách bấm vào một chức năng không dùng. | ~20 phút |

## 3. Kỹ thuật nhỏ

| # | Việc | Ghi chú |
|---|---|---|
| 13 | Sửa bộ sưu tập chỉ một phần (không gửi `isActive`) sẽ **tự bật lại** bộ sưu tập đang ẩn | Cùng loại với lỗi đã sửa ở sản phẩm (task 5.4a). Giao diện hiện luôn gửi đủ form nên chưa xảy ra. Nên sửa trước khi có chức năng nào gửi một phần. ~20 phút. |
| 14 | Đổi tên `frontend/src/middleware.js` → `proxy.js` | Next.js 16 báo quy ước cũ khi build. ~10 phút. |
| 15 | Tìm kiếm **không phân biệt dấu** | Hiện gõ "hotel" không ra "HÔTEL". ~1 giờ. |
| 16 | 42 cảnh báo lint (0 lỗi) | Chủ yếu gợi ý dùng `<Image>` của Next.js thay `<img>` để ảnh tải nhanh hơn. |
| 17 | Tài khoản thử "Probe" (`probe.claude.test@example.com`, 0 đơn) | Có thể xóa trong Adminer. |

## 4. Các quyết định nghiệp vụ đã chốt trong đợt nâng cấp (để tra cứu)

| Mã | Quyết định |
|---|---|
| C1 | Mỗi khách dùng mỗi mã giảm giá 1 lần (mặc định). Khách vãng lai nhận diện bằng số điện thoại. |
| C2 | Chưa giữ hàng tạm cho thanh toán online. |
| C3 | Đơn COD giao thành công thì tự chuyển "đã thu tiền". |
| C4 | Freeship khi tiền hàng **sau khi trừ mã** ≥ 500.000đ; dưới mức này phí ship 30.000đ. |
| E1 | Giá lấy từ CSDL. Giá trong giỏ khác giá hiện tại thì từ chối đơn và báo khách. |
| E3 | Hủy đơn trước khi giao thì trả lại lượt mã giảm giá. |
| E5 | Tách doanh thu **thực thu** (tiền đã nhận) và **dự kiến** (đơn chưa thu). |
| A4 | Trạng thái đơn chỉ đi tiến từng bước: chờ xác nhận → đã xác nhận → đang giao → hoàn tất. Chỉ hủy được trước khi hoàn tất, không quay lại bước trước. |
| P1–P3 | Không làm trang Yêu thích, bình luận và màu sắc sản phẩm. Màu nằm trong tên sản phẩm; tồn kho tính theo size. |
