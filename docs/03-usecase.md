# Chương 3: Đặc tả Use Case

## 3.1. Sơ đồ Use Case tổng quan

Sơ đồ dưới đây mô tả toàn bộ các use case chính của hệ thống, phân chia theo ba nhóm tác nhân: Khách vãng lai (Guest), Người dùng (User), và Quản trị viên (Admin).

```mermaid
graph LR
    subgraph "Khách vãng lai (Guest)"
        G1["UC-01: Duyệt sản phẩm"]
        G2["UC-02: Xem chi tiết sản phẩm"]
        G3["UC-03: Tìm kiếm & lọc sản phẩm"]
        G4["UC-04: Quản lý giỏ hàng"]
        G5["UC-05: Đặt hàng (Guest)"]
        G6["UC-06: Áp dụng mã giảm giá"]
        G7["UC-07: Xem bộ sưu tập"]
    end

    subgraph "Người dùng (User)"
        U1["UC-08: Đăng ký"]
        U2["UC-09: Đăng nhập"]
        U3["UC-10: Đăng nhập Google"]
        U4["UC-11: Quản lý hồ sơ"]
        U5["UC-12: Đổi mật khẩu"]
        U6["UC-13: Toggle Wishlist"]
        U7["UC-14: Đặt hàng (User)"]
        U8["UC-15: Xem lịch sử đơn hàng"]
        U9["UC-16: Xem chi tiết đơn hàng"]
        U10["UC-17: Hủy đơn hàng"]
        U11["UC-18: Đánh giá sản phẩm"]
        U12["UC-19: Đăng xuất"]
    end

    subgraph "Quản trị viên (Admin)"
        A1["UC-20: CRUD sản phẩm"]
        A2["UC-21: Quản lý đơn hàng"]
        A3["UC-22: Cập nhật trạng thái đơn"]
        A4["UC-23: Quản lý khách hàng"]
        A5["UC-24: CRUD bộ sưu tập"]
        A6["UC-25: CRUD mã giảm giá"]
        A7["UC-26: Upload hình ảnh"]
        A8["UC-27: Xem thống kê"]
        A9["UC-28: Xem báo cáo"]
    end
```

## 3.2. Đặc tả Use Case dạng bảng

### UC-01: Duyệt sản phẩm

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Duyệt sản phẩm |
| **Tác nhân** | Guest, User, Admin |
| **Mô tả** | Người dùng xem danh sách sản phẩm trên trang cửa hàng (`/shop`), có hỗ trợ phân trang |
| **Điều kiện tiên quyết** | Không |
| **Luồng chính** | 1. Người dùng truy cập trang `/shop`. 2. Hệ thống gọi `GET /api/products` với tham số phân trang mặc định (page=1, limit=12). 3. Backend truy vấn MongoDB qua `ProductRepositoryCustomImpl.findProductsWithFilters()`, chỉ trả về sản phẩm có `isActive = true` (trừ khi admin). 4. Frontend hiển thị danh sách sản phẩm dưới dạng grid (2 cột mobile, 4 cột desktop) bằng component `ProductCard`. |
| **Luồng phụ** | Người dùng click vào pagination để chuyển trang |
| **Kết quả** | Hiển thị danh sách sản phẩm với ảnh, tên, giá, trạng thái giảm giá |

### UC-03: Tìm kiếm và lọc sản phẩm

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Tìm kiếm và lọc sản phẩm |
| **Tác nhân** | Guest, User, Admin |
| **Mô tả** | Người dùng tìm kiếm và lọc sản phẩm theo nhiều tiêu chí |
| **Điều kiện tiên quyết** | Không |
| **Luồng chính** | 1. Người dùng nhập từ khóa vào thanh tìm kiếm và/hoặc chọn bộ lọc (danh mục, giới tính, tình trạng, khoảng giá, size) từ `FilterSidebar`. 2. Frontend gọi `GET /api/products` với các query params tương ứng. 3. Backend áp dụng filter bằng MongoDB Query trong `ProductRepositoryCustomImpl`, kết hợp regex cho search, `$in` cho multi-select, và `$gte`/`$lte` cho khoảng giá. 4. Kết quả trả về có phân trang, frontend cập nhật URL params và hiển thị. |
| **Luồng phụ** | Người dùng chọn sắp xếp (theo giá, mới nhất, bán chạy) từ `SortSidebar` |
| **Kết quả** | Danh sách sản phẩm được lọc và sắp xếp theo tiêu chí đã chọn |

### UC-05: Đặt hàng (Guest)

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Đặt hàng với tư cách khách vãng lai |
| **Tác nhân** | Guest |
| **Mô tả** | Khách vãng lai đặt hàng mà không cần đăng nhập |
| **Điều kiện tiên quyết** | Giỏ hàng có ít nhất 1 sản phẩm |
| **Luồng chính** | 1. Khách vãng lai truy cập `/checkout`. 2. Nhập thông tin giao hàng (họ tên, SĐT, email, địa chỉ tỉnh/huyện/xã lấy từ API provinces, ghi chú). 3. Chọn phương thức thanh toán (COD hoặc chuyển khoản). 4. Nhấn "Đặt hàng ngay". 5. Frontend gọi `POST /api/orders`, backend nhận `currentUser = null`, set `isGuest = true`. 6. Backend xác minh tồn kho, trừ stock, tính tổng, lưu đơn hàng, gửi email xác nhận. 7. Frontend hiển thị modal thông báo đặt hàng thành công (GuestSuccessModal) với mã đơn hàng. |
| **Luồng ngoại lệ** | a. Sản phẩm hết hàng → trả về lỗi 400 "không đủ hàng trong kho". b. Thiếu thông tin giao hàng → frontend validate trước khi submit. c. Ghi chú không chứa đủ 10 chữ số (để lại SĐT Zalo) → hiển thị modal nhắc nhở. |
| **Kết quả** | Đơn hàng được tạo thành công, email xác nhận được gửi |

### UC-09: Đăng nhập

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Đăng nhập |
| **Tác nhân** | User, Admin |
| **Mô tả** | Người dùng đăng nhập bằng email và mật khẩu |
| **Điều kiện tiên quyết** | Có tài khoản trên hệ thống |
| **Luồng chính** | 1. Người dùng truy cập `/auth` và điền form đăng nhập. 2. Frontend gọi `POST /api/auth/login` với `{ email, password }`. 3. Backend tìm user theo email, so sánh mật khẩu bằng `BCryptPasswordEncoder.matches()`. 4. Kiểm tra `isActive = true`. 5. Sinh JWT token qua `JwtTokenProvider.generateToken(userId)`. 6. Trả về `{ success: true, token, user }`. 7. Frontend lưu token và user vào Zustand store (persist vào localStorage), chuyển hướng về trang chủ. |
| **Luồng ngoại lệ** | a. Email không tồn tại → "Invalid email or password" (401). b. Mật khẩu sai → "Invalid email or password" (401). c. Tài khoản bị vô hiệu hóa → "Account has been deactivated" (403). |
| **Kết quả** | Người dùng đăng nhập thành công, JWT token được cấp |

### UC-14: Đặt hàng (User)

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Đặt hàng với tư cách người dùng đã đăng nhập |
| **Tác nhân** | User |
| **Mô tả** | Người dùng đã đăng nhập đặt hàng, đơn hàng được liên kết với tài khoản |
| **Điều kiện tiên quyết** | Đã đăng nhập, giỏ hàng có ít nhất 1 sản phẩm |
| **Luồng chính** | 1. Người dùng truy cập `/checkout`, form tự động điền thông tin từ địa chỉ mặc định. 2. Nhập/sửa thông tin giao hàng, chọn phương thức thanh toán, áp dụng mã giảm giá nếu có. 3. Nhấn "Đặt hàng ngay". 4. Frontend gọi `POST /api/orders` với Bearer token. 5. Backend set `user = currentUser.getId()`, `isGuest = false`. 6. Xử lý coupon: tìm coupon, kiểm tra hợp lệ, tính giảm giá, cập nhật `usedCount` và `usedBy`. 7. Tính phí ship: miễn phí nếu `itemsPrice >= 500000`, ngược lại `30000đ`. 8. Lưu đơn hàng, gửi email. 9. Nếu user chưa có phone, đồng bộ từ shippingInfo. 10. Frontend chuyển hướng đến `/orders/{orderId}`. |
| **Luồng ngoại lệ** | Tương tự UC-05 |
| **Kết quả** | Đơn hàng được tạo và liên kết với tài khoản người dùng |

### UC-17: Hủy đơn hàng

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Hủy đơn hàng |
| **Tác nhân** | User |
| **Mô tả** | Người dùng hủy đơn hàng của mình khi đơn còn ở trạng thái cho phép |
| **Điều kiện tiên quyết** | Đã đăng nhập, đơn hàng thuộc về user, trạng thái đơn là "pending" hoặc "confirmed" |
| **Luồng chính** | 1. Người dùng xem chi tiết đơn hàng, nhấn nút "Hủy đơn". 2. Nhập lý do hủy. 3. Frontend gọi `PUT /api/orders/{id}/cancel`. 4. Backend kiểm tra quyền sở hữu và trạng thái. 5. Set `orderStatus = "cancelled"`, ghi nhận `cancelledAt` và `cancelledReason`. 6. Gọi `restoreStock()` — duyệt qua từng item, tìm product và variant tương ứng, cộng lại stock và giảm `sold`. 7. Trả về đơn hàng đã cập nhật. |
| **Luồng ngoại lệ** | a. Đơn không phải của user → 403 Forbidden. b. Đơn ở trạng thái "shipping" hoặc "completed" → 400 "Cannot cancel order at this stage". |
| **Kết quả** | Đơn hàng bị hủy, tồn kho được hoàn trả |

### UC-18: Đánh giá sản phẩm

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Đánh giá sản phẩm |
| **Tác nhân** | User |
| **Mô tả** | Người dùng đánh giá sản phẩm với số sao và bình luận |
| **Điều kiện tiên quyết** | Đã đăng nhập |
| **Luồng chính** | 1. Người dùng xem chi tiết sản phẩm, cuộn đến phần đánh giá. 2. Chọn số sao (1-5) và nhập bình luận. 3. Frontend gọi `POST /api/products/{id}/reviews`. 4. Backend gán `user = currentUser.getId()` và `name = currentUser.getName()`. 5. Kiểm tra user chưa đánh giá sản phẩm này. 6. Thêm review vào mảng `reviews` của Product. 7. Tính lại `numReviews` và `rating` (trung bình). 8. Lưu product. |
| **Luồng ngoại lệ** | Đã đánh giá rồi → 400 "You have already reviewed this product" |
| **Kết quả** | Review được thêm, rating sản phẩm được cập nhật |

### UC-20: CRUD sản phẩm (Admin)

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Quản lý sản phẩm |
| **Tác nhân** | Admin |
| **Mô tả** | Quản trị viên tạo, xem, sửa, xóa sản phẩm |
| **Điều kiện tiên quyết** | Đã đăng nhập với role "admin" |
| **Luồng chính** | 1. Admin truy cập `/admin/products`. 2. Xem danh sách sản phẩm (gọi `GET /api/products?admin=true` để hiện cả sản phẩm inactive). 3. Tạo mới: điền form sản phẩm (tên, giá, mô tả, danh mục, giới tính, variants, images, sizeGuide), gọi `POST /api/products`. 4. Sửa: chọn sản phẩm, sửa thông tin, gọi `PUT /api/products/{id}`. 5. Xóa: chọn sản phẩm, xác nhận, gọi `DELETE /api/products/{id}`. |
| **Luồng ngoại lệ** | a. Thiếu tên/giá/mô tả khi tạo → 400. b. Sản phẩm không tồn tại → 404. |
| **Kết quả** | Sản phẩm được tạo/cập nhật/xóa thành công |

### UC-22: Cập nhật trạng thái đơn hàng (Admin)

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Cập nhật trạng thái đơn hàng |
| **Tác nhân** | Admin |
| **Mô tả** | Quản trị viên thay đổi trạng thái đơn hàng và trạng thái thanh toán |
| **Điều kiện tiên quyết** | Đã đăng nhập với role "admin" |
| **Luồng chính** | 1. Admin truy cập `/admin/orders`, chọn đơn hàng. 2. Cập nhật `orderStatus` (pending → confirmed → shipping → completed) và/hoặc `paymentStatus` (pending → paid). 3. Frontend gọi `PUT /api/admin/orders/{id}/status`. 4. Backend xử lý: nếu "completed" → set `deliveredAt`; nếu "cancelled" → `restoreStock()` + set `cancelledAt`; nếu "confirmed"/"shipping" → gửi email thông báo cho khách. |
| **Kết quả** | Trạng thái đơn hàng được cập nhật, thông báo email được gửi nếu applicable |

### UC-27: Xem thống kê Dashboard (Admin)

| Thuộc tính | Nội dung |
|---|---|
| **Tên** | Xem thống kê tổng quan |
| **Tác nhân** | Admin |
| **Mô tả** | Quản trị viên xem các chỉ số kinh doanh tổng quan |
| **Điều kiện tiên quyết** | Đã đăng nhập với role "admin" |
| **Luồng chính** | 1. Admin truy cập `/admin`. 2. Frontend gọi `GET /api/admin/orders/stats`. 3. Backend tính: tổng đơn hàng (`orderRepository.count()`), đơn chờ xử lý (`countByOrderStatus("pending")`), tổng sản phẩm (`productRepository.count()`), tổng doanh thu (tổng `totalPrice` của đơn không bị hủy). 4. Frontend hiển thị dashboard với các thẻ thống kê. |
| **Kết quả** | Hiển thị dashboard thống kê tổng quan |

## 3.3. Sơ đồ Use Case theo nhóm chức năng

### 3.3.1. Use Case — Xác thực và tài khoản

```mermaid
graph TB
    subgraph "Xác thực & Tài khoản"
        UC08["UC-08: Đăng ký"]
        UC09["UC-09: Đăng nhập"]
        UC10["UC-10: Đăng nhập Google"]
        UC11["UC-11: Quản lý hồ sơ"]
        UC12["UC-12: Đổi mật khẩu"]
        UC13["UC-13: Toggle Wishlist"]
        UC19["UC-19: Đăng xuất"]
    end

    User(("Người dùng"))
    Admin(("Quản trị viên"))
    Guest(("Khách vãng lai"))

    Guest --> UC08
    Guest --> UC09
    Guest --> UC10

    User --> UC09
    User --> UC10
    User --> UC11
    User --> UC12
    User --> UC13
    User --> UC19

    Admin --> UC09
    Admin --> UC11
```

### 3.3.2. Use Case — Mua sắm và đơn hàng

```mermaid
graph TB
    subgraph "Mua sắm & Đơn hàng"
        UC01["UC-01: Duyệt sản phẩm"]
        UC02["UC-02: Xem chi tiết SP"]
        UC03["UC-03: Tìm kiếm & lọc"]
        UC04["UC-04: Quản lý giỏ hàng"]
        UC05["UC-05: Đặt hàng - Guest"]
        UC06["UC-06: Áp dụng coupon"]
        UC14["UC-14: Đặt hàng - User"]
        UC15["UC-15: Xem lịch sử đơn"]
        UC16["UC-16: Xem chi tiết đơn"]
        UC17["UC-17: Hủy đơn hàng"]
        UC18["UC-18: Đánh giá SP"]
    end

    Guest(("Khách vãng lai"))
    User(("Người dùng"))

    Guest --> UC01
    Guest --> UC02
    Guest --> UC03
    Guest --> UC04
    Guest --> UC05
    Guest --> UC06

    User --> UC01
    User --> UC02
    User --> UC03
    User --> UC04
    User --> UC06
    User --> UC14
    User --> UC15
    User --> UC16
    User --> UC17
    User --> UC18
```

### 3.3.3. Use Case — Quản trị

```mermaid
graph TB
    subgraph "Quản trị hệ thống"
        UC20["UC-20: CRUD sản phẩm"]
        UC21["UC-21: Quản lý đơn hàng"]
        UC22["UC-22: Cập nhật trạng thái đơn"]
        UC23["UC-23: Quản lý khách hàng"]
        UC24["UC-24: CRUD bộ sưu tập"]
        UC25["UC-25: CRUD mã giảm giá"]
        UC26["UC-26: Upload hình ảnh"]
        UC27["UC-27: Xem thống kê"]
        UC28["UC-28: Xem báo cáo"]
    end

    Admin(("Quản trị viên"))

    Admin --> UC20
    Admin --> UC21
    Admin --> UC22
    Admin --> UC23
    Admin --> UC24
    Admin --> UC25
    Admin --> UC26
    Admin --> UC27
    Admin --> UC28
```
