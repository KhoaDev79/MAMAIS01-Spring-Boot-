# Cơ sở dữ liệu MAMAIS01

Website dùng **3 cơ sở dữ liệu**. Mỗi loại giữ đúng phần dữ liệu hợp với nó:

| CSDL | Giữ dữ liệu gì | Vì sao |
|---|---|---|
| **PostgreSQL 16** | Tiền và hàng: tài khoản, địa chỉ, mã giảm giá, **tồn kho**, **đơn hàng**, thanh toán, lịch sử trạng thái, sổ kho, outbox | Cần giao dịch ACID, khóa ngoại, ràng buộc kiểm tra và khóa dòng. Đặt hàng phải trừ kho, giành lượt mã và lưu đơn trong **một giao dịch**. |
| **MongoDB Atlas** | Nội dung: sản phẩm (mô tả, ảnh, bảng size), bộ sưu tập, **Vector DB của chatbot**, tracking hành vi | Cấu trúc linh hoạt, có Atlas Vector Search, phù hợp ghi nhiều sự kiện tracking. |
| **Redis 7** | Cache trang cửa hàng, giới hạn tần suất (chatbot, tracking), chống dò mật khẩu | Dữ liệu tạm và nhanh. Redis mất thì website vẫn chạy (fail-open). |

Toàn bộ thời gian được lưu theo **UTC**: cột `timestamptz` trong PostgreSQL, kiểu `Date` trong MongoDB, và `Instant` trong code. Thống kê theo ngày hay tháng thì quy đổi sang **giờ Việt Nam** khi truy vấn.

---

## 1. PostgreSQL

Cấu trúc bảng do **Flyway** quản lý, trong thư mục `backend/src/main/resources/db/migration`. Hibernate chỉ kiểm tra cấu trúc (`ddl-auto=validate`), không tự tạo hay sửa bảng.

### Sơ đồ quan hệ

```mermaid
erDiagram
    users ||--o{ user_addresses : "có"
    users ||--o{ user_wishlist : "có"
    users |o--o{ orders : "đặt (null = khách vãng lai)"
    users |o--o{ coupon_usages : "dùng mã"
    coupons ||--o{ coupon_usages : "được dùng"
    orders |o--o{ coupon_usages : "áp mã"
    orders ||--|{ order_items : "gồm"
    orders ||--o{ order_status_history : "lịch sử"
    orders ||--o{ payments : "thanh toán"
    orders |o--o{ idempotency_keys : "chống trùng"
    product_variants ||--o{ inventory_movements : "sổ kho"
    product_variants |o--o{ order_items : "SKU lúc mua"

    users {
        varchar id PK "ObjectId 24 ký tự (giữ từ MongoDB)"
        varchar email UK
        varchar password_hash "BCrypt"
        varchar role "user | admin"
        boolean is_active
        varchar google_id
        bigint version "khóa lạc quan"
    }
    user_addresses {
        bigint id PK
        varchar user_id FK
        int position
        boolean is_default "tối đa 1 địa chỉ mặc định / người"
    }
    user_wishlist {
        varchar user_id PK
        varchar product_id PK "sản phẩm ở MongoDB"
    }
    coupons {
        varchar id PK
        varchar code UK "in hoa"
        varchar discount_type "percent | fixed"
        numeric discount_value
        numeric min_order_value
        int max_uses
        int used_count "tăng nguyên tử khi giành lượt"
        int per_user_limit "mặc định 1 (C1)"
        timestamptz expires_at
    }
    coupon_usages {
        bigint id PK
        varchar coupon_id FK
        varchar user_id FK
        varchar guest_phone "khách vãng lai"
        varchar order_id FK "DEFERRABLE (V5)"
        timestamptz released_at "trả lượt khi hủy đơn"
    }
    product_variants {
        bigint id PK
        varchar product_id "sản phẩm ở MongoDB"
        varchar sku UK
        varchar size
        int stock "CHECK >= 0"
        bigint version
    }
    product_sales {
        varchar product_id PK
        int sold
    }
    inventory_movements {
        bigint id PK
        bigint variant_id FK
        int delta "+ nhập / - xuất"
        int stock_after
        varchar reason "ORDER_PLACED, ORDER_CANCELLED, DELIVERY_FAILED, ADMIN_ADJUST..."
        varchar order_id
        varchar actor
    }
    orders {
        varchar id PK "ObjectId — mã tra đơn = 8 ký tự cuối"
        varchar order_number UK "DH + yyMMdd + số thứ tự"
        varchar user_id FK
        varchar ship_full_name "ảnh chụp địa chỉ lúc đặt"
        varchar order_status "pending → confirmed → shipping → completed | cancelled"
        varchar payment_status "pending | paid | failed | refunded"
        numeric items_price
        numeric discount_amount
        numeric shipping_price
        numeric total_price
        bigint version
    }
    order_items {
        bigint id PK
        varchar order_id FK
        int line_no
        varchar product_id
        bigint variant_id FK
        varchar sku
        varchar name "ảnh chụp lúc mua"
        varchar category "ảnh chụp lúc mua"
        numeric price "giá lúc mua"
        int qty "CHECK > 0"
    }
    order_status_history {
        bigint id PK
        varchar order_id FK
        varchar from_status
        varchar to_status
        varchar changed_by "id admin / khách / system"
        text note
    }
    payments {
        bigint id PK
        varchar order_id FK
        varchar method "cod | bank_transfer | momo"
        numeric amount
        varchar status
        timestamptz paid_at
    }
    idempotency_keys {
        varchar key PK
        varchar order_id FK
        varchar owner "tài khoản / guest:SĐT"
        varchar request_hash "SHA-256 nội dung đơn"
        timestamptz expires_at "24 giờ"
    }
    outbox_events {
        bigint id PK
        varchar event_type "StockChanged, OrderConfirmationEmail, OrderStatusEmail"
        varchar status "PENDING | PROCESSING | DONE | FAILED"
        int attempts "tối đa 10"
        timestamptz available_at
    }
```

### Các bảng

| Bảng | Vai trò | Điểm đáng chú ý |
|---|---|---|
| `users` | Tài khoản (đăng nhập email / Google) | `id` giữ nguyên ObjectId từ MongoDB, nên link cũ, token đăng nhập và mã đơn của khách không đổi. Email là duy nhất. |
| `user_addresses` | Sổ địa chỉ | Chỉ mục duy nhất có điều kiện: mỗi người tối đa 1 địa chỉ mặc định (V3). |
| `user_wishlist` | Danh sách yêu thích | Còn giữ dữ liệu, nhưng shop đã quyết không làm trang này (P1). |
| `coupons`, `coupon_usages` | Mã giảm giá và lượt dùng | Giành lượt bằng một câu `UPDATE … WHERE used_count < max_uses` (không bán quá lượt). Lượt dùng tính theo tài khoản hoặc SĐT. Hủy đơn trước khi giao thì trả lượt (`released_at`). |
| `product_variants` | **Tồn kho theo size** (nguồn gốc) | Trừ kho bằng `UPDATE … WHERE stock >= qty`, có `CHECK (stock >= 0)`. MongoDB chỉ giữ **bản sao** để lọc và sắp xếp, được đồng bộ qua outbox. |
| `product_sales` | Số lượng đã bán của từng sản phẩm | Dùng cho sắp xếp "bán chạy". |
| `inventory_movements` | **Sổ kho**: mọi lần tăng / giảm tồn | Chỉ thêm, không sửa. Đối soát hằng giờ kiểm tra "tồn = tổng biến động". |
| `orders` | Đơn hàng | Địa chỉ giao là **ảnh chụp** lúc đặt. Tiền dùng `numeric(12,2)`. Có `@Version` và khóa dòng `SELECT … FOR UPDATE` khi đổi trạng thái. |
| `order_items` | Món trong đơn | **Ảnh chụp** tên, ảnh, danh mục, giá và SKU lúc mua: sản phẩm bị sửa hay xóa sau này không làm đổi đơn cũ hay báo cáo. |
| `order_status_history` | Lịch sử trạng thái | Ghi ai đổi, từ trạng thái nào sang trạng thái nào, lúc nào, kèm ghi chú. Chỉ thêm. |
| `payments` | Lần thanh toán | Tách khỏi đơn để sau này hỗ trợ hoàn tiền, thanh toán nhiều lần hoặc cổng online. |
| `idempotency_keys` | Chống tạo đơn trùng | Khóa gắn người đặt và dấu vân tay nội dung đơn; hết hạn sau 24 giờ. |
| `outbox_events` | Transactional Outbox | Sự kiện ghi **cùng giao dịch** với dữ liệu. Job nền xử lý sau khi commit: gửi email, đồng bộ bản sao MongoDB. |

### Khóa ngoại

| Từ | Đến | Khi bản ghi cha bị xóa |
|---|---|---|
| `user_addresses`, `user_wishlist` → `users` | | xóa theo (CASCADE) |
| `orders.user_id` → `users` | | giữ đơn, thành khách vãng lai (SET NULL) |
| `order_items`, `order_status_history`, `payments`, `idempotency_keys` → `orders` | | xóa theo (CASCADE) |
| `order_items.variant_id` → `product_variants` | | giữ ảnh chụp món (SET NULL) |
| `inventory_movements.variant_id` → `product_variants` | | **chặn xóa** biến thể đã có lịch sử kho |
| `coupon_usages.coupon_id` → `coupons` | | xóa theo |
| `coupon_usages.order_id` → `orders` | | SET NULL, **kiểm tra lúc commit** (DEFERRABLE, V5): lượt mã được ghi trước đơn trong cùng giao dịch |
| `coupon_usages.user_id` → `users` | | SET NULL |

### Phân quyền

- `mamais01_owner` (POSTGRES_USER): chủ database, **chỉ Flyway** dùng để tạo và sửa bảng.
- `mamais01_app` (APP_DB_USER): tài khoản ứng dụng, chỉ có quyền SELECT, INSERT, UPDATE, DELETE dữ liệu. Không được tạo hay xóa bảng, không được TRUNCATE. Quyền được cấp lại sau mỗi lần migrate (`afterMigrate.sql`).

### Lịch sử migration

| Phiên bản | Nội dung |
|---|---|
| V1 | Tạo toàn bộ cấu trúc: tài khoản, mã giảm giá, tồn kho, đơn hàng, outbox |
| V2 | Ràng buộc thứ tự địa chỉ kiểm tra lúc commit (để đổi chỗ 2 địa chỉ được) |
| V3 | Mỗi người tối đa 1 địa chỉ mặc định |
| V4 | Quy tắc lượt dùng mã: lượt của khách vãng lai theo SĐT, trả lượt khi hủy, gỡ tạm khóa ngoại tới đơn (khi đơn còn ở MongoDB) |
| V5 | Gắn lại khóa ngoại `coupon_usages.order_id` (DEFERRABLE) sau khi đơn chuyển sang PostgreSQL |
| V6 | Khóa chống trùng gắn người đặt và dấu vân tay nội dung đơn |
| V7 | Áp quy tắc "COD giao thành công = đã thu" (C3) cho đơn cũ |

---

## 2. MongoDB (Atlas)

| Collection | Nội dung | Ghi chú |
|---|---|---|
| `products` | Sản phẩm: tên, mô tả, giá, ảnh, danh mục, bảng size, `variants` (**bản sao** tồn kho), `sold` (bản sao) | Tồn kho gốc nằm ở PostgreSQL. Xóa sản phẩm là **xóa mềm** (`deletedAt`). |
| `collections` | Bộ sưu tập trên trang chủ | Xóa mềm. |
| `chatbot_knowledge` | **Vector DB**: chính sách shop và mô tả sản phẩm đang bán, embedding 768 chiều (`gemini-embedding-001`) | Atlas Vector Search; tự đồng bộ khi sản phẩm đổi. |
| `tracking_events` | Hành vi khách: xem trang, thêm giỏ, tìm kiếm… (chỉ khi khách đồng ý) | Tự xóa sau 180 ngày (TTL). |
| `users_archived_20261115`, `coupons_archived_20261115`, `orders_archived_20261115` | Dữ liệu cũ trước khi chuyển sang PostgreSQL | **Lưu trữ**, không còn dùng. Có file sao lưu `mongodump` ở `backups/mongodb/`. |

---

## 3. Redis

| Khóa | Dùng cho | Hết hạn |
|---|---|---|
| `cache:catalog:version` | Số phiên bản cache cửa hàng; tăng 1 là bỏ toàn bộ cache cũ | không |
| `cache:catalog:<phiên bản>:<tên>:<băm tham số>` | Nội dung JSON của API công khai (danh sách và chi tiết sản phẩm, bộ sưu tập…) | 10 phút |
| `rl:<nhóm>:<mức>:<cửa sổ>:<IP>` | Bộ đếm giới hạn tần suất (chatbot 10 tin/phút và 150 tin/ngày; tracking 60 lần/phút) | hết cửa sổ |
| Khóa của chống dò mật khẩu | Số lần đăng nhập sai theo email / IP (5 lần / 15 phút theo email) | 15 phút |

Redis lỗi thì cache đọc thẳng CSDL, giới hạn tần suất tạm đếm trong RAM, còn chống dò mật khẩu tạm tắt. **Website vẫn chạy.**

---

## 4. Sao lưu

- PostgreSQL: tự sao lưu lúc 03:00 mỗi ngày (dịch vụ `db-backup`), giữ 7 bản. Xem [sao-luu-khoi-phuc.md](sao-luu-khoi-phuc.md).
- MongoDB Atlas: sao lưu theo gói Atlas. Riêng dữ liệu cũ đã lưu trữ có file `mongodump` ở `backups/mongodb/`.
