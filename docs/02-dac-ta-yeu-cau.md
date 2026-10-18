# Chương 2: Đặc tả yêu cầu

## 2.1. Xác định tác nhân (Actor)

Hệ thống MAMAIS01 phục vụ ba nhóm tác nhân chính, được xác định dựa trên cơ chế phân quyền thực tế trong mã nguồn (trường `role` của document `User` và cấu hình `SecurityConfig`):

### 2.1.1. Khách vãng lai (Guest)

Khách vãng lai là người truy cập website mà không đăng nhập tài khoản. Hệ thống hỗ trợ chế độ "Guest Mode" được kích hoạt thông qua cookie `guestMode` và middleware Next.js. Trong chế độ này, khách vãng lai chỉ được phép truy cập một số trang nhất định (cửa hàng, chi tiết sản phẩm, giỏ hàng, thanh toán, giới thiệu) và bị chuyển hướng nếu cố truy cập các trang khác. Đặc biệt, khách vãng lai vẫn có thể đặt hàng — khi đó trường `isGuest` trong đơn hàng sẽ được đặt thành `true` và trường `user` sẽ không được gán.

### 2.1.2. Người dùng đã đăng nhập (User)

Người dùng đã đăng nhập là những người có tài khoản trên hệ thống với trường `role = "user"`. Ngoài tất cả các chức năng của khách vãng lai, người dùng đã đăng nhập còn được phép quản lý hồ sơ cá nhân, theo dõi danh sách yêu thích (wishlist), xem lịch sử đơn hàng, hủy đơn hàng, và đánh giá sản phẩm đã mua. Xác thực được thực hiện qua JWT token gắn trong header `Authorization` của mỗi request.

### 2.1.3. Quản trị viên (Admin)

Quản trị viên là người dùng có trường `role = "admin"`. Ngoài toàn bộ chức năng của người dùng thường, quản trị viên có quyền truy cập trang quản trị (`/admin/*`) và các API endpoint được bảo vệ bởi `@PreAuthorize("hasRole('ADMIN')")` hoặc cấu hình `.requestMatchers("/api/admin/**").hasRole("ADMIN")`. Các chức năng quản trị bao gồm quản lý sản phẩm (CRUD), quản lý đơn hàng (cập nhật trạng thái, sửa thông tin giao hàng), quản lý khách hàng (kích hoạt/vô hiệu hóa, thay đổi vai trò), quản lý bộ sưu tập, quản lý mã giảm giá, upload hình ảnh, và xem thống kê/báo cáo doanh thu.

## 2.2. Yêu cầu chức năng

Các yêu cầu chức năng dưới đây được suy ra trực tiếp từ các controller, service, và trang frontend thực tế trong mã nguồn.

### 2.2.1. Quản lý xác thực và tài khoản (AuthController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-AUTH-01 | Đăng ký tài khoản | Người dùng có thể tạo tài khoản mới bằng tên, email và mật khẩu. Hệ thống kiểm tra trùng email, mã hóa mật khẩu bằng BCrypt (strength 12), và trả về JWT token sau khi đăng ký thành công. Mật khẩu yêu cầu tối thiểu 6 ký tự. |
| F-AUTH-02 | Đăng nhập | Người dùng đăng nhập bằng email và mật khẩu. Hệ thống xác thực thông tin, kiểm tra trạng thái tài khoản (`isActive`), và trả về JWT token cùng thông tin người dùng. |
| F-AUTH-03 | Đăng nhập bằng Google | Hệ thống hỗ trợ đăng nhập qua Google OAuth 2.0. Frontend gửi access token từ `@react-oauth/google`, backend xác thực token qua Google userinfo API (`https://www.googleapis.com/oauth2/v3/userinfo`), sau đó tạo tài khoản mới hoặc liên kết với tài khoản đã có. |
| F-AUTH-04 | Xem hồ sơ cá nhân | Người dùng đã đăng nhập có thể xem thông tin hồ sơ bao gồm tên, email, số điện thoại, avatar, danh sách địa chỉ, và danh sách yêu thích. |
| F-AUTH-05 | Cập nhật hồ sơ | Người dùng có thể cập nhật tên, số điện thoại, avatar, và danh sách địa chỉ giao hàng (bao gồm thiết lập địa chỉ mặc định). |
| F-AUTH-06 | Đổi mật khẩu | Người dùng có thể đổi mật khẩu bằng cách cung cấp mật khẩu hiện tại và mật khẩu mới. Hệ thống xác thực mật khẩu cũ trước khi cho phép thay đổi, sau đó trả về JWT token mới. |
| F-AUTH-07 | Quản lý danh sách yêu thích | Người dùng có thể thêm hoặc xóa sản phẩm khỏi danh sách yêu thích (wishlist) bằng cách gọi API toggle. Danh sách wishlist được lưu dưới dạng mảng productId trong document User. |
| F-AUTH-08 | Đăng xuất | Người dùng đăng xuất bằng cách xóa token và thông tin người dùng khỏi Zustand store (phía client). Backend không lưu trạng thái session. |

### 2.2.2. Quản lý sản phẩm (ProductController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-PROD-01 | Duyệt danh sách sản phẩm | Hệ thống hiển thị danh sách sản phẩm có phân trang, hỗ trợ tìm kiếm theo tên và lọc theo nhiều tiêu chí: danh mục (category), giới tính (gender), tình trạng (condition), khoảng giá (minPrice–maxPrice), size có sẵn, và sản phẩm nổi bật (featured). Kết quả có thể sắp xếp theo giá, ngày tạo, số lượng đã bán, hoặc vị trí (position). |
| F-PROD-02 | Xem sản phẩm nổi bật | Trang chủ hiển thị tối đa 10 sản phẩm nổi bật (`isFeatured = true`), sắp xếp theo position. Nếu không có sản phẩm nổi bật, hệ thống tự động hiển thị sản phẩm mới nhất. |
| F-PROD-03 | Xem chi tiết sản phẩm | Người dùng có thể xem chi tiết sản phẩm theo slug hoặc ID, bao gồm mô tả, hình ảnh, giá, các biến thể (size, tồn kho, SKU), bảng hướng dẫn chọn size, và danh sách đánh giá. |
| F-PROD-04 | Xem sản phẩm liên quan | Khi xem chi tiết một sản phẩm, hệ thống gợi ý tối đa 4 sản phẩm cùng danh mục (loại trừ sản phẩm hiện tại). |
| F-PROD-05 | Đánh giá sản phẩm | Người dùng đã đăng nhập có thể đánh giá sản phẩm (rating 1-5 sao và bình luận). Mỗi người dùng chỉ được đánh giá một lần cho mỗi sản phẩm. Hệ thống tự động tính lại điểm trung bình và số lượng đánh giá. |
| F-PROD-06 | Tạo sản phẩm (Admin) | Quản trị viên có thể tạo sản phẩm mới với đầy đủ thông tin. Hệ thống tự động sinh slug từ tên sản phẩm. Yêu cầu bắt buộc: tên, giá, và mô tả. |
| F-PROD-07 | Cập nhật sản phẩm (Admin) | Quản trị viên có thể cập nhật bất kỳ thông tin nào của sản phẩm. Khi thay đổi tên, slug sẽ được tự động tạo lại. |
| F-PROD-08 | Xóa sản phẩm (Admin) | Quản trị viên có thể xóa sản phẩm khỏi hệ thống. |

### 2.2.3. Quản lý giỏ hàng

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-CART-01 | Thêm sản phẩm vào giỏ | Người dùng có thể thêm sản phẩm vào giỏ hàng với thông tin size và màu sắc. Nếu sản phẩm cùng size và màu đã có trong giỏ, hệ thống sẽ cộng dồn số lượng. Giỏ hàng được quản lý hoàn toàn phía client bằng Zustand store, persist vào localStorage. |
| F-CART-02 | Xóa sản phẩm khỏi giỏ | Người dùng có thể xóa từng sản phẩm khỏi giỏ hàng hoặc xóa toàn bộ giỏ hàng. |
| F-CART-03 | Cập nhật số lượng | Người dùng có thể tăng hoặc giảm số lượng sản phẩm trong giỏ. Khi số lượng giảm về 0, sản phẩm tự động bị xóa khỏi giỏ. |
| F-CART-04 | Tính tổng tiền | Hệ thống tự động tính tạm tính (subtotal), phí vận chuyển (miễn phí khi đơn hàng đạt ngưỡng 500.000đ), giảm giá từ coupon, và tổng cộng. |

### 2.2.4. Quản lý đơn hàng (OrderController, AdminOrderController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-ORDER-01 | Đặt hàng | Cả người dùng đã đăng nhập và khách vãng lai đều có thể đặt hàng. Quy trình bao gồm: nhập thông tin giao hàng (họ tên, điện thoại, email, địa chỉ đầy đủ theo tỉnh/huyện/xã), chọn phương thức thanh toán (COD hoặc chuyển khoản ngân hàng), áp dụng mã giảm giá (nếu có). Hệ thống xác minh tồn kho, trừ stock, tính tổng tiền, và gửi email xác nhận. |
| F-ORDER-02 | Xem danh sách đơn hàng | Người dùng đã đăng nhập có thể xem lịch sử đơn hàng của mình, hỗ trợ lọc theo trạng thái và phân trang. |
| F-ORDER-03 | Xem chi tiết đơn hàng | Người dùng có thể xem chi tiết đơn hàng bao gồm danh sách sản phẩm, thông tin giao hàng, trạng thái đơn hàng, và thông tin thanh toán. Hệ thống kiểm tra quyền sở hữu — chỉ chủ đơn hàng hoặc admin mới được xem. |
| F-ORDER-04 | Hủy đơn hàng | Người dùng có thể hủy đơn hàng khi đơn còn ở trạng thái "pending" hoặc "confirmed". Khi hủy, hệ thống tự động hoàn trả tồn kho (stock) cho các sản phẩm trong đơn. |
| F-ORDER-05 | Quản lý đơn hàng (Admin) | Quản trị viên có thể xem tất cả đơn hàng, lọc theo trạng thái đơn hàng và trạng thái thanh toán, tìm kiếm theo mã coupon, và sắp xếp theo nhiều tiêu chí. |
| F-ORDER-06 | Cập nhật trạng thái đơn hàng (Admin) | Quản trị viên có thể cập nhật trạng thái đơn hàng (`orderStatus`) và trạng thái thanh toán (`paymentStatus`). Khi chuyển sang "completed", hệ thống ghi nhận thời gian giao hàng. Khi chuyển sang "cancelled", hệ thống hoàn trả tồn kho. Khi chuyển sang "confirmed" hoặc "shipping", hệ thống gửi email thông báo cho khách hàng. |
| F-ORDER-07 | Cập nhật thông tin giao hàng (Admin) | Quản trị viên có thể sửa thông tin giao hàng của đơn hàng (họ tên, email, điện thoại, địa chỉ, ghi chú). |

### 2.2.5. Quản lý mã giảm giá (CouponController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-COUPON-01 | Áp dụng mã giảm giá | Người dùng nhập mã giảm giá tại trang checkout. Hệ thống kiểm tra tính hợp lệ (mã tồn tại, còn hoạt động, chưa hết hạn, chưa đạt giới hạn sử dụng, đơn hàng đạt giá trị tối thiểu) và tính số tiền giảm. Hỗ trợ hai loại: giảm theo phần trăm (có giới hạn mức giảm tối đa) và giảm cố định. |
| F-COUPON-02 | Quản lý mã giảm giá (Admin) | Quản trị viên có thể tạo, sửa, xóa, và bật/tắt mã giảm giá. Mỗi coupon bao gồm thông tin: mã code, loại giảm giá, giá trị giảm, giá trị đơn tối thiểu, mức giảm tối đa, giới hạn số lần sử dụng, và ngày hết hạn. |

### 2.2.6. Quản lý bộ sưu tập (CollectionController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-COLL-01 | Xem bộ sưu tập | Trang chủ hiển thị danh sách bộ sưu tập dưới dạng carousel. Mỗi bộ sưu tập gồm tiêu đề, hình ảnh và đường dẫn liên kết. Chỉ các bộ sưu tập có `isActive = true` được hiển thị cho người dùng. |
| F-COLL-02 | Quản lý bộ sưu tập (Admin) | Quản trị viên có thể tạo, sửa, xóa bộ sưu tập. Có thể thiết lập thứ tự hiển thị bằng trường `position`. |

### 2.2.7. Thống kê và báo cáo (AdminOrderController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-STAT-01 | Thống kê tổng quan | Dashboard quản trị hiển thị các chỉ số: tổng doanh thu, tổng đơn hàng, đơn hàng chờ xử lý, và tổng sản phẩm. |
| F-STAT-02 | Báo cáo chi tiết | Trang báo cáo cung cấp biểu đồ doanh thu theo ngày (trong N ngày gần nhất), danh sách sản phẩm bán chạy nhất (top 5), và phân bổ đơn hàng theo trạng thái. |

### 2.2.8. Upload hình ảnh (UploadController)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-UPLOAD-01 | Upload hình ảnh (Admin) | Quản trị viên có thể upload hình ảnh sản phẩm lên Cloudinary. Hệ thống sinh public_id duy nhất (UUID), lưu ảnh vào folder `mamais01`, và trả về URL bảo mật (secure_url). |

### 2.2.9. Quản lý khách hàng (AuthController — Admin endpoints)

| Mã | Yêu cầu | Mô tả chi tiết |
|---|---|---|
| F-USER-01 | Xem danh sách khách hàng (Admin) | Quản trị viên có thể xem danh sách tất cả người dùng, hỗ trợ phân trang và tìm kiếm theo tên hoặc email. |
| F-USER-02 | Kích hoạt/vô hiệu hóa tài khoản (Admin) | Quản trị viên có thể toggle trạng thái `isActive` của người dùng. Tài khoản admin không thể bị vô hiệu hóa. Người dùng bị vô hiệu hóa sẽ không thể đăng nhập. |
| F-USER-03 | Thay đổi vai trò (Admin) | Quản trị viên có thể thay đổi role của người dùng giữa "user" và "admin". |
| F-USER-04 | Cập nhật thông tin người dùng (Admin) | Quản trị viên có thể sửa tên, email, và số điện thoại của người dùng. Hệ thống kiểm tra email không bị trùng khi thay đổi. |

## 2.3. Yêu cầu phi chức năng

### 2.3.1. Bảo mật

Hệ thống triển khai một cơ chế bảo mật nhiều lớp, bao gồm:

Về mặt xác thực, hệ thống sử dụng JSON Web Token (JWT) với thuật toán HMAC-SHA. Token được sinh bởi `JwtTokenProvider` với thời gian hết hạn có thể cấu hình, và được truyền trong header `Authorization: Bearer <token>` của mỗi request. `JwtAuthFilter` — một filter kế thừa `OncePerRequestFilter` — chịu trách nhiệm trích xuất, xác thực token, truy vấn thông tin người dùng từ MongoDB, và thiết lập `SecurityContext` với quyền hạn tương ứng (`ROLE_USER` hoặc `ROLE_ADMIN`) cho mỗi request.

Về mặt phân quyền, hệ thống áp dụng mô hình Role-Based Access Control (RBAC) với hai vai trò: `user` và `admin`. Phân quyền được thực hiện ở hai tầng: tầng SecurityConfig (cấu hình `authorizeHttpRequests` phân chia endpoint public, authenticated, và admin) và tầng controller (annotation `@PreAuthorize("hasRole('ADMIN')")` trên các method cụ thể).

Mật khẩu người dùng được mã hóa bằng thuật toán BCrypt với strength factor 12, đảm bảo không thể khôi phục mật khẩu gốc từ chuỗi hash. Trường `password` trong model `User` được đánh dấu `@JsonIgnore` để không bao giờ xuất hiện trong response API.

Hệ thống được cấu hình CORS (Cross-Origin Resource Sharing) để chỉ cho phép request từ các origin được phép, đồng thời disable CSRF do sử dụng stateless JWT authentication. Session management được thiết lập là `STATELESS` — server không lưu bất kỳ session nào.

Ở phía frontend, Axios interceptor tự động xử lý response 401 (Unauthorized) bằng cách xóa token khỏi localStorage và chuyển hướng người dùng về trang đăng nhập.

### 2.3.2. Xác thực dữ liệu đầu vào (Validation)

Hệ thống sử dụng Jakarta Validation annotations để xác thực dữ liệu đầu vào ở tầng DTO. Cụ thể, `LoginRequest` yêu cầu email hợp lệ (`@Email`) và mật khẩu không rỗng (`@NotBlank`). `RegisterRequest` bổ sung thêm ràng buộc `@Size(min = 6)` cho mật khẩu. Toàn bộ lỗi validation được xử lý tập trung bởi `GlobalExceptionHandler`, trả về response thống nhất dạng `{ "message": "..." }`.

### 2.3.3. Xử lý lỗi tập trung

Hệ thống triển khai xử lý lỗi tập trung thông qua `GlobalExceptionHandler` (`@RestControllerAdvice`), bao gồm bốn loại exception: `ApiException` (lỗi nghiệp vụ với HTTP status tùy chỉnh), `MethodArgumentNotValidException` (lỗi validation), `AccessDeniedException` (lỗi phân quyền), và `Exception` chung (lỗi hệ thống). Tất cả đều trả về response dạng JSON thống nhất `{ "message": "..." }`, nhất quán với format của frontend.

### 2.3.4. Hiệu suất và khả năng mở rộng

Toàn bộ các API trả về danh sách đều hỗ trợ phân trang (pagination) thông qua Spring Data `Pageable`, giảm tải cho cả server và client. Hệ thống sử dụng MongoDB index trên các trường thường xuyên được truy vấn (`email` trong User, `slug` trong Product, `code` trong Coupon). Email xác nhận đơn hàng được gửi bất đồng bộ (`@Async`) để không block luồng xử lý chính. Hình ảnh được lưu trữ và phân phối qua Cloudinary CDN, giảm tải băng thông cho server.

### 2.3.5. Giao diện người dùng

Giao diện được thiết kế responsive, hoạt động tốt trên cả máy tính và thiết bị di động. Hệ thống sử dụng TailwindCSS cho styling, Framer Motion cho các hiệu ứng chuyển động, và Embla Carousel cho các slider. Thông báo người dùng được xử lý qua React Hot Toast. Giao diện tuân theo phong cách tối giản (minimalist) đặc trưng của các thương hiệu thời trang cao cấp.

### 2.3.6. Gửi email

Hệ thống tích hợp Spring Mail để gửi email HTML xác nhận đơn hàng (chứa chi tiết sản phẩm, thông tin giao hàng, tổng tiền) và thông báo cập nhật trạng thái đơn hàng (khi chuyển sang "confirmed" hoặc "shipping"). Email được gửi bất đồng bộ qua annotation `@Async`.
