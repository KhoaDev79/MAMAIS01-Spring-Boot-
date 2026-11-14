# Kiến trúc MAMAIS01

## 1. Tổng quan

```mermaid
flowchart LR
    B["Trình duyệt<br/>Next.js 16 / React 19"] -->|"REST JSON + JWT"| API["Backend Spring Boot 3.5<br/>Java 21"]
    API -->|"JPA / JDBC<br/>giao dịch ACID"| PG[("PostgreSQL 16<br/>tiền & hàng")]
    API -->|"Spring Data"| MG[("MongoDB Atlas<br/>nội dung, Vector DB, tracking")]
    API -->|"Lettuce"| RD[("Redis 7<br/>cache, giới hạn tần suất")]
    API -->|"Spring AI"| AI["Google Gemini<br/>chatbot + embedding"]
    API -->|"SMTP, qua outbox"| ML["Gmail"]
    BK["db-backup<br/>03:00 mỗi ngày"] --> PG
```

Mọi thành phần trừ MongoDB Atlas, Gemini và Gmail đều chạy bằng **Docker Compose**: `backend`, `postgres`, `redis`, `adminer` (xem dữ liệu) và `db-backup`. Frontend chạy bằng `npm run dev` hoặc `npm run build && npm start`.

Lý do dữ liệu được đặt ở từng CSDL: xem [database.md](database.md).

## 2. Cấu trúc backend theo module

```
backend/src/main/java/com/mamais01/backend/
├── user/        tài khoản, đăng nhập (email / Google), địa chỉ, chống dò mật khẩu   → PostgreSQL + Redis
├── coupon/      mã giảm giá, lượt dùng                                              → PostgreSQL
├── inventory/   tồn kho theo size, sổ kho, đồng bộ bản sao MongoDB, đối soát        → PostgreSQL (+ MongoDB)
├── order/       đơn hàng, giá, máy trạng thái, thống kê, chống tạo trùng            → PostgreSQL
├── common/      outbox, cache cửa hàng, giới hạn tần suất, IP khách, phân trang
├── chatbot/     Spring AI + Gemini, tools, Vector DB (RAG)                          → MongoDB
├── tracking/    sự kiện hành vi, thống kê analytics                                  → MongoDB
├── service/, controller/, model/, repository/   phần sản phẩm / bộ sưu tập (nội dung → MongoDB)
│                                                và các service điều phối (đặt hàng, email, báo cáo)
└── migration/   công cụ chuyển dữ liệu MongoDB → PostgreSQL (profile "migrate", đã chạy xong)
```

Các quy tắc ranh giới module được **kiểm tra tự động** bằng ArchUnit (`ArchitectureTest`):
- Module khác chỉ được gọi service của một module, không gọi thẳng repository.
- Controller không gọi repository.
- `common` không phụ thuộc module nghiệp vụ.
- API trả DTO, không trả entity JPA.

## 3. Các luồng quan trọng

### 3.1 Đặt hàng: một giao dịch PostgreSQL

```mermaid
sequenceDiagram
    participant K as Khách
    participant P as OrderPlacementService
    participant O as OrderService
    participant DB as PostgreSQL
    K->>P: POST /api/orders (Idempotency-Key)
    P->>DB: đã có khóa này? → có: trả lại đơn cũ (201, Idempotent-Replayed)
    P->>DB: BEGIN; giữ khóa chống trùng
    P->>O: tạo đơn
    O->>DB: đọc sản phẩm + tồn kho; GIÁ LẤY TỪ CSDL (giá giỏ khác → 400)
    O->>DB: giành lượt mã (UPDATE … WHERE used_count < max_uses)
    O->>DB: trừ kho (UPDATE … WHERE stock >= qty) + ghi sổ kho
    O->>DB: lưu đơn + món + lịch sử + thanh toán; ghi outbox "gửi email"
    P->>DB: gắn khóa chống trùng với đơn; COMMIT
    Note over DB: lỗi ở BẤT KỲ bước nào → ROLLBACK:<br/>không trừ kho, không mất lượt mã, không có email
```

- **Tiền** tính bằng `BigDecimal` trong `OrderPricing`. Phí ship 30.000đ, freeship khi tiền hàng **sau khi trừ mã** ≥ 500.000đ.
- **Bấm đặt hàng 2 lần hoặc mạng gửi lại:** request sau bị CSDL giữ chờ tại khóa chính, rồi hoàn lại toàn bộ và nhận đơn của request trước.
- **Nhiều khách tranh món cuối:** câu UPDATE có điều kiện nên chỉ người đủ hàng được trừ, không bao giờ âm kho.

### 3.2 Đổi trạng thái đơn

- `OrderStateMachine`: chỉ đi tiến từng bước (chờ xác nhận → đã xác nhận → đang giao → hoàn tất). Hủy được trước khi hoàn tất. Sai quy tắc thì trả 400 kèm lý do tiếng Việt.
- **Khóa dòng đơn** (`SELECT … FOR UPDATE`) trước khi đổi: nhiều thao tác cùng lúc trên một đơn (khách bấm hủy nhiều lần, 2 admin cùng đổi) chạy lần lượt, nên không hoàn kho hay trả lượt mã 2 lần.
- Hủy khi đang giao được coi là giao thất bại: hàng về kho (`DELIVERY_FAILED`), **không** trả lượt mã. Đơn COD hoàn tất thì tự chuyển "đã thu".
- Mỗi lần đổi ghi `order_status_history`, kèm id tài khoản người đổi.

### 3.3 Transactional Outbox: việc làm sau khi commit

```mermaid
flowchart LR
    TX["Giao dịch nghiệp vụ<br/>(đặt hàng, đổi trạng thái, đổi tồn kho)"] -->|"cùng giao dịch"| OB[("outbox_events")]
    OB -->|"mỗi 2 giây, FOR UPDATE SKIP LOCKED"| PUB["OutboxPublisher"]
    PUB --> E1["Gửi email xác nhận / cập nhật đơn"]
    PUB --> E2["Đồng bộ bản sao tồn kho sang MongoDB"]
    PUB -->|"lỗi → thử lại 2, 4, 8… giây (tối đa 10 phút, 10 lần)"| OB
```

- Giao dịch rollback thì không có email "ma". Email và đồng bộ không bao giờ bị mất: lỗi thì tự thử lại.
- Hết 10 lượt mà vẫn lỗi (ví dụ sai mật khẩu Gmail): admin xem lý do và bấm **Gửi lại** ở trang **Admin / Email & Events**.

### 3.4 Cache cửa hàng (Redis)

- Cache nguyên JSON của các API công khai: danh sách và chi tiết sản phẩm, nổi bật, liên quan, bộ sưu tập. Header `X-Cache: HIT/MISS`. Trang quản trị không dùng cache.
- **Bỏ cache bằng số phiên bản:** có thay đổi thì tăng 1 khóa phiên bản, nên toàn bộ cache cũ hết hiệu lực. Việc này chạy **sau khi commit**, khi:
  - admin sửa sản phẩm, bộ sưu tập hoặc đánh giá;
  - **tồn kho đổi** (đặt hoặc hủy đơn);
  - bản sao MongoDB vừa đồng bộ xong.
- Hiệu quả đo thực tế: trang Shop 374ms → 8ms, chi tiết sản phẩm 93ms → 6ms.

### 3.5 Giới hạn tần suất và IP khách

- Bộ đếm trên Redis, kiểm tra và cộng trong một script Lua nguyên tử. Dùng chung cho mọi máy chủ và không mất khi khởi động lại. Lượt "theo ngày" làm mới lúc 0h giờ Việt Nam.
- IP khách (`ClientIp`): chỉ tin header `X-Forwarded-For` khi request đi qua proxy được khai báo trong `security.trusted-proxies`, để kẻ spam không lách giới hạn bằng header giả.

### 3.6 Thống kê

- Tính bằng SQL trên PostgreSQL, theo **giờ Việt Nam**.
- **Thực thu** = tiền đã nhận của đơn không hủy. **Dự kiến** = đơn chưa hủy nhưng chưa thu. Có đếm riêng số đơn cần hoàn tiền.
- Bán chạy tính theo giá lúc bán, lấy từ ảnh chụp món trong đơn.

## 4. Khi một thành phần gặp sự cố

| Sự cố | Website | Ghi chú |
|---|---|---|
| **Redis tắt** | **Vẫn chạy đầy đủ** | Cache đọc thẳng CSDL; giới hạn tần suất đếm trong RAM; chống dò mật khẩu tạm tắt. Mỗi thành phần chỉ chờ tối đa 0,5 giây ở lần lỗi đầu rồi bỏ qua Redis 30 giây. Đã kiểm thật bằng cách tắt container Redis (task 6.3). |
| **Gmail lỗi** | Vẫn chạy | Email được giữ trong outbox và tự thử lại; admin gửi lại ở trang Email & Events. |
| **Gemini lỗi / hết quota** | Vẫn chạy | Chatbot chuyển model dự phòng, hoặc báo tạm ngưng. Vector DB lỗi thì đưa toàn bộ chính sách vào prompt. |
| **MongoDB lỗi** | Mất trang sản phẩm / chatbot / tracking | Health check `readiness` báo không sẵn sàng. Tài khoản, đơn hàng và tồn kho (PostgreSQL) không mất dữ liệu. |
| **PostgreSQL lỗi** | Không đặt hàng hay đăng nhập được | Khôi phục từ bản sao lưu: [sao-luu-khoi-phuc.md](sao-luu-khoi-phuc.md). |

## 5. Bảo mật (tóm tắt)

- Đăng nhập bằng JWT. Mật khẩu băm BCrypt. Chống dò mật khẩu: 5 lần sai / 15 phút theo email, 20 lần theo IP.
- Phân quyền theo vai trò: mọi `/api/admin/**` chỉ dành cho admin.
- Tài khoản CSDL của ứng dụng chỉ có quyền đọc / ghi dữ liệu, không được sửa cấu trúc bảng.
- Server tự quyết giá, trạng thái và mã đơn; không nhận các giá trị này từ trình duyệt.
- File `.env` (mật khẩu, khóa) không được commit. Thư mục `backups/` cũng không được commit vì chứa dữ liệu khách hàng.

## 6. Kiểm thử

| Loại | Công cụ | Số lượng |
|---|---|---|
| Unit + tích hợp (PostgreSQL, MongoDB, Redis thật qua Testcontainers) | JUnit 5, Testcontainers | 263 test (50 lớp) |
| Hồi quy toàn ứng dụng qua API | MockMvc + 3 CSDL thật | 13 bộ, trong đó có tranh chấp đồng thời, tắt Redis, gửi lại email |
| Hợp đồng API (JSON không đổi khi nâng cấp) | `ApiContractTest -Dcontract=verify` | 23 endpoint |
| Kiến trúc module | ArchUnit | 4 quy tắc |
| Trình duyệt | Chrome (puppeteer) trên bản chạy Docker | Thanh toán, admin, chatbot, đăng nhập… |

```bash
cd backend && ./mvnw test                                        # toàn bộ test (cần Docker)
cd backend && ./mvnw test -Dtest=ApiContractTest -Dcontract=verify   # hợp đồng API (cần CSDL thật đang chạy)
```

Quá trình nâng cấp, từng task và kết quả kiểm thử được ghi chi tiết trong [prompt-nang-cap-database.md](prompt-nang-cap-database.md).
