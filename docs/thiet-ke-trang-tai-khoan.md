# Prompt thiết kế: Trang tài khoản khách hàng (Account)

> Trạng thái: **đã làm (task 9.1–9.6, 15/11)**. Chỉnh theo chủ shop khi xem giao diện: nền trắng; bỏ dòng chào và các chú thích phụ; thẻ dùng logo shop; bấm ACCOUNT vào thẳng trang (admin → Dashboard).
> Ảnh tham khảo là trang tài khoản của một thương hiệu khác (do chủ shop gửi ngày 15/11). Chỉ lấy **bố cục và cách tổ chức thông tin**. **Không** sao chép logo, tên thương hiệu, màu thương hiệu hay thông tin liên hệ của họ. Toàn bộ dùng nhận diện MAMAIS01.

---

## 1. Mục tiêu

Khi khách bấm **ACCOUNT**, họ vào một trang tài khoản gom mọi thứ của mình ở một chỗ:
- thẻ thành viên, cho thấy mình đã chi tiêu bao nhiêu và còn bao nhiêu để lên hạng;
- menu các mục;
- đơn hàng được chia theo trạng thái, có ô tìm kiếm.

Trải nghiệm phải giống các sàn và website thời trang lớn: rõ ràng, ít bấm, xem tốt trên điện thoại.

## 2. Nhận diện (giữ phong cách hiện tại của MAMAIS01)

| Thành phần | Giá trị |
|---|---|
| Font | Inter (đang dùng) |
| Màu chữ chính / phụ | `#111` / `#6B6B6B` |
| Viền, đường kẻ | `#E5E5E5` |
| Nền mục đang chọn | `#F5F5F5` |
| Nền trang | Trắng `#FFFFFF` (chủ shop chốt 15/11); thẻ nội dung nền trắng, viền `#EDEDED`, bo góc 16px, đổ bóng rất nhẹ |
| Tiêu đề nhỏ | chữ in hoa cỡ 10–12px, màu `#6B6B6B` (như các trang hiện có) |
| Icon | `lucide-react` (đang dùng), nét 1.5 |
| Thẻ thành viên | **nền đen** (`#111`), họa tiết hình học mờ hoặc gradient đen → xám đậm; chữ trắng. Mỗi hạng có điểm nhấn riêng (xem mục 4). |

## 3. Bố cục

### Máy tính (≥ 1024px): 2 cột

```
┌──────────────────────────────┬───────────────────────────────────────────────┐
│ ┌──────────────────────────┐ │  Lịch sử đơn hàng                            │
│ │ MAMAIS01 MEMBER    [★]   │ │  ┌─────────────────────────────────────────┐ │
│ │ Nguyễn Văn A             │ │  │ 🔍 Tìm theo mã đơn hoặc tên sản phẩm    │ │
│ │ ┌──────────────────────┐ │ │  └─────────────────────────────────────────┘ │
│ │ │ Tổng chi tiêu        │ │ │  Tất cả │ Chờ xác nhận ② │ Đã xác nhận │ ... ›│
│ │ │ 3.450.000đ           │ │ │  ───────                                     │
│ │ │ ███████████░░░░░ ★   │ │ │  ┌─────────────────────────────────────────┐ │
│ │ │ Còn 1.550.000đ nữa   │ │ │  │  Thẻ đơn hàng (mục 5.3)                 │ │
│ │ │ lên hạng ĐỒNG (−5%)  │ │ │  └─────────────────────────────────────────┘ │
│ │ └──────────────────────┘ │ │                                              │
│ └──────────────────────────┘ │                                              │
│  👤 Thông tin tài khoản    › │                                              │
│  📋 Lịch sử đơn hàng       › │  ← mục đang chọn: nền #F5F5F5                │
│  📍 Địa chỉ đã lưu         › │                                              │
│  🎁 Khách hàng thân thiết  › │                                              │
│  🔒 Đổi mật khẩu           › │                                              │
│  ✉  Liên hệ shop             │                                              │
│  ↪  Đăng xuất                │                                              │
└──────────────────────────────┴───────────────────────────────────────────────┘
```

- Cột trái rộng khoảng **360px**, cố định khi cuộn (sticky). Cột phải co giãn, tối đa khoảng 860px.
- Mặc định mở **Lịch sử đơn hàng**.

### Điện thoại (< 1024px)

- `/account` hiện **thẻ thành viên + menu**. Bấm một mục thì mở trang con với nút "← Tài khoản" ở trên.
- Các tab trạng thái đơn **cuộn ngang** được (vuốt), tab đang chọn tự cuộn vào giữa; có mũi tên `›` khi còn tab bị che (như ảnh mẫu).
- Vùng bấm tối thiểu 44px, chữ tối thiểu 14px.

### Đường dẫn (URL)

| URL | Nội dung |
|---|---|
| `/account` | Máy tính: chuyển tới `/account/orders`. Điện thoại: thẻ thành viên + menu |
| `/account/orders?status=pending&q=...` | Lịch sử đơn (tab và từ khóa nằm trên URL: tải lại trang hay gửi link vẫn đúng tab) |
| `/account/orders/[id]` | Chi tiết đơn + dòng thời gian trạng thái |
| `/account/profile` | Thông tin tài khoản |
| `/account/addresses` | Địa chỉ đã lưu |
| `/account/membership` | Khách hàng thân thiết |
| `/account/security` | Đổi mật khẩu |

Các link cũ `/profile`, `/orders`, `/orders/[id]` **chuyển tự động** sang link mới, để không hỏng link trong email đã gửi.

## 4. Thẻ thành viên

**Nội dung**
- Dòng trên: "MAMAIS01 MEMBER" + huy hiệu hạng (vòng tròn, ngôi sao) ở góc phải.
- Tên khách.
- Ô bên trong: **Tổng chi tiêu**, số tiền định dạng `3.450.000đ` (dấu chấm ngăn cách, theo kiểu Việt Nam).
- **Thanh tiến trình** tới mốc kế tiếp, huy hiệu ở cuối thanh.
- Dòng mô tả:
  - "Còn **1.550.000đ** nữa lên hạng **ĐỒNG** (giảm 5% mọi đơn)";
  - đã có hạng: "Bạn đang được giảm **7%** cho mọi đơn · Còn **4.200.000đ** nữa lên hạng **VÀNG** (giảm 10%)";
  - hạng cao nhất: "Bạn đã đạt hạng **MAMAIS01** cao nhất · Giảm **15%** cho mọi đơn".

**Các hạng** (theo đề xuất "hạng thành viên theo tổng chi tiêu"; mốc và % admin chỉnh được):

| Hạng | Mốc chi tiêu | Ưu đãi | Điểm nhấn trên thẻ |
|---|---|---|---|
| *(chưa có hạng)* | dưới 5.000.000đ | — | nền đen, huy hiệu viền trắng, ghi "MEMBER" |
| ĐỒNG | 5.000.000đ | −5% mọi đơn | nền đen, huy hiệu đồng (`#B87333`) |
| BẠC | 10.000.000đ | −7% mọi đơn | nền đen, huy hiệu bạc (`#C0C0C0`) |
| VÀNG | 20.000.000đ | −10% mọi đơn | nền đen, huy hiệu vàng (`#C9A227`), thanh tiến trình màu vàng |
| **MAMAIS01** (cao nhất) | 50.000.000đ | −15% mọi đơn | **thẻ đặc biệt**: nền đen tuyền, logo MAMAIS01 lớn mờ làm họa tiết, viền ánh kim (gradient trắng → xám), huy hiệu chữ "M"; không còn thanh tiến trình, thay bằng dòng "Hạng cao nhất" |

Thanh tiến trình luôn tính **trong khoảng của hạng hiện tại tới hạng kế tiếp**. Ví dụ đang BẠC với 14.000.000đ thì thanh đầy (14 − 10) / (20 − 10) = 40%. Trang "Khách hàng thân thiết" hiện đủ 4 hạng theo dạng bậc thang, hạng hiện tại được tô nổi.

**Quy tắc đã chốt (15/11): CHỈ ÁP MỨC KHUYẾN MÃI CAO NHẤT, KHÔNG CỘNG DỒN**
- Khi khách có hạng thành viên **và** nhập mã giảm giá, hệ thống tính cả hai rồi **chỉ áp khoản giảm nhiều tiền hơn**.
- Ví dụ: hạng BẠC (−7%), đơn 1.000.000đ, mã giảm 50.000đ → giảm thành viên 70.000đ > 50.000đ → áp **thành viên**, mã không được dùng.
- **Mã không được áp thì không bị trừ lượt dùng**: khách giữ lại mã cho lần sau. Server chỉ giành lượt mã khi mã thực sự được áp.
- Hai khoản giảm bằng nhau → ưu tiên **giảm thành viên** (giữ lại lượt mã cho khách).
- Giỏ hàng và trang thanh toán hiện rõ khoản nào đang được áp và vì sao. Ví dụ: "Đang áp ưu đãi thành viên BẠC −7% (70.000đ) — cao hơn mã WELCOME50 (50.000đ)". Khi khách nhập mã thấp hơn: báo "Ưu đãi thành viên của bạn đang cao hơn mã này".
- Đơn lưu lại khoản giảm đã áp (loại + số tiền) để đối soát và báo cáo.
- Freeship vẫn tính trên tiền hàng **sau khoản giảm được áp** (C4).
- Server luôn tự tính lại khi đặt hàng, không tin số tiền trình duyệt gửi lên. Hạng được xác định ngay trong giao dịch đặt hàng.

**Quy tắc hiển thị** (khớp nghiệp vụ đã đề xuất):
- "Tổng chi tiêu" chỉ tính đơn **đã giao thành công và đã thu tiền**, theo tiền hàng sau giảm giá, không tính phí ship.
- Có một dòng nhỏ dưới thẻ: "Đơn đang xử lý sẽ được cộng khi giao thành công".
- Khi đang tải dữ liệu: hiện khung xám nhấp nháy (skeleton) đúng kích thước thẻ, không để trống.

> Thẻ cần có chức năng hạng thành viên ở backend. Nếu làm giao diện trước, thẻ hiện tổng chi tiêu và "MEMBER", **không hiện %**. Các mốc tiền và % do admin cấu hình được (không ghi cứng trong code), mặc định như bảng trên.

## 5. Lịch sử đơn hàng

### 5.1 Ô tìm kiếm

- Placeholder: "Tìm theo mã đơn hoặc tên sản phẩm".
- Tìm được bằng: mã 8 ký tự (`#2D4DFFB3`), mã `DH261114…`, hoặc tên sản phẩm có trong đơn.
- Gõ xong 300ms mới tìm (không gọi API theo từng phím); có nút ✕ để xóa.
- Không có kết quả: "Không tìm thấy đơn hàng phù hợp với '…'", kèm nút "Xóa tìm kiếm".

### 5.2 Các tab trạng thái

Dùng đúng trạng thái của hệ thống (máy trạng thái A4):

| Tab | Trạng thái | Số đếm (badge tròn đen, chữ trắng) |
|---|---|---|
| Tất cả | mọi đơn | không |
| Chờ xác nhận | `pending` | có |
| Đã xác nhận | `confirmed` | có |
| Đang giao | `shipping` | có |
| Hoàn thành | `completed` | có |
| Đã hủy | `cancelled` | không (tránh gây cảm giác tiêu cực) |
| *(sau này)* Trả hàng | khi có chức năng đổi trả (`viec-con-lai.md` 5.2 #10) | có |

- Tab đang chọn: chữ đậm `#111` + gạch chân đen 2px. Tab khác: chữ `#6B6B6B`.
- Badge chỉ hiện khi số đếm > 0. Từ 99 trở lên thì hiện "99+".

### 5.3 Thẻ đơn hàng

```
┌──────────────────────────────────────────────────────────────┐
│ DH2611140001 · 14/11/2026 23:01            ● Đang giao       │
│──────────────────────────────────────────────────────────────│
│ [ảnh] [ảnh] [ảnh] +2     SSMA RACING HOODIE - RED và 4 sp khác│
│                                                              │
│ Tổng tiền: 1.050.000đ (COD)                                  │
│              [Xem chi tiết]  [Tra cứu vận đơn]  [Mua lại]    │
└──────────────────────────────────────────────────────────────┘
```

- **Đầu thẻ:** mã đơn dễ đọc (`DH…`; đơn cũ không có thì hiện `#` + 8 ký tự), ngày giờ đặt theo giờ Việt Nam, chip trạng thái có chấm màu (dùng lại màu đang dùng ở trang admin).
- **Món:** tối đa 3 ảnh vuông 56px, phần còn lại hiện "+N"; tên món đầu tiên + "và N sản phẩm khác".
- **Tổng tiền** + phương thức thanh toán; dòng phụ nếu có giảm giá: "Đã giảm 40.000đ".
- **Nút theo trạng thái** (chỉ hiện nút hợp lệ, server vẫn kiểm tra lại):

| Trạng thái | Nút |
|---|---|
| Chờ xác nhận, Đã xác nhận | Xem chi tiết · **Hủy đơn** (hỏi xác nhận + chọn lý do) |
| Đang giao | Xem chi tiết · **Tra cứu vận đơn** (khi có mã vận đơn) |
| Hoàn thành, Đã hủy | Xem chi tiết · **Mua lại** (thêm lại các món vào giỏ **theo giá hiện tại**, bỏ qua món đã hết hàng và báo cho khách) |

- Cả thẻ bấm được để mở chi tiết; các nút bên trong không kích hoạt việc mở thẻ.

### 5.4 Trạng thái trống, đang tải, lỗi

- **Trống** (như ảnh mẫu): icon hộp trong vòng tròn xám nhạt, chữ "Bạn chưa có đơn hàng nào" (hoặc "Chưa có đơn ở mục này" khi lọc theo tab), kèm nút viền đen "MUA SẮM NGAY" → `/shop`.
- **Đang tải:** 3 thẻ skeleton.
- **Lỗi:** "Không tải được đơn hàng" + nút "Thử lại"; không xóa dữ liệu đang hiển thị.
- **Phân trang:** nút "Xem thêm đơn" (10 đơn mỗi lần). Không dùng cuộn vô hạn, để chân trang vẫn tới được.

## 6. Chi tiết đơn (`/account/orders/[id]`)

- **Dòng thời gian trạng thái** (dữ liệu `order_status_history` đã có): Đặt hàng → Đã xác nhận → Đang giao → Hoàn tất, mỗi bước có ngày giờ. Đơn hủy thì hiện bước "Đã hủy" màu đỏ kèm lý do.
- Thông tin giao hàng, danh sách món (ảnh, tên, size, số lượng, giá lúc mua), bảng tiền: tạm tính, giảm giá mã, giảm giá thành viên (nếu có), phí ship, tổng.
- Các nút như ở thẻ đơn.

## 7. Các mục trong menu

| Mục | Nội dung |
|---|---|
| Thông tin tài khoản | Xem **mục 7.1** |
| Lịch sử đơn hàng | Mục 5 |
| Địa chỉ đã lưu | Danh sách địa chỉ, đặt mặc định, thêm / sửa / xóa (dùng lại chức năng hiện có) |
| Khách hàng thân thiết | Bảng các hạng và quyền lợi, tiến độ của khách, giải thích cách tính chi tiêu |
| Đổi mật khẩu | Dùng lại form hiện có; tài khoản đăng nhập bằng Google thì hiện hướng dẫn |
| Liên hệ shop | Email, hotline, Messenger **của MAMAIS01** (lấy từ cấu hình chính sách shop, không ghi cứng trong code) |
| Đăng xuất | Hỏi xác nhận |

> **Không** có mục "Đánh giá đơn hàng": shop đã quyết định không làm đánh giá (P1). Tài khoản admin đăng nhập thì vào thẳng `/admin` (đề xuất 5.1 A), không dùng trang này.
### 7.1 Thông tin cá nhân (`/account/profile`)

Bố cục theo ảnh mẫu thứ hai của chủ shop (15/11). Đây là **danh sách các dòng**, không phải form nhiều ô nhập: mỗi dòng ghi tên trường bên trái, giá trị bên phải; bấm vào dòng nào thì sửa riêng dòng đó.

```
Thông tin cá nhân
┌──────────────────────────────────────────────────────────┐
│ Họ và tên                              Nguyễn Văn A   ›  │
│──────────────────────────────────────────────────────────│
│ Ngày sinh                                 07/09/2005  ›  │
│──────────────────────────────────────────────────────────│
│ Giới tính                                        Nam  ›  │
│──────────────────────────────────────────────────────────│
│ Số điện thoại                           0901 234 567  🔒 │
│──────────────────────────────────────────────────────────│
│ Email                                khach@example.com 🔒 │
└──────────────────────────────────────────────────────────┘
[ Đăng xuất ]
```

**Giao diện**
- Một thẻ trắng bo góc 16px; mỗi dòng cao 64px, đường kẻ `#E5E5E5` giữa các dòng (riêng dòng cuối không có).
- Tên trường màu `#111`; giá trị màu `#6B6B6B`, căn phải; dòng sửa được có `›`, dòng bị khóa có biểu tượng 🔒 (`Lock` của lucide). Rê chuột vào dòng sửa được thì nền chuyển `#FAFAFA`.
- Trường chưa có dữ liệu: hiện chữ mờ "Chưa cập nhật" (thay vì để trống).
- Nút **Đăng xuất** đặt dưới thẻ: nền `#F0F0F0`, chữ đậm `#111`, bo góc; bấm thì hỏi "Bạn chắc chắn muốn đăng xuất?".
- Email dài trên điện thoại: cắt bớt ở giữa (`khach…@example.com`), bấm vào thì xem đầy đủ.

**Sửa từng trường**
- Máy tính: mở **hộp thoại nhỏ** ở giữa màn hình. Điện thoại: mở **bảng trượt từ dưới lên** (bottom sheet).
- Trong hộp sửa có 1 ô duy nhất, nút "Lưu" (chỉ sáng khi giá trị đã đổi và hợp lệ) và "Hủy". Lưu xong thì đóng hộp, cập nhật dòng ngay và báo "Đã cập nhật".

| Trường | Sửa được? | Cách sửa và kiểm tra |
|---|---|---|
| **Họ và tên** | Có | 2–100 ký tự, tự bỏ khoảng trắng thừa; không chứa chữ số hay ký tự đặc biệt lạ. Tên mới hiện ngay trên thẻ thành viên. |
| **Ngày sinh** | Có, nhưng **chỉ đặt được 1 lần**; muốn đổi thì liên hệ shop | Chọn ngày dạng `dd/mm/yyyy` (3 ô ngày / tháng / năm trên điện thoại). Không được ở tương lai; tuổi từ 13 trở lên. **Chỉ đặt 1 lần** vì sau này ngày sinh dùng để tặng voucher sinh nhật: tránh việc đổi ngày sinh liên tục để nhận quà nhiều lần (cách các hãng lớn đang làm). Hộp sửa ghi rõ: "Ngày sinh chỉ cập nhật được 1 lần". |
| **Giới tính** | Có | Chọn 1 trong 4: Nam / Nữ / Khác / Không muốn tiết lộ. |
| **Số điện thoại** | 🔒 **Khóa khi đã có** | Chưa có thì cho **thêm 1 lần** (SĐT Việt Nam hợp lệ, chuẩn hóa về dạng `0xxxxxxxxx`). Đã có thì khóa, vì SĐT dùng để tra đơn, nhận diện khách vãng lai khi dùng mã giảm giá và chống bom hàng. Bấm vào 🔒 thì giải thích: "Để đổi số điện thoại, vui lòng liên hệ shop". Đổi SĐT tự phục vụ cần mã OTP qua SMS (tốn phí → để sau, `viec-con-lai.md` mục 7). |
| **Email** | 🔒 **Khóa** | Email là tên đăng nhập. Bấm vào 🔒 thì giải thích: "Email dùng để đăng nhập, không thay đổi được". Có thể làm sau: đổi email bằng mã 6 số gửi tới **email mới** (miễn phí, cùng cơ chế quên mật khẩu, mục 5.4 trong `viec-con-lai.md`). Tài khoản đăng nhập bằng Google: ghi thêm "Đăng nhập bằng Google". |

**Quy tắc chung**
- Server kiểm tra lại mọi trường, không tin giao diện. Trường bị khóa thì API cũng từ chối sửa, không chỉ giao diện ẩn đi.
- Mỗi lần đổi thông tin quan trọng (họ tên, ngày sinh, SĐT) được ghi lại để chăm sóc khách hàng tra cứu khi cần.
- **Địa chỉ giao hàng nằm ở mục "Địa chỉ đã lưu"**, không nằm ở trang này.
- **Đổi mật khẩu nằm ở mục riêng "Đổi mật khẩu"**, giống ảnh mẫu không đặt chung trang.

## 8. Dữ liệu và API cần có

Chỉ **thêm** trường hoặc tham số mới; JSON hiện có giữ nguyên.

| Cần | Hiện trạng | Việc phải làm |
|---|---|---|
| Tổng chi tiêu, hạng, mốc kế tiếp | Chưa có | `GET /api/users/me/membership` (đi cùng chức năng hạng thành viên) |
| Giảm giá thành viên trong đơn (`memberDiscount`, loại khoản giảm đã áp) | Chưa có | Thêm trường khi làm hạng thành viên; tính trong `OrderPricing` cùng giao dịch đặt hàng |
| Ngày sinh, giới tính | Bảng `users` **chưa có** 2 cột này | Flyway V8: thêm `birth_date date` (cho đặt 1 lần), `gender varchar` có `CHECK` (male / female / other / undisclosed); trả thêm trong JSON tài khoản (chỉ thêm trường) |
| Sửa từng trường hồ sơ | `PUT /api/auth/me` sửa nhiều trường một lúc | Chỉ đổi trường được gửi lên (như đã sửa cho sản phẩm ở 5.4a); từ chối sửa email, SĐT đã có, ngày sinh đã đặt |
| Tìm đơn của tôi theo mã / tên sản phẩm | `GET /api/orders/my` chỉ lọc theo trạng thái | Thêm tham số `q` |
| Số đơn theo từng trạng thái | Chưa có | `GET /api/orders/my/counts` → `{pending: 2, confirmed: 0, ...}` |
| Mã đơn dễ đọc `DH…` trong JSON đơn | Có trong CSDL, chưa trả ra API | Thêm trường `orderNumber` |
| Dòng thời gian trạng thái | Có trong CSDL | Thêm `statusHistory` vào chi tiết đơn của chính khách |
| Hủy đơn | API có sẵn | Chỉ làm giao diện |
| Mua lại | — | Giao diện lấy giá và tồn kho hiện tại rồi thêm vào giỏ |

## 9. Trợ năng (accessibility)

- Tab trạng thái dùng `role="tablist"`, `role="tab"`, `aria-selected`; chuyển tab được bằng phím mũi tên.
- Thanh tiến trình có `role="progressbar"` + `aria-valuenow` và nhãn chữ.
- Độ tương phản chữ trên thẻ đen ≥ 4.5:1.
- Menu dùng thẻ `<nav>`; mục đang chọn có `aria-current="page"`.

## 10. Tiêu chí hoàn thành và kiểm thử

- [ ] Bấm ACCOUNT → máy tính mở 2 cột với Lịch sử đơn; điện thoại mở thẻ + menu.
- [ ] Thẻ thành viên đúng số tiền và tiến độ với dữ liệu thật (đối chiếu SQL).
- [ ] 6 tab đúng số đếm; đổi tab thì URL đổi; tải lại trang vẫn đúng tab.
- [ ] Tìm được theo `#mã 8 ký tự`, `DH…`, tên sản phẩm.
- [ ] Nút trên thẻ đơn đúng theo trạng thái; Hủy đơn hoạt động và kho được hoàn.
- [ ] Mua lại: thêm vào giỏ theo giá mới, bỏ món hết hàng và báo cho khách.
- [ ] Thông tin cá nhân: sửa từng dòng; ngày sinh chỉ đặt được 1 lần; SĐT đã có và email bị khóa ở **cả API** (gọi API trực tiếp cũng bị từ chối); tên mới hiện ngay trên thẻ thành viên.
- [ ] Link cũ `/profile`, `/orders/[id]` (kể cả link trong email) vẫn mở đúng trang.
- [ ] Trạng thái trống / đang tải / lỗi hiển thị đúng.
- [ ] Chrome ở 3 cỡ màn hình (1440px, 768px, 390px): không vỡ bố cục, không lỗi JS.
- [ ] Contract API 23/23 (chỉ thêm trường); test backend cho các API mới.

## 11. Ước lượng

| Phần | Công sức |
|---|---|
| Giao diện trang tài khoản + menu + điện thoại | ~1 ngày |
| Lịch sử đơn (tìm kiếm, tab có số đếm, thẻ đơn, mua lại, hủy đơn) + API | ~1 ngày |
| Chi tiết đơn + dòng thời gian | ~0,5 ngày |
| Thông tin cá nhân (danh sách dòng, hộp sửa, ngày sinh / giới tính, V8) | ~0,5 ngày |
| Hạng thành viên (backend + thẻ + trang "Khách hàng thân thiết") | ~1 ngày (xem đề xuất hạng thành viên) |
| **Tổng** | **~3,5–4 ngày** |
