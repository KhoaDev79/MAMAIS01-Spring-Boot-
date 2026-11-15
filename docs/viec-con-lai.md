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

---

## 5. Chức năng đề xuất thêm

### 5.1 Ba chức năng chủ shop yêu cầu (15/11)

#### A. Admin đăng nhập là vào thẳng Dashboard

**Hiện trạng**
- Đăng nhập xong, website luôn quay về trang trước đó hoặc trang chủ, không phân biệt khách hay admin.
- Server **không chặn** tài khoản admin đặt hàng.

**Đề xuất** (theo cách các website lớn tách "cửa hàng" và "trang quản trị"):
- Đăng nhập bằng email hoặc Google, nếu là admin thì vào thẳng `/admin`.
- Tài khoản admin không đặt hàng được:
  - Backend từ chối với thông báo "Tài khoản quản trị không dùng để đặt hàng". Đây là chốt chặn thật, không chỉ ẩn nút trên giao diện.
  - Giao diện ẩn giỏ hàng và nút Thanh toán khi đang đăng nhập admin. Admin vào `/checkout` thì được chuyển về `/admin`.
- Admin vẫn xem được cửa hàng ở **chế độ xem trước**, để kiểm tra sản phẩm sau khi sửa. Trên đầu trang có thanh "Đang xem với quyền quản trị — Về trang quản trị".

**Công sức:** ~1–1,5 giờ.

#### B. Upload ảnh từ máy lên Cloudinary

**Hiện trạng**
- Backend **đã có** API `POST /api/admin/upload` lưu ảnh lên Cloudinary, nhưng trang admin chưa dùng; admin đang phải dán link ảnh.
- API chưa kiểm tra loại file.
- Giới hạn kích thước mặc định chỉ **1 MB**, nên ảnh chụp từ điện thoại (3–8 MB) sẽ bị lỗi.
- Xóa sản phẩm không dọn ảnh trên Cloudinary.

**Đề xuất**
- Giao diện:
  - Nút "Tải ảnh lên" và **kéo thả nhiều ảnh cùng lúc**, có xem trước và thanh tiến trình.
  - **Kéo để sắp xếp thứ tự** (ảnh đầu tiên là ảnh bìa), xóa từng ảnh.
  - Dùng cho sản phẩm, bộ sưu tập và banner.
- An toàn:
  - Chỉ nhận JPG / PNG / WebP ≤ 10 MB, và kiểm tra nội dung đúng là ảnh (không chỉ xem đuôi file).
  - Chỉ admin được tải ảnh lên.
- Nhanh: Cloudinary tự nén và chuyển định dạng (`f_auto, q_auto`), tạo ảnh nhỏ cho trang Shop và ảnh lớn cho trang chi tiết. Trang tải nhanh hơn và tốn ít dung lượng 4G của khách.
- Gọn: một job định kỳ xóa ảnh trên Cloudinary không còn sản phẩm nào dùng.

**Công sức:** ~3–4 giờ.

#### C. Email thông báo theo từng trạng thái đơn

**Hiện trạng**
- Chỉ gửi email khi "Đã xác nhận" và "Đang giao", nội dung 1 dòng chữ.
- Hoàn tất hay hủy đơn thì không gửi gì.
- Hạ tầng gửi email **đã sẵn** (outbox): gửi sau khi lưu chắc chắn, tự thử lại, admin bấm "Gửi lại" được.

**Đề xuất**
- **Một mẫu chung giống email xác nhận đơn**: logo, mã đơn DH…, danh sách món, tổng tiền, địa chỉ giao, nút "Xem đơn hàng", **thanh tiến trình** (Đặt hàng → Xác nhận → Đang giao → Hoàn tất).
- Mỗi trạng thái có tiêu đề và đoạn nội dung riêng:

| Trạng thái | Tiêu đề email | Nội dung riêng |
|---|---|---|
| Đã xác nhận | "Đơn #… đã được xác nhận" | Dự kiến giao trong 2–4 ngày |
| Đang giao | "Đơn #… đang trên đường giao đến bạn" | Đơn vị vận chuyển và **mã vận đơn** (xem 5.2 mục 2); nhắc chuẩn bị tiền nếu là COD |
| Hoàn tất | "Đơn #… đã giao thành công" | Cảm ơn khách; chính sách đổi trả trong N ngày |
| Đã hủy | "Đơn #… đã được hủy" | Lý do hủy. Nếu đã thanh toán: thời gian hoàn tiền. Mã giảm giá đã được trả lại (nếu có) |
| Giao không thành công | "Chưa giao được đơn #…" | Hướng dẫn liên hệ shop để giao lại |
| Đã hoàn tiền | "Đã hoàn tiền cho đơn #…" | Số tiền, phương thức |

- Giữ cách gộp đang có: admin đổi trạng thái liên tiếp thì khách chỉ nhận email theo trạng thái mới nhất. Email đã lỗi thời (ví dụ đơn đã hủy) thì không gửi.

**Công sức:** ~2–3 giờ.

### 5.2 Đề xuất thêm theo chuẩn các website thương mại điện tử lớn

**Ưu tiên cao** (ảnh hưởng trực tiếp tới khách và vận hành hằng ngày):

| # | Chức năng | Vì sao cần | Công sức |
|---|---|---|---|
| 1 | **Quên mật khẩu bằng mã 6 số gửi qua email** | Website **chưa có**; khách quên mật khẩu chỉ còn cách nhờ shop. Dùng mã 6 số (OTP) vì hợp với khách mua bằng điện thoại. Chi tiết nghiệp vụ ở **mục 5.4**. | ~2–3 giờ |
| 2 | **Đơn vị vận chuyển + mã vận đơn** | Admin **nhập tay** GHN / GHTK / Viettel Post và mã vận đơn khi chuyển "Đang giao"; khách bấm xem hành trình (miễn phí). Tích hợp API vận chuyển để tạo vận đơn và tính phí ship theo địa chỉ thật thì cần tài khoản với hãng vận chuyển → **để sau** (mục 7). | ~2 giờ |
| 3 | **Dòng thời gian trạng thái trên trang chi tiết đơn** | Khách thấy đơn đang ở bước nào, lúc nào. Dữ liệu lịch sử đã có sẵn. | ~1 giờ |
| 4 | **Cập nhật danh sách tỉnh / xã theo đơn vị hành chính mới** | Từ 01/07/2025 Việt Nam bỏ cấp huyện và sáp nhập còn 34 tỉnh, nhưng form thanh toán vẫn bắt chọn quận / huyện. Danh sách đang lấy trực tiếp từ một trang bên ngoài (`provinces.open-api.vn`): trang đó lỗi là **khách không thanh toán được**. Nên lưu danh sách trên server của shop. | ~3 giờ |
| 5 | **Báo admin khi có đơn mới** | Email hoặc tin nhắn Telegram (miễn phí) cho chủ shop; menu Admin hiện số đơn chờ xác nhận. | ~1 giờ |
| 6 | **Chống "bom hàng" COD** | Rất phổ biến ở Việt Nam. Đánh dấu SĐT từng giao thất bại nhiều lần; giới hạn số đơn COD chưa giao trên mỗi SĐT; đơn có dấu hiệu rủi ro thì yêu cầu gọi xác nhận trước. | ~2–3 giờ |
| 7 | **Cảnh báo sắp hết hàng + nhập kho có lý do** | Admin thấy size sắp hết; nhập hàng từ nhà cung cấp hay kiểm kê đều ghi vào sổ kho (đã có sẵn). | ~2 giờ |
| 8 | **In phiếu giao hàng / hóa đơn (PDF)** | In một hoặc nhiều đơn để dán lên gói hàng. | ~2–3 giờ |

**Ưu tiên trung bình:**

| # | Chức năng | Ghi chú | Công sức |
|---|---|---|---|
| 9 | ~~Thanh toán online VNPay / MoMo~~ | **Tốn phí** (đăng ký merchant, phí mỗi giao dịch) → **để sau** (mục 7). | — |
| 10 | **Đổi trả / hoàn tiền** | Khách gửi yêu cầu trong 7 ngày kèm ảnh; admin duyệt; hoàn kho, hoàn tiền và gửi email tự động. | ~1 ngày |
| 11 | Xác thực email khi đăng ký; **đăng nhập admin 2 lớp (OTP)** | Bảo vệ tài khoản quản trị: lộ mật khẩu admin là lộ toàn bộ đơn hàng. | ~3 giờ |
| 12 | **Phân quyền nhân viên** + nhật ký thao tác | Chủ shop / nhân viên kho / chăm sóc khách hàng, mỗi vai trò một quyền; ghi lại ai làm gì, lúc nào. | ~1 ngày |
| 13 | **Xuất Excel / CSV** đơn hàng và doanh thu theo khoảng ngày | Phục vụ kế toán và đối soát với đơn vị vận chuyển. | ~2 giờ |
| 14 | **Khuyến mãi theo lịch** (flash sale, giá giảm có thời hạn) | Hiện chỉ có mã giảm giá. | ~1 ngày |

**Ưu tiên thấp / kỹ thuật:**

| # | Chức năng | Ghi chú | Công sức |
|---|---|---|---|
| 15 | **SEO**: sitemap, dữ liệu cấu trúc sản phẩm (giá, còn hàng) cho Google, thẻ chia sẻ Facebook / Zalo | Sản phẩm hiện đẹp hơn trên kết quả tìm kiếm và khi chia sẻ link. | ~2 giờ |
| 16 | Nhắc **giỏ hàng bỏ dở** qua email | Chỉ áp dụng với khách đã đồng ý. Dữ liệu tracking đã có. | ~3 giờ |
| 17 | **Giám sát lỗi và thời gian hoạt động** (Sentry, UptimeRobot — dùng **gói miễn phí**) | Báo ngay khi website lỗi, có email gửi lỗi, hoặc sao lưu thất bại, thay vì chờ khách phản ánh. | ~2 giờ |

### 5.3 Thứ tự đề xuất

1. **A** (admin vào thẳng Dashboard).
2. **C** (email theo trạng thái).
3. **B** (upload ảnh).
4. **5.2 #1** (quên mật khẩu).
5. **5.2 #4** (tỉnh / xã mới, đang có rủi ro khách không thanh toán được).
6. **5.2 #3** (dòng thời gian đơn).
7. **5.2 #2** (mã vận đơn).
8. **5.2 #5** (báo đơn mới).
9. **5.2 #6** (chống bom hàng).

Các mục còn lại làm theo nhu cầu kinh doanh.

### 5.4 Chi tiết: Quên mật khẩu bằng mã 6 số (OTP)

**Luồng của khách**
1. Trên form đăng nhập, bấm **"Quên mật khẩu?"**, rồi nhập email.
2. Website luôn báo: *"Nếu email đã đăng ký, mã xác nhận gồm 6 số đã được gửi. Mã có hiệu lực trong 10 phút."*
3. Khách mở email, nhập **mã 6 số + mật khẩu mới** ngay trên website (không phải bấm link).
4. Đổi thành công thì khách được đăng nhập luôn và nhận thêm email *"Mật khẩu của bạn vừa được thay đổi"*.

**Quy tắc an toàn (theo chuẩn các website lớn)**

| Quy tắc | Giá trị | Vì sao |
|---|---|---|
| Hiệu lực của mã | **10 phút** | Đủ để mở email, đủ ngắn để giảm rủi ro |
| Số lần dùng | **1 lần**; gửi mã mới thì mã cũ mất hiệu lực | Mã cũ bị lộ cũng vô dụng |
| Nhập sai | Tối đa **5 lần** thì mã bị hủy, phải xin mã mới | Chống thử lần lượt 1 triệu tổ hợp |
| Gửi lại mã | Sau **60 giây**; tối đa **5 lần / giờ / email** và giới hạn theo IP | Chống spam email và tốn hạn mức gửi thư |
| Lưu mã | Lưu dạng **băm** (giống mật khẩu), không lưu số thật | Lộ CSDL cũng không lộ mã |
| Không lộ thông tin | Luôn báo cùng một câu dù email có tồn tại hay không | Kẻ xấu không dò được danh sách khách hàng |
| Sau khi đổi mật khẩu | **Đăng xuất mọi thiết bị khác**; gửi email báo đổi mật khẩu kèm hướng dẫn liên hệ shop nếu không phải mình làm | Kẻ đang dùng phiên đăng nhập cũ bị đẩy ra |
| Mật khẩu mới | Cùng quy tắc khi đăng ký (độ dài tối thiểu, không trùng mật khẩu cũ) | Thống nhất |
| Tài khoản đăng nhập bằng Google | Email hướng dẫn tiếp tục đăng nhập bằng Google, hoặc cho phép đặt mật khẩu để đăng nhập thêm bằng email | Tránh khách bối rối vì "không có mật khẩu" |
| Tài khoản bị khóa | Không gửi mã | Không mở lại tài khoản đã bị admin khóa |

**Hạ tầng dùng lại**
- Gửi email qua outbox: gửi sau khi lưu chắc chắn, tự thử lại; admin xem và gửi lại ở trang Email & Events.
- Redis cho giới hạn gửi mã và số lần nhập sai (Redis lỗi thì tạm đếm trong bộ nhớ, như giới hạn tần suất hiện có).
- Cột lưu mã đặt lại đã có trong bảng `users`.

**Kiểm thử khi làm**
- Đúng mã thì đổi được.
- Sai 5 lần thì mã bị hủy; mã hết hạn thì bị từ chối; dùng lại mã đã dùng thì bị từ chối.
- Gửi lại trước 60 giây thì bị chặn.
- Email không tồn tại vẫn nhận cùng một thông báo.
- Đổi xong thì phiên đăng nhập cũ bị đăng xuất.
- Thử trên Chrome cả luồng.

---

## 6. Đề xuất thêm — MIỄN PHÍ, làm được ngay với hạ tầng hiện có

Mọi chức năng dưới đây **không tốn phí và không cần đăng ký dịch vụ mới**. Chúng dùng lại PostgreSQL, MongoDB, Redis, Vector DB, outbox / email (Gmail) và Cloudinary (gói miễn phí) đang có.

### 6.1 Tăng doanh thu

| # | Chức năng | Vì sao hợp với shop | Công sức |
|---|---|---|---|
| 1 | **"Báo tôi khi có hàng" theo size** | Đồ streetwear hay hết size đẹp. Khách để lại email; có hàng lại thì tự gửi thông báo (dùng sự kiện tồn kho + outbox sẵn có). Mỗi email chỉ đăng ký 1 lần cho mỗi size, có link hủy đăng ký. | ~3 giờ |
| 2 | **Thanh "còn X đ nữa được freeship"** trong giỏ hàng và trang thanh toán | Cách đơn giản nhất để tăng giá trị mỗi đơn; tính theo đúng quy tắc C4 (sau khi trừ mã). | ~1 giờ |
| 3 | **"Thường được mua cùng"** trên trang sản phẩm và giỏ hàng | Tính từ đơn hàng thật trong PostgreSQL (các sản phẩm hay xuất hiện chung đơn), không cần AI; ẩn sản phẩm hết hàng. | ~3 giờ |
| 4 | **Tìm kiếm thông minh bằng Vector DB** | Gõ "áo khoác đi Đà Lạt", "đồ đi biển" vẫn ra đúng sản phẩm; kết hợp tìm theo tên. Dùng lại Vector DB của chatbot. | ~3 giờ |
| 5 | **"Tìm size của bạn"** trên trang sản phẩm | Nhập chiều cao / cân nặng, gợi ý size theo bảng size của từng sản phẩm. Giảm đổi trả vì sai size, lý do số 1 khi mua quần áo online. | ~3 giờ |
| 6 | **Drop / pre-order có đếm ngược** + giới hạn mỗi khách N cái | Đúng kiểu ra mắt sản phẩm của streetwear; chống gom hàng bán lại (giới hạn theo tài khoản / SĐT). | ~1 ngày |
| 7 | **Khách hàng thân thiết**: điểm thưởng, hạng thành viên, voucher sinh nhật (qua email) | Giữ chân khách quay lại. Điểm cộng khi đơn **hoàn tất**, trừ lại khi đơn bị hoàn tiền. | 1–2 ngày |

### 6.2 Vận hành cho admin

| # | Chức năng | Vì sao | Công sức |
|---|---|---|---|
| 8 | **Thao tác hàng loạt**: chọn nhiều đơn rồi xác nhận / in phiếu | Mùa sale hàng chục đơn mỗi ngày; vẫn tuân thủ máy trạng thái từng đơn. | ~3 giờ |
| 9 | **Ghi chú nội bộ trên đơn** ("đã gọi, hẹn giao chiều") | Chăm sóc khách và giao ca giữa nhân viên; khách không thấy. | ~2 giờ |
| 10 | **Hồ sơ khách hàng**: lịch sử mua, tổng chi tiêu, tỉ lệ giao thành công, nhãn VIP / rủi ro | Biết ai là khách quan trọng; kết hợp chống bom hàng (5.2 #6). | ~1 ngày |
| 11 | **Giá vốn + báo cáo lãi gộp** | Hiện chỉ biết doanh thu, không biết **lãi**. Thêm giá nhập theo size (chụp lại vào đơn lúc bán, như giá bán) để tính lãi theo sản phẩm và theo tháng. | ~1 ngày |
| 12 | **Nhập sản phẩm hàng loạt từ file Excel / CSV** | Ra bộ sưu tập mới hàng chục mẫu không phải nhập tay; kiểm tra lỗi từng dòng trước khi lưu. | ~1 ngày |

### 6.3 Kỹ thuật, chất lượng

| # | Chức năng | Vì sao | Công sức |
|---|---|---|---|
| 13 | **Tự động chạy test mỗi lần đẩy code** (GitHub Actions — miễn phí với dung lượng của dự án) | 263 test hiện chạy tay; tự động thì không lỡ đẩy code lỗi lên. | ~2 giờ |
| 14 | **PWA**: cài website như ứng dụng trên điện thoại | Khách quay lại dễ hơn, mở nhanh hơn. | ~3 giờ |
| 15 | **Tối ưu tốc độ trang** (ảnh `next/image`, Core Web Vitals) | Ảnh hưởng thứ hạng Google và tỉ lệ mua; xử lý luôn 42 cảnh báo `<img>`. | ~3 giờ |
| 16 | **Google Search Console + Google Shopping (hiển thị miễn phí)** | Sản phẩm hiện kèm ảnh và giá trên Google mà không trả tiền quảng cáo; đi cùng mục SEO (5.2 #15). | ~3 giờ |

### 6.4 Thứ tự đề xuất cho mục 6

1. **#2** thanh freeship.
2. **#1** báo khi có hàng.
3. **#11** giá vốn + lãi.
4. **#4** tìm kiếm thông minh.
5. **#5** tìm size.
6. **#8** thao tác hàng loạt.

Các mục còn lại làm theo nhu cầu kinh doanh.

---

## 7. Để sau — tốn phí hoặc cần đăng ký dịch vụ

Theo yêu cầu của chủ shop (15/11), các chức năng dưới đây **tạm chưa phát triển**.

| Chức năng | Chi phí / điều kiện | Ghi chú khi làm sau |
|---|---|---|
| Thông báo đơn qua **Zalo (ZNS)** | Cần Zalo Official Account đã xác thực + phí mỗi tin | Khách Việt đọc Zalo nhiều hơn email (85/89 đơn cũ không có email). Gửi qua outbox như email. |
| Thanh toán online **VNPay / MoMo** | Đăng ký merchant + phí mỗi giao dịch | Bảng `payments` đã thiết kế sẵn cho thanh toán nhiều lần và hoàn tiền; cần quyết định giữ hàng tạm (C2). |
| **API hãng vận chuyển** (GHN / GHTK): tạo vận đơn, tính phí ship theo địa chỉ | Tài khoản với hãng vận chuyển | Trước mắt dùng mã vận đơn nhập tay (5.2 #2). |
| **Đồng bộ tồn kho với Shopee / TikTok Shop** | Tài khoản người bán + đăng ký ứng dụng đối tác | Tồn kho gốc đã ở PostgreSQL, sẵn sàng cho việc này. |
| **Facebook / TikTok Pixel, quảng cáo** | Gắn pixel thì miễn phí, nhưng chỉ có ý nghĩa khi chạy quảng cáo trả phí | Chỉ bật khi khách đồng ý tracking (cơ chế đã có). |
| **SMS OTP** | Phí mỗi tin nhắn | Hiện dùng mã qua email (5.4), miễn phí. |
| Gói trả phí của Cloudinary, Sentry, MongoDB Atlas | Khi vượt hạn mức miễn phí | Theo dõi dung lượng; hiện vẫn trong gói miễn phí. |

---

### Ghi chú

Các chức năng trong mục 5 và 6 **chỉ là đề xuất**. Chỉ bắt đầu làm khi chủ shop **xác nhận** chọn mục nào. Mỗi chức năng vẫn theo quy trình đã dùng trong đợt nâng cấp: test tự động, kiểm tra trên Docker và Chrome, báo cáo, rồi chờ "ok" mới commit.

