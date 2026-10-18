# Chương 6: Hiện thực hệ thống

## 6.1. Kiến trúc thư mục

Dưới đây là cấu trúc thư mục thực tế của dự án MAMAIS01, tổ chức thành hai phần rõ ràng: frontend (thư mục gốc) và backend (thư mục `backend/`).

```
MAMAIS01/
├── src/                            # ── Frontend (Next.js App Router) ──
│   ├── app/                        # Routing theo cấu trúc thư mục
│   │   ├── layout.js               # Layout gốc (HTML, head, providers)
│   │   ├── page.js                 # Trang chủ "/"
│   │   ├── globals.css             # CSS toàn cục (TailwindCSS)
│   │   ├── auth/page.js            # Trang đăng nhập/đăng ký "/auth"
│   │   ├── shop/page.js            # Trang cửa hàng "/shop"
│   │   ├── products/[slug]/page.js # Chi tiết sản phẩm "/products/:slug"
│   │   ├── checkout/page.js        # Trang thanh toán "/checkout"
│   │   ├── orders/
│   │   │   ├── page.js             # Danh sách đơn hàng "/orders"
│   │   │   └── [id]/page.js        # Chi tiết đơn hàng "/orders/:id"
│   │   ├── profile/page.js         # Hồ sơ cá nhân "/profile"
│   │   ├── wishlist/page.js        # Danh sách yêu thích "/wishlist"
│   │   ├── about/page.js           # Giới thiệu "/about"
│   │   ├── contact/page.js         # Liên hệ "/contact"
│   │   ├── social/page.js          # Mạng xã hội "/social"
│   │   └── admin/                  # Trang quản trị
│   │       ├── layout.js           # Layout admin (AdminRoute wrapper)
│   │       ├── page.js             # Dashboard "/admin"
│   │       ├── products/page.js    # Quản lý sản phẩm
│   │       ├── product-grid/page.js# Grid sắp xếp sản phẩm
│   │       ├── orders/page.js      # Quản lý đơn hàng
│   │       ├── customers/page.js   # Quản lý khách hàng
│   │       ├── collections/page.js # Quản lý bộ sưu tập
│   │       ├── coupons/page.js     # Quản lý mã giảm giá
│   │       └── reports/page.js     # Báo cáo & thống kê
│   │
│   ├── api/                        # Tầng giao tiếp API (Axios wrappers)
│   │   ├── axiosClient.js          # Cấu hình Axios (baseURL, interceptors)
│   │   ├── authApi.js              # API auth (login, register, profile...)
│   │   ├── productApi.js           # API sản phẩm (CRUD, reviews...)
│   │   ├── orderApi.js             # API đơn hàng (tạo, xem, hủy, admin...)
│   │   ├── collectionApi.js        # API bộ sưu tập
│   │   ├── couponApi.js            # API mã giảm giá
│   │   └── uploadApi.js            # API upload ảnh
│   │
│   ├── components/                 # React components tái sử dụng
│   │   ├── layout/                 # Components layout
│   │   │   ├── Header.jsx          # Header + navigation chính
│   │   │   ├── Footer.jsx          # Footer
│   │   │   ├── CartDrawer.jsx      # Drawer giỏ hàng (slide-in)
│   │   │   ├── SearchBar.jsx       # Thanh tìm kiếm
│   │   │   └── UserMenu.jsx        # Menu dropdown user
│   │   ├── pages/                  # Page components (logic chính mỗi trang)
│   │   │   ├── HomePage.jsx        # Nội dung trang chủ
│   │   │   ├── ShopPage.jsx        # Nội dung trang cửa hàng
│   │   │   ├── ProductDetailPage.jsx # Chi tiết sản phẩm
│   │   │   ├── CheckoutPage.jsx    # Trang thanh toán
│   │   │   ├── AuthPage.jsx        # Đăng nhập / Đăng ký
│   │   │   ├── OrdersPage.jsx      # Danh sách đơn hàng
│   │   │   ├── OrderDetailPage.jsx # Chi tiết đơn hàng
│   │   │   ├── ProfilePage.jsx     # Hồ sơ cá nhân
│   │   │   ├── WishlistPage.jsx    # Danh sách yêu thích
│   │   │   └── AboutPage.jsx       # Trang giới thiệu
│   │   ├── admin/                  # Components trang admin
│   │   │   ├── pages/              # Page components cho admin
│   │   │   └── components/         # UI components riêng cho admin
│   │   ├── ui/                     # UI primitives
│   │   │   ├── Button.jsx          # Component nút bấm
│   │   │   ├── Modal.jsx           # Component modal/dialog
│   │   │   ├── Spinner.jsx         # Loading spinner
│   │   │   ├── Badge.jsx           # Badge/tag
│   │   │   ├── Skeleton.jsx        # Loading skeleton
│   │   │   ├── Logo.jsx            # Logo MAMAIS01
│   │   │   ├── Chatbot.jsx         # Chatbot AI (Gemini)
│   │   │   ├── CollectionCarousel.jsx # Carousel bộ sưu tập
│   │   │   └── WelcomeModal.jsx    # Modal chào mừng
│   │   ├── AdminRoute.jsx          # HOC bảo vệ route admin
│   │   ├── PrivateRoute.jsx        # HOC bảo vệ route authenticated
│   │   ├── ProductCard.jsx         # Card hiển thị sản phẩm
│   │   ├── FilterSidebar.jsx       # Sidebar bộ lọc sản phẩm
│   │   ├── SortSidebar.jsx         # Sidebar sắp xếp sản phẩm
│   │   ├── CouponInput.jsx         # Input áp dụng mã giảm giá
│   │   ├── SizeSelector.jsx        # Bộ chọn size
│   │   └── GoogleProvider.jsx      # Google OAuth provider
│   │
│   ├── store/                      # State management (Zustand)
│   │   ├── useAuthStore.js         # Store xác thực (user, token, login, logout...)
│   │   └── useCartStore.js         # Store giỏ hàng (items, coupon, tính tổng...)
│   │
│   ├── hooks/                      # Custom React hooks
│   │   ├── useCart.js              # Hook wrapper cho CartStore
│   │   ├── useProducts.js          # Hook fetch/filter sản phẩm
│   │   ├── useCoupon.js            # Hook xử lý coupon
│   │   ├── useSearch.js            # Hook tìm kiếm
│   │   ├── useClickOutside.js      # Hook detect click ngoài element
│   │   └── useHasMounted.js        # Hook kiểm tra client-side mount
│   │
│   ├── lib/constants.js            # Hằng số dùng chung
│   ├── utils/
│   │   ├── constants.js            # Hằng số (CATEGORIES, PAYMENT_METHODS, SHIPPING...)
│   │   └── formatCurrency.js       # Hàm format tiền VNĐ
│   │
│   └── middleware.js               # Next.js middleware (Guest Mode, route protection)
│
├── backend/                        # ── Backend (Spring Boot) ──
│   ├── pom.xml                     # Maven config + dependencies
│   └── src/main/java/com/mamais01/backend/
│       ├── BackendApplication.java # Entry point (@EnableMongoAuditing)
│       ├── config/
│       │   └── SecurityConfig.java # Spring Security config (CORS, JWT filter, RBAC)
│       ├── security/
│       │   ├── JwtAuthFilter.java  # JWT authentication filter
│       │   └── JwtTokenProvider.java # JWT token sinh & xác thực
│       ├── controller/
│       │   ├── AuthController.java         # API xác thực & quản lý user
│       │   ├── ProductController.java      # API sản phẩm
│       │   ├── OrderController.java        # API đơn hàng (user)
│       │   ├── AdminOrderController.java   # API đơn hàng (admin)
│       │   ├── CollectionController.java   # API bộ sưu tập
│       │   ├── CouponController.java       # API mã giảm giá
│       │   └── UploadController.java       # API upload ảnh
│       ├── service/
│       │   ├── AuthService.java     # Logic xác thực (login, register, Google...)
│       │   ├── ProductService.java  # Logic sản phẩm (CRUD, review, slug...)
│       │   ├── OrderService.java    # Logic đơn hàng (tạo, hủy, thống kê...)
│       │   ├── CollectionService.java # Logic bộ sưu tập
│       │   ├── CouponService.java   # Logic mã giảm giá
│       │   └── EmailService.java    # Gửi email (HTML, @Async)
│       ├── model/                   # MongoDB Document/Entity
│       │   ├── User.java           # Document users
│       │   ├── Address.java        # Embedded trong User
│       │   ├── Product.java        # Document products
│       │   ├── Variant.java        # Embedded trong Product
│       │   ├── SizeGuide.java      # Embedded trong Product
│       │   ├── Review.java         # Embedded trong Product
│       │   ├── Order.java          # Document orders
│       │   ├── OrderItem.java      # Embedded trong Order
│       │   ├── ShippingInfo.java   # Embedded trong Order
│       │   ├── Collection.java     # Document collections
│       │   └── Coupon.java         # Document coupons
│       ├── dto/auth/               # Data Transfer Objects
│       │   ├── LoginRequest.java
│       │   ├── RegisterRequest.java
│       │   ├── GoogleLoginRequest.java
│       │   ├── ChangePasswordRequest.java
│       │   ├── UpdateProfileRequest.java
│       │   ├── AuthResponse.java
│       │   └── UserDto.java
│       ├── repository/             # Tầng truy xuất dữ liệu
│       │   ├── UserRepository.java
│       │   ├── ProductRepository.java
│       │   ├── ProductRepositoryCustom.java      # Interface query tùy chỉnh
│       │   ├── ProductRepositoryCustomImpl.java   # Triển khai filter nâng cao
│       │   ├── OrderRepository.java
│       │   ├── CollectionRepository.java
│       │   └── CouponRepository.java
│       └── exception/              # Xử lý lỗi tập trung
│           ├── ApiException.java           # Custom exception + factory methods
│           └── GlobalExceptionHandler.java # @RestControllerAdvice
│
├── public/                         # Static assets (icons, SVGs)
├── package.json                    # Frontend dependencies
├── next.config.mjs                 # Next.js config (Cloudinary images)
└── .env                            # Biến môi trường
```

## 6.2. Trích đoạn mã nguồn tiêu biểu

### 6.2.1. JwtAuthFilter — Cơ chế xác thực JWT

Đoạn mã dưới đây trích từ `JwtAuthFilter.java`, thể hiện cơ chế xác thực JWT cốt lõi của hệ thống. Filter này kế thừa `OncePerRequestFilter` để đảm bảo chỉ chạy một lần cho mỗi request. Quy trình hoạt động được thiết kế theo nguyên tắc "fail-safe" — nếu token không hợp lệ hoặc user không tồn tại, request vẫn được tiếp tục chuyển tiếp (không block), cho phép Spring Security quyết định xử lý dựa trên cấu hình `authorizeHttpRequests`. Điều này cho phép các endpoint public hoạt động bình thường mà không cần token.

```java
// backend/src/main/java/com/mamais01/backend/security/JwtAuthFilter.java

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserRepository userRepository;

    // ... constructor ...

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        // 1. Trích xuất token từ header Authorization
        String token = extractToken(request);

        // 2. Xác thực token và thiết lập SecurityContext
        if (token != null && jwtTokenProvider.validateToken(token)) {
            String userId = jwtTokenProvider.getUserIdFromToken(token);
            User user = userRepository.findById(userId).orElse(null);

            if (user != null && user.isActive()) {
                // 3. Xây dựng authority từ role của user
                //    "user" → "ROLE_USER", "admin" → "ROLE_ADMIN"
                String role = "ROLE_" + user.getRole().toUpperCase();
                var authorities = List.of(new SimpleGrantedAuthority(role));

                // 4. Tạo authentication token với User object làm principal
                //    → cho phép @AuthenticationPrincipal User trên controller
                var authentication = new UsernamePasswordAuthenticationToken(
                    user, null, authorities
                );
                SecurityContextHolder.getContext().setAuthentication(authentication);
            }
        }

        // 5. Luôn tiếp tục filter chain — không block request
        filterChain.doFilter(request, response);
    }

    private String extractToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
```

**Giải thích thiết kế:** Việc đặt `User` object trực tiếp làm principal trong `UsernamePasswordAuthenticationToken` (thay vì dùng `UserDetails` của Spring) là một quyết định thiết kế có chủ đích. Nhờ đó, bất kỳ controller nào cũng có thể lấy thông tin user hiện tại chỉ bằng annotation `@AuthenticationPrincipal User currentUser`, mà không cần truy vấn database thêm lần nữa. Trường `user.isActive()` được kiểm tra tại đây để ngăn chặn người dùng bị vô hiệu hóa truy cập hệ thống ngay cả khi token vẫn còn hạn.

### 6.2.2. OrderService.createOrder() — Logic tạo đơn hàng

Đoạn mã dưới đây trích từ `OrderService.java`, thể hiện phần logic nghiệp vụ phức tạp nhất của hệ thống — tạo đơn hàng. Phương thức này được đánh dấu `@Transactional` để đảm bảo tính nhất quán dữ liệu khi thực hiện nhiều thao tác ghi (trừ stock, cập nhật coupon, lưu đơn hàng) trong cùng một giao dịch.

```java
// backend/src/main/java/com/mamais01/backend/service/OrderService.java

@Transactional
public Order createOrder(Order orderRequest, User currentUser) {
    // 1. Validate đầu vào
    if (orderRequest.getItems() == null || orderRequest.getItems().isEmpty()) {
        throw ApiException.badRequest("Không có sản phẩm nào trong đơn hàng");
    }
    if (orderRequest.getShippingInfo() == null) {
        throw ApiException.badRequest("Thiếu thông tin giao hàng");
    }

    // 2. Xử lý user vs guest
    if (currentUser != null) {
        orderRequest.setUser(currentUser.getId());
        orderRequest.setGuest(false);
        // Đồng bộ SĐT nếu user chưa có
        if (/* shippingInfo có phone && user chưa có phone */) {
            currentUser.setPhone(orderRequest.getShippingInfo().getPhone());
            userRepository.save(currentUser);
        }
    } else {
        orderRequest.setGuest(true);
    }

    // 3. Xác minh tồn kho & tính giá — duyệt từng item
    double itemsPrice = 0.0;
    for (OrderItem item : orderRequest.getItems()) {
        Product product = productRepository.findById(item.getProduct())
                .orElseThrow(() -> ApiException.badRequest("Không tìm thấy sản phẩm"));

        // Tìm variant theo size
        Variant variant = product.getVariants().stream()
                .filter(v -> v.getSize().equals(item.getSize()))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("Không tìm thấy size"));

        // Kiểm tra tồn kho
        if (variant.getStock() < item.getQty()) {
            throw ApiException.badRequest("Sản phẩm " + product.getName() +
                " (Size " + item.getSize() + ") không đủ hàng");
        }

        // Trừ stock và tăng sold
        variant.setStock(variant.getStock() - item.getQty());
        product.setSold(product.getSold() + item.getQty());
        productRepository.save(product);

        itemsPrice += item.getPrice() * item.getQty();
    }

    // 4. Tính phí ship: miễn phí nếu >= 500.000đ
    double shippingPrice = itemsPrice >= 500000 ? 0.0 : 30000.0;

    // 5. Xử lý coupon (nếu có) — tính giảm giá, cập nhật usage
    // ...

    // 6. Tính tổng và lưu
    orderRequest.setTotalPrice(itemsPrice + shippingPrice - discountAmount);
    Order createdOrder = orderRepository.save(orderRequest);

    // 7. Gửi email xác nhận (@Async — không block response)
    sendOrderConfirmationEmail(createdOrder);

    return createdOrder;
}
```

**Giải thích thiết kế:** Logic này thể hiện pattern "verify-then-mutate" — hệ thống xác minh tồn kho trước khi trừ, đảm bảo không bán quá số lượng. Việc snapshot thông tin sản phẩm (tên, giá, ảnh) vào `OrderItem` tại thời điểm đặt hàng là thiết kế có chủ đích: dù sản phẩm bị sửa giá hoặc xóa sau đó, thông tin đơn hàng vẫn chính xác. Phương thức `restoreStock()` (không trích dẫn ở đây) đảm bảo khi đơn hàng bị hủy, stock sẽ được hoàn trả chính xác về từng variant.

### 6.2.3. Axios Interceptor — Gắn JWT token tự động

Đoạn mã dưới đây trích từ `axiosClient.js`, thể hiện cơ chế tự động gắn JWT token vào mỗi HTTP request và xử lý lỗi 401 trên frontend. Đây là "cầu nối" quan trọng giữa Zustand store (nơi lưu token) và Axios (nơi gửi request).

```javascript
// src/api/axiosClient.js

const axiosClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Request interceptor — tự động gắn JWT token
axiosClient.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      // Đọc token từ Zustand persist storage (localStorage)
      const authStore = localStorage.getItem('auth-store');
      if (authStore) {
        try {
          const parsed = JSON.parse(authStore);
          const token = parsed?.state?.token;
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch {
          // Bỏ qua lỗi parse — request vẫn được gửi, chỉ không có token
        }
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — tự động logout khi nhận 401
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config.url.includes('/auth/login')) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth-store');
        window.location.href = '/auth';
      }
    }
    return Promise.reject(error);
  }
);
```

**Giải thích thiết kế:** Interceptor này giải quyết một thách thức kỹ thuật quan trọng: làm sao để mọi API call đều có token mà không cần truyền token thủ công từng nơi. Cách tiếp cận đọc trực tiếp từ `localStorage` thay vì import Zustand store là để tránh circular dependency (axiosClient → store → api modules → axiosClient). Kiểm tra `typeof window !== 'undefined'` đảm bảo code không crash khi chạy server-side rendering. Điều kiện `!error.config.url.includes('/auth/login')` ngăn chặn vòng lặp vô hạn — nếu login trả về 401 (sai mật khẩu), hệ thống không nên auto-logout mà chỉ hiển thị lỗi.
