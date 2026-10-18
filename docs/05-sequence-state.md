# Chương 5: Sơ đồ tuần tự và sơ đồ trạng thái

## 5.1. Sơ đồ tuần tự (Sequence Diagram)

### 5.1.1. Luồng đăng nhập (qua JwtAuthFilter)

Sơ đồ dưới đây mô tả chi tiết luồng đăng nhập của người dùng và cơ chế xác thực JWT trong các request tiếp theo, dựa trên logic thực tế trong `AuthController.login()`, `AuthService.login()`, `JwtTokenProvider`, và `JwtAuthFilter`.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant FE as Frontend (Next.js)
    participant Store as Zustand AuthStore
    participant Axios as Axios Interceptor
    participant BE as AuthController
    participant AS as AuthService
    participant PE as PasswordEncoder
    participant JWT as JwtTokenProvider
    participant DB as MongoDB (users)
    participant Filter as JwtAuthFilter
    participant SC as SecurityContext

    Note over User, DB: Bước 1 — Đăng nhập
    User->>FE: Nhập email + password, nhấn Đăng nhập
    FE->>Store: Gọi login(credentials)
    Store->>Axios: POST /api/auth/login {email, password}
    Axios->>BE: Forward request
    BE->>AS: login(LoginRequest)
    AS->>DB: findByEmail(email.toLowerCase().trim())
    DB-->>AS: User document (hoặc null)
    
    alt Email không tồn tại
        AS-->>BE: throw ApiException.unauthorized("Invalid email or password")
        BE-->>Axios: 401 {message: "Invalid email or password"}
        Axios-->>Store: Error response
        Store-->>FE: {success: false, message: "..."}
        FE-->>User: Hiển thị toast lỗi
    else Email tồn tại
        AS->>PE: matches(rawPassword, user.getPassword())
        PE-->>AS: boolean result
        
        alt Mật khẩu sai
            AS-->>BE: throw ApiException.unauthorized(...)
            BE-->>Axios: 401
        else Mật khẩu đúng
            AS->>AS: Kiểm tra user.isActive()
            alt Tài khoản bị vô hiệu hóa
                AS-->>BE: throw ApiException.forbidden("Account has been deactivated")
                BE-->>Axios: 403
            else Tài khoản hoạt động
                AS->>JWT: generateToken(user.getId())
                JWT-->>AS: JWT token string
                AS->>AS: AuthResponse.of(token, user) → tạo UserDto
                AS-->>BE: AuthResponse {success, token, user}
                BE-->>Axios: 200 {success: true, token: "...", user: {...}}
                Axios-->>Store: Response data
                Store->>Store: set({user: data.user, token: data.token})
                Store->>Store: Persist vào localStorage (key: "auth-store")
                Store-->>FE: {success: true}
                FE-->>User: Chuyển hướng về trang chủ
            end
        end
    end

    Note over User, SC: Bước 2 — Request có xác thực (ví dụ: GET /api/auth/me)
    User->>FE: Truy cập trang Profile
    FE->>Axios: GET /api/auth/me
    Axios->>Axios: Request Interceptor: đọc localStorage("auth-store"), parse JSON, lấy token
    Axios->>Axios: Gắn header Authorization: Bearer {token}
    Axios->>Filter: Forward request với Bearer token

    Filter->>Filter: extractToken(request) → lấy token từ header
    Filter->>JWT: validateToken(token)
    JWT->>JWT: Jwts.parser().verifyWith(key).parseSignedClaims(token)
    JWT-->>Filter: true (hợp lệ)
    
    Filter->>JWT: getUserIdFromToken(token)
    JWT-->>Filter: userId (String)
    
    Filter->>DB: findById(userId)
    DB-->>Filter: User document
    
    Filter->>Filter: Kiểm tra user != null && user.isActive()
    Filter->>Filter: Tạo authority: "ROLE_" + user.getRole().toUpperCase()
    Filter->>SC: Tạo UsernamePasswordAuthenticationToken(user, null, authorities)
    Filter->>SC: SecurityContextHolder.getContext().setAuthentication(auth)
    
    Filter->>BE: Tiếp tục filterChain.doFilter()
    BE->>BE: @AuthenticationPrincipal User currentUser → lấy từ SecurityContext
    BE-->>Axios: 200 {success: true, user: {...}}
    Axios-->>FE: Response
    FE-->>User: Hiển thị thông tin profile
```

### 5.1.2. Luồng đặt hàng

Sơ đồ dưới đây mô tả luồng đặt hàng hoàn chỉnh, bao gồm xác minh tồn kho, xử lý coupon, tính giá, và gửi email, dựa trên logic thực tế trong `OrderController.createOrder()` và `OrderService.createOrder()`.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant FE as CheckoutPage
    participant Cart as CartStore
    participant API as OrderController
    participant OS as OrderService
    participant PR as ProductRepository
    participant CR as CouponRepository
    participant OR as OrderRepository
    participant UR as UserRepository
    participant Email as EmailService

    User->>FE: Điền form checkout, nhấn "Đặt hàng ngay"
    FE->>FE: Validate form (fullName, phone, street, province, district, ward)
    FE->>FE: Kiểm tra ghi chú có đủ 10 chữ số (SĐT Zalo)
    
    alt Ghi chú không đủ số
        FE-->>User: Hiển thị COD Notice Modal
    else Validation OK
        FE->>Cart: Lấy items, coupon, discountAmount
        FE->>API: POST /api/orders {items, shippingInfo, paymentMethod, couponCode}
        
        API->>OS: createOrder(orderRequest, currentUser)
        
        OS->>OS: Kiểm tra items không rỗng
        OS->>OS: Kiểm tra shippingInfo không null
        
        alt currentUser != null (đã đăng nhập)
            OS->>OS: Set user = currentUser.getId(), isGuest = false
            OS->>OS: Đồng bộ phone nếu user chưa có
            OS->>UR: save(currentUser) nếu cần cập nhật phone
        else currentUser == null (guest)
            OS->>OS: Set isGuest = true
        end
        
        Note over OS, PR: Xác minh tồn kho từng item
        loop Với mỗi OrderItem
            OS->>PR: findById(item.product)
            PR-->>OS: Product document
            OS->>OS: Tìm Variant theo item.size
            
            alt Size không tồn tại
                OS-->>API: throw 400 "Không tìm thấy size..."
            else Stock không đủ
                OS-->>API: throw 400 "Sản phẩm ... không đủ hàng"
            else OK
                OS->>OS: variant.stock -= item.qty
                OS->>OS: product.sold += item.qty
                OS->>PR: save(product)
                OS->>OS: itemsPrice += item.price * item.qty
            end
        end
        
        OS->>OS: Tính shippingPrice (0 nếu itemsPrice >= 500000, else 30000)
        
        Note over OS, CR: Xử lý coupon
        alt couponCode không rỗng
            OS->>CR: findByCodeIgnoreCaseAndIsActiveTrue(couponCode)
            CR-->>OS: Optional Coupon
            
            alt Coupon hợp lệ (chưa hết hạn, chưa hết lượt, đủ min order)
                OS->>OS: Tính discountAmount (percent hoặc fixed)
                OS->>OS: coupon.usedCount++, coupon.usedBy.add(userId)
                OS->>CR: save(coupon)
            end
        end
        
        OS->>OS: totalPrice = itemsPrice + shippingPrice - discountAmount
        OS->>OR: save(orderRequest)
        OR-->>OS: Created Order (with generated _id)
        
        OS->>Email: sendOrderConfirmationEmail(order) [@Async]
        Email->>Email: Xây dựng HTML template với chi tiết đơn hàng
        Email->>Email: Gửi email qua JavaMailSender (bất đồng bộ)
        
        OS-->>API: return createdOrder
        API-->>FE: 201 {success: true, order: {...}}
        
        FE->>Cart: clearCart() — xóa items, coupon, discountAmount
        
        alt Đã đăng nhập
            FE-->>User: Chuyển hướng đến /orders/{orderId}
        else Guest
            FE-->>User: Hiển thị GuestSuccessModal với mã đơn hàng
        end
    end
```

### 5.1.3. Luồng thanh toán chuyển khoản

Sơ đồ dưới đây mô tả luồng thanh toán bằng chuyển khoản ngân hàng, dựa trên logic thực tế trong `CheckoutPage.jsx` và `AdminOrderController`.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant FE as CheckoutPage
    participant VietQR as VietQR API
    participant Zalo as Zalo (Xác nhận)
    actor Admin as Quản trị viên
    participant AdminFE as Admin Dashboard
    participant API as AdminOrderController
    participant OS as OrderService
    participant Email as EmailService

    User->>FE: Chọn phương thức "Chuyển khoản ngân hàng"
    FE->>FE: Hiển thị panel thông tin chuyển khoản
    
    FE->>VietQR: Sinh QR URL với params (acc, bank, amount, addInfo)
    VietQR-->>FE: Ảnh QR code thanh toán
    
    FE-->>User: Hiển thị mã QR + thông tin tài khoản (Vietcombank, STK, chủ TK)
    FE-->>User: Hiển thị mã QR Zalo để xác nhận
    
    User->>User: Quét QR / chuyển khoản thủ công
    User->>Zalo: Gửi ảnh chụp giao dịch thành công qua Zalo

    User->>FE: Nhấn "Đặt hàng ngay" (đơn được tạo với paymentStatus = "pending")
    
    Note over Admin, OS: Admin xác nhận thanh toán thủ công
    Admin->>AdminFE: Truy cập /admin/orders, tìm đơn hàng
    Admin->>API: PUT /api/admin/orders/{id}/status {paymentStatus: "paid", orderStatus: "confirmed"}
    API->>OS: updateOrderStatus(id, "confirmed", "paid")
    OS->>OS: Set orderStatus = "confirmed", paymentStatus = "paid"
    OS->>Email: sendStatusUpdateEmail(order) — "Đã xác nhận"
    Email-->>User: Email thông báo đơn hàng đã được xác nhận
```

## 5.2. Sơ đồ trạng thái (State Diagram)

### 5.2.1. Vòng đời đơn hàng (Order Status)

Sơ đồ dưới đây mô tả vòng đời trạng thái của đơn hàng, dựa trên các giá trị hợp lệ của trường `orderStatus` và logic chuyển trạng thái trong `OrderService.updateOrderStatus()` và `OrderService.cancelOrder()`.

```mermaid
stateDiagram-v2
    [*] --> pending : Đơn hàng được tạo (createOrder)

    pending --> confirmed : Admin xác nhận\n(updateOrderStatus)
    pending --> cancelled : User hủy đơn\n(cancelOrder)
    pending --> cancelled : Admin hủy đơn\n(updateOrderStatus)

    confirmed --> shipping : Admin chuyển sang giao hàng\n(updateOrderStatus)
    confirmed --> cancelled : User hủy đơn\n(cancelOrder)
    confirmed --> cancelled : Admin hủy đơn\n(updateOrderStatus)

    shipping --> completed : Admin xác nhận đã giao\n(updateOrderStatus)

    completed --> [*]
    cancelled --> [*]

    note right of pending
        Trạng thái mặc định khi tạo đơn.
        User có thể hủy ở trạng thái này.
    end note

    note right of confirmed
        Admin đã xác nhận đơn hàng.
        Email thông báo được gửi cho khách.
        User vẫn có thể hủy ở trạng thái này.
    end note

    note right of shipping
        Đơn hàng đang được giao.
        Email thông báo được gửi cho khách.
        User KHÔNG thể hủy ở trạng thái này.
    end note

    note right of completed
        Đơn hàng đã giao thành công.
        deliveredAt được ghi nhận.
        Trạng thái cuối — không thể thay đổi.
    end note

    note right of cancelled
        Đơn hàng bị hủy.
        cancelledAt và cancelledReason được ghi nhận.
        Stock được hoàn trả (restoreStock).
        Trạng thái cuối — không thể thay đổi.
    end note
```

**Các hành động phụ khi chuyển trạng thái:**

| Chuyển trạng thái | Hành động phụ | Vị trí trong code |
|---|---|---|
| `* → pending` | Trừ stock, tăng sold, tính tổng tiền, gửi email xác nhận | `OrderService.createOrder()` |
| `pending → confirmed` | Gửi email thông báo "Đã xác nhận" | `OrderService.updateOrderStatus()` |
| `confirmed → shipping` | Gửi email thông báo "Đang giao hàng" | `OrderService.updateOrderStatus()` |
| `shipping → completed` | Set `deliveredAt = Instant.now()` | `OrderService.updateOrderStatus()` |
| `* → cancelled` | Set `cancelledAt`, `cancelledReason`, gọi `restoreStock()` (cộng lại stock, giảm sold) | `OrderService.cancelOrder()` hoặc `updateOrderStatus()` |

### 5.2.2. Vòng đời thanh toán (Payment Status)

```mermaid
stateDiagram-v2
    [*] --> pending : Đơn hàng được tạo

    pending --> paid : Admin xác nhận đã thanh toán
    pending --> failed : Thanh toán thất bại

    paid --> refunded : Admin hoàn tiền

    paid --> [*]
    failed --> [*]
    refunded --> [*]

    note right of pending
        Mặc định khi tạo đơn hàng.
        COD: chờ nhận hàng mới thanh toán.
        Bank transfer: chờ admin xác nhận chuyển khoản.
    end note

    note right of paid
        Đã thanh toán thành công.
        Admin cập nhật qua updateOrderStatus().
    end note
```

**Ghi chú:** Vòng đời thanh toán (`paymentStatus`) độc lập với vòng đời đơn hàng (`orderStatus`). Cả hai được cập nhật đồng thời qua cùng API endpoint `PUT /api/admin/orders/{id}/status` nhưng với các trường khác nhau trong request body. Hiện tại, hệ thống chưa tích hợp thanh toán trực tuyến tự động (như MoMo, VNPAY) — việc cập nhật `paymentStatus` hoàn toàn do admin thực hiện thủ công sau khi xác nhận giao dịch.

### 5.2.3. Vòng đời tài khoản người dùng

```mermaid
stateDiagram-v2
    [*] --> active : Đăng ký thành công\n(register / googleLogin)

    active --> inactive : Admin vô hiệu hóa\n(toggleUserActive)
    inactive --> active : Admin kích hoạt lại\n(toggleUserActive)

    active --> [*] : (Tài khoản hoạt động bình thường)

    note right of active
        isActive = true.
        Người dùng có thể đăng nhập
        và sử dụng hệ thống.
    end note

    note right of inactive
        isActive = false.
        Đăng nhập bị từ chối với lỗi 403.
        JwtAuthFilter bỏ qua user nếu isActive = false.
        Tài khoản admin không thể bị vô hiệu hóa.
    end note
```
