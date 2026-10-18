# Chương 4: Thiết kế dữ liệu

## 4.1. Tổng quan mô hình dữ liệu

Hệ thống MAMAIS01 sử dụng MongoDB — một hệ quản trị cơ sở dữ liệu NoSQL hướng tài liệu. Mô hình dữ liệu được thiết kế theo hướng embedded document (nhúng tài liệu con) cho các dữ liệu có quan hệ chặt và luôn được truy vấn cùng tài liệu cha, kết hợp với reference (tham chiếu bằng ID) cho các quan hệ giữa các collection độc lập.

Cơ sở dữ liệu bao gồm **5 collection chính** (tương ứng 5 document gốc) và **6 embedded document** (tài liệu con nhúng trong document cha). Tất cả document gốc đều được trang bị cơ chế auditing tự động (`@CreatedDate`, `@LastModifiedDate`) nhờ `@EnableMongoAuditing` trên class `BackendApplication`.

## 4.2. Sơ đồ lớp (Class Diagram)

```mermaid
classDiagram
    class User {
        +String id
        +String name
        +String email
        +String password
        +String role
        +String avatar
        +String phone
        +List~Address~ addresses
        +List~String~ wishlist
        +boolean isActive
        +String resetPasswordToken
        +Instant resetPasswordExpire
        +String googleId
        +String authProvider
        +Instant createdAt
        +Instant updatedAt
    }

    class Address {
        +String fullName
        +String phone
        +String street
        +String ward
        +String district
        +String province
        +boolean isDefault
    }

    class Product {
        +String id
        +String name
        +String slug
        +String description
        +Double price
        +Double originalPrice
        +List~String~ images
        +String category
        +String gender
        +String condition
        +Integer position
        +List~Variant~ variants
        +List~String~ tags
        +boolean isFeatured
        +boolean isActive
        +List~SizeGuide~ sizeGuide
        +List~Review~ reviews
        +Double rating
        +Integer numReviews
        +Integer sold
        +Instant createdAt
        +Instant updatedAt
    }

    class Variant {
        +String size
        +Integer stock
        +String sku
    }

    class SizeGuide {
        +String size
        +String width
        +String sleeveLength
        +String length
    }

    class Review {
        +String user
        +String name
        +Integer rating
        +String comment
        +Instant createdAt
        +Instant updatedAt
    }

    class Order {
        +String id
        +String user
        +boolean isGuest
        +List~OrderItem~ items
        +ShippingInfo shippingInfo
        +String paymentMethod
        +String paymentStatus
        +String orderStatus
        +String couponCode
        +Double discountAmount
        +Double itemsPrice
        +Double shippingPrice
        +Double totalPrice
        +Instant cancelledAt
        +String cancelledReason
        +Instant deliveredAt
        +Instant createdAt
        +Instant updatedAt
    }

    class OrderItem {
        +String product
        +String name
        +String image
        +Double price
        +String size
        +String color
        +String colorName
        +Integer qty
    }

    class ShippingInfo {
        +String fullName
        +String email
        +String phone
        +String street
        +String ward
        +String district
        +String province
        +String note
    }

    class Collection {
        +String id
        +String title
        +String imageUrl
        +String link
        +Integer position
        +boolean isActive
        +Instant createdAt
        +Instant updatedAt
    }

    class Coupon {
        +String id
        +String code
        +String description
        +String discountType
        +Double discountValue
        +Double minOrderValue
        +Double maxDiscount
        +Integer maxUses
        +Integer usedCount
        +List~String~ usedBy
        +Instant expiresAt
        +boolean isActive
        +Instant createdAt
        +Instant updatedAt
    }

    User "1" *-- "0..*" Address : embedded
    User "1" o-- "0..*" Product : wishlist (ref by ID)

    Product "1" *-- "0..*" Variant : embedded
    Product "1" *-- "0..*" SizeGuide : embedded
    Product "1" *-- "0..*" Review : embedded

    Review "1" o-- "1" User : user (ref by ID)

    Order "1" *-- "1..*" OrderItem : embedded
    Order "1" *-- "1" ShippingInfo : embedded
    Order "1" o-- "0..1" User : user (ref by ID)
    Order "1" o-- "0..1" Coupon : couponCode (ref by code)

    OrderItem "1" o-- "1" Product : product (ref by ID)

    Coupon "1" o-- "0..*" User : usedBy (ref by ID)
```

## 4.3. Mô tả chi tiết từng Document

### 4.3.1. User (Collection: `users`)

Document `User` lưu trữ thông tin tài khoản người dùng của hệ thống. Đây là document trung tâm trong cơ chế xác thực và phân quyền, được tham chiếu bởi `Order` (qua trường `user`) và `Review` (qua trường `user`).

Trường `email` được đánh index unique để đảm bảo mỗi email chỉ đăng ký một tài khoản. Trường `password` được mã hóa BCrypt và đánh dấu `@JsonIgnore` để không bao giờ xuất hiện trong response API. Trường `role` nhận giá trị `"user"` hoặc `"admin"`, được sử dụng bởi `JwtAuthFilter` để gán quyền `ROLE_USER` hoặc `ROLE_ADMIN` vào SecurityContext.

Danh sách `addresses` được nhúng (embedded) trực tiếp trong document User dưới dạng mảng các subdocument `Address`, mỗi address chứa thông tin chi tiết về tên, số điện thoại, và địa chỉ theo cấu trúc tỉnh/huyện/xã của Việt Nam. Trường `isDefault` cho phép đánh dấu địa chỉ mặc định.

Danh sách `wishlist` lưu trữ các productId (kiểu String) dưới dạng reference — hệ thống không nhúng toàn bộ thông tin sản phẩm mà chỉ lưu ID, frontend sẽ tự fetch chi tiết khi cần hiển thị.

Trường `authProvider` phân biệt phương thức đăng nhập: `"local"` cho email/password và `"google"` cho Google OAuth. Trường `googleId` lưu sub ID từ Google để liên kết tài khoản.

| Field | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | String | PK, auto-generated | ID duy nhất (ObjectId) |
| `name` | String | — | Tên hiển thị |
| `email` | String | Unique, Indexed | Email đăng nhập |
| `password` | String | @JsonIgnore | Hash BCrypt mật khẩu |
| `role` | String | default: `"user"` | Vai trò: `"user"` / `"admin"` |
| `avatar` | String | default: `""` | URL ảnh đại diện |
| `phone` | String | default: `""` | Số điện thoại |
| `addresses` | List\<Address\> | Embedded | Danh sách địa chỉ giao hàng |
| `wishlist` | List\<String\> | Reference | Danh sách productId yêu thích |
| `isActive` | boolean | default: `true` | Trạng thái tài khoản |
| `resetPasswordToken` | String | @JsonIgnore | Token đặt lại mật khẩu |
| `resetPasswordExpire` | Instant | @JsonIgnore | Hạn token đặt lại MK |
| `googleId` | String | — | Google OAuth sub ID |
| `authProvider` | String | default: `"local"` | Nguồn xác thực |
| `createdAt` | Instant | @CreatedDate | Thời gian tạo |
| `updatedAt` | Instant | @LastModifiedDate | Thời gian cập nhật |

### 4.3.2. Product (Collection: `products`)

Document `Product` lưu trữ thông tin sản phẩm thời trang. Đây là document phức tạp nhất trong hệ thống, chứa ba loại embedded document: `Variant` (biến thể size/stock), `SizeGuide` (hướng dẫn chọn size), và `Review` (đánh giá từ người dùng).

Trường `slug` được đánh index unique và được tự động sinh từ tên sản phẩm (chuyển thành lowercase, loại bỏ ký tự đặc biệt, thay khoảng trắng bằng dấu gạch ngang, nối thêm timestamp) để đảm bảo URL-friendly và duy nhất. Trường `position` cho phép quản trị viên kiểm soát thứ tự hiển thị sản phẩm.

Mảng `variants` lưu trữ các biến thể theo size, mỗi variant chứa thông tin size, số lượng tồn kho (stock), và mã SKU. Khi đặt hàng, hệ thống tìm variant theo size, kiểm tra và trừ stock tương ứng. Khi hủy đơn, stock được hoàn trả.

Mảng `reviews` nhúng trực tiếp các đánh giá trong document Product. Mỗi review chứa userId (reference), tên người đánh giá, số sao, bình luận, và timestamp. Cách thiết kế embedded này phù hợp vì reviews luôn được hiển thị cùng sản phẩm và số lượng review trên mỗi sản phẩm thường không quá lớn. Trường `rating` (trung bình) và `numReviews` (số lượng) được tính lại mỗi khi thêm review mới.

### 4.3.3. Order (Collection: `orders`)

Document `Order` lưu trữ thông tin đơn hàng. Trường `user` lưu userId dưới dạng String reference — không sử dụng `@DocumentReference` của Spring Data mà populate thủ công qua phương thức `populateUserObj()` trong `OrderService`, gán kết quả vào trường `@Transient userObj` (không lưu vào MongoDB).

Mảng `items` nhúng các `OrderItem`, mỗi item snapshot thông tin sản phẩm tại thời điểm đặt hàng (product ID, tên, ảnh, giá, size, màu, số lượng). Thiết kế snapshot này đảm bảo thông tin đơn hàng không bị ảnh hưởng khi sản phẩm bị chỉnh sửa hoặc xóa sau đó.

Trường `paymentMethod` hỗ trợ ba phương thức: `"cod"` (thanh toán khi nhận hàng), `"bank_transfer"` (chuyển khoản ngân hàng qua VietQR), và `"momo"`. Trường `orderStatus` theo dõi vòng đời đơn hàng qua 5 trạng thái: pending → confirmed → shipping → completed (hoặc cancelled). Trường `paymentStatus` theo dõi trạng thái thanh toán: pending → paid (hoặc failed, refunded).

Logics tính giá: `totalPrice = itemsPrice + shippingPrice - discountAmount`. Phí ship miễn phí khi `itemsPrice >= 500.000đ`, ngược lại là `30.000đ`.

### 4.3.4. Collection (Collection: `collections`)

Document `Collection` đại diện cho các bộ sưu tập thời trang hiển thị trên trang chủ. Đây là document đơn giản nhất, chỉ chứa tiêu đề, URL hình ảnh, đường dẫn liên kết, vị trí sắp xếp, và trạng thái hoạt động. Khi hiển thị cho người dùng, chỉ các bộ sưu tập có `isActive = true` mới được trả về; khi admin truy vấn (gửi `?admin=true`), toàn bộ bộ sưu tập đều được hiển thị.

### 4.3.5. Coupon (Collection: `coupons`)

Document `Coupon` quản lý mã giảm giá. Trường `code` được đánh index unique. Hỗ trợ hai loại giảm giá: `"percent"` (giảm theo phần trăm, có thể giới hạn bởi `maxDiscount`) và `"fixed"` (giảm số tiền cố định). Trường `minOrderValue` quy định giá trị đơn hàng tối thiểu để áp dụng coupon.

Trường `maxUses` giới hạn tổng số lần sử dụng (`null` = không giới hạn), `usedCount` đếm số lần đã dùng, và `usedBy` lưu danh sách userId đã sử dụng. Trường `expiresAt` quy định ngày hết hạn. Validation coupon kiểm tra đồng thời: tồn tại, đang hoạt động, chưa hết hạn, chưa hết lượt dùng, và đơn hàng đạt giá trị tối thiểu.

## 4.4. Quan hệ giữa các Document

Hệ thống sử dụng kết hợp hai chiến lược quan hệ dữ liệu trong MongoDB:

**Embedded (nhúng)** — dùng cho dữ liệu con có vòng đời gắn liền với document cha, luôn được truy vấn cùng nhau, và kích thước dữ liệu con bị giới hạn:

| Document cha | Embedded document | Quan hệ | Lý do thiết kế |
|---|---|---|---|
| User | Address | 1:N | Địa chỉ luôn được hiển thị cùng profile, số lượng ít |
| Product | Variant | 1:N | Biến thể là thuộc tính cốt lõi của sản phẩm |
| Product | SizeGuide | 1:N | Bảng size là thông tin bổ sung của sản phẩm |
| Product | Review | 1:N | Reviews hiển thị cùng trang chi tiết sản phẩm |
| Order | OrderItem | 1:N | Snapshot sản phẩm tại thời điểm đặt hàng |
| Order | ShippingInfo | 1:1 | Thông tin giao hàng luôn đi cùng đơn hàng |

**Reference (tham chiếu bằng ID String)** — dùng cho quan hệ giữa các collection độc lập, khi dữ liệu tham chiếu có thể thay đổi độc lập:

| Document nguồn | Trường reference | Document đích | Mô tả |
|---|---|---|---|
| Order | `user` | User | Người đặt hàng (nullable nếu guest) |
| OrderItem | `product` | Product | Sản phẩm được đặt |
| Review | `user` | User | Người đánh giá |
| User | `wishlist[]` | Product | Sản phẩm yêu thích |
| Order | `couponCode` | Coupon | Mã giảm giá (reference by code, không phải ID) |
| Coupon | `usedBy[]` | User | Người dùng đã sử dụng coupon |
