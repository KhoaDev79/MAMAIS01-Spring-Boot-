# Hướng dẫn xem dữ liệu của website MAMAIS01

Website dùng 3 nơi lưu dữ liệu. Cách xem từng nơi:

| Nơi lưu | Chứa gì | Xem ở đâu |
|---|---|---|
| **PostgreSQL** | Tài khoản, địa chỉ, mã giảm giá (sau này: tồn kho, đơn hàng) | **Adminer**: http://localhost:8081 |
| **MongoDB Atlas** | Sản phẩm, bộ sưu tập, đơn hàng (hiện tại), dữ liệu chatbot, tracking | https://cloud.mongodb.com → Database → **Browse Collections** |
| **Redis** | Dữ liệu tạm (bộ đếm đăng nhập sai...) | Không cần xem; dữ liệu tự hết hạn |

## Xem PostgreSQL bằng Adminer (trên trình duyệt, không cần cài gì)

1. Bật hệ thống như mọi khi:
   ```bash
   cd /Users/MinhKhoa/MAMAIS01
   docker compose up -d
   ```
2. Mở trình duyệt: **http://localhost:8081** (chỉ máy này mở được).
3. Điền form đăng nhập:

   | Ô | Điền |
   |---|---|
   | Hệ thống | **PostgreSQL** (chọn trong danh sách) |
   | Máy chủ | `postgres` (đã điền sẵn) |
   | Tên người dùng | `mamais01_app` |
   | Mật khẩu | giá trị dòng `APP_DB_PASSWORD` trong file `backend/.env` |
   | Cơ sở dữ liệu | `mamais01` |

4. Bấm **Đăng nhập** → cột bên trái là danh sách bảng → bấm **xem** cạnh tên bảng để xem dữ liệu.

> Góc trên bên trái có chọn **Tiếng Việt**. Muốn khỏi gõ lại mật khẩu, tích ô "Ghi nhớ" lúc đăng nhập.

### Các bảng chính

| Bảng | Nội dung |
|---|---|
| `users` | Tài khoản (mật khẩu đã mã hóa BCrypt, không đọc được mật khẩu gốc) |
| `user_addresses` | Địa chỉ giao hàng của khách (`is_default` = địa chỉ mặc định) |
| `coupons`, `coupon_usages` | Mã giảm giá và từng lượt dùng mã (có dữ liệu sau task 3.2) |
| `orders`, `order_items`, `product_variants`... | Đơn hàng, tồn kho (có dữ liệu ở giai đoạn 4–5) |
| `flyway_schema_history` | Lịch sử nâng cấp cấu trúc database (V1, V2, V3, V4...) — chỉ tài khoản owner xem được |

### Chạy câu lệnh SQL

Bấm **Câu lệnh SQL** (góc trái), ví dụ:

```sql
-- Đếm tài khoản theo vai trò
SELECT role, count(*) FROM users GROUP BY role;

-- Khách có địa chỉ mặc định
SELECT u.name, a.street, a.ward, a.district, a.province
FROM users u JOIN user_addresses a ON a.user_id = u.id
WHERE a.is_default;
```

## Lưu ý an toàn

- Tài khoản `mamais01_app` **xem và sửa được dữ liệu** nhưng **không xóa / đổi cấu trúc bảng** được. Khi chỉ xem, đừng bấm
  **Sửa / Xóa / Lưu** để tránh làm sai dữ liệu thật của website.
- Không dùng `mamais01_owner` (toàn quyền) trong Adminer trừ khi thật sự cần.
- Adminer và PostgreSQL chỉ mở cho **máy này** (`127.0.0.1`), máy khác trong mạng không truy cập được.

## Cách khác (không bắt buộc)

- **Terminal:** `docker compose exec postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'` → `\dt` (liệt kê bảng),
  `SELECT * FROM users;`, `\q` (thoát).
- **VS Code:** cài extension **PostgreSQL** (Microsoft), kết nối `localhost:5432`, database `mamais01`.
