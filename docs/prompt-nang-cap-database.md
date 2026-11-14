# PROMPT: Nâng cấp kiến trúc dữ liệu MAMAIS01 lên PostgreSQL + MongoDB + Redis

> Dán toàn bộ nội dung từ mục "VAI TRÒ VÀ MỤC TIÊU" trở xuống cho AI coding agent (ví dụ Claude Code)
> đang mở thư mục gốc dự án `MAMAIS01`. Prompt được viết sau khi đọc toàn bộ mã nguồn hiện tại
> (commit `21c79a8` + các sửa nhỏ sau đó).

---

## VAI TRÒ VÀ MỤC TIÊU

Bạn là kỹ sư backend Java/Spring Boot cấp cao. Nhiệm vụ: nâng cấp tầng dữ liệu của website thương mại điện tử
**MAMAIS01** từ **1 database (MongoDB Atlas)** lên kiến trúc **3 kho dữ liệu chuẩn thực tế**:

| Kho | Vai trò |
|---|---|
| **PostgreSQL** | Nguồn dữ liệu gốc (source of truth) cho **tiền và hàng**: người dùng, địa chỉ, wishlist, mã giảm giá, lượt dùng mã, **tồn kho theo size**, đơn hàng, chi tiết đơn |
| **MongoDB Atlas** (giữ nguyên) | Nội dung sản phẩm (tên, mô tả, ảnh, bảng size, đánh giá...), bộ sưu tập, **Vector DB của chatbot** (`chatbot_knowledge`), **tracking** (`tracking_events`) |
| **Redis** | Cache sản phẩm, chống spam dùng chung (rate limit), dữ liệu tạm có thời hạn |

Đây là bài tập lớn môn Java Web, yêu cầu dùng nhiều database và thể hiện kiến thức chuẩn: JPA/Hibernate,
quan hệ bảng, giao dịch ACID (`@Transactional`), chống bán vượt tồn kho khi nhiều người mua cùng lúc,
quản lý schema bằng Flyway, cache, kết hợp SQL với NoSQL.

---

## RÀNG BUỘC TUYỆT ĐỐI (KHÔNG ĐƯỢC VI PHẠM)

1. **Không thay đổi giao diện.** Không sửa bất kỳ file nào trong `frontend/` (component, trang, CSS, API client),
   trừ khi bắt buộc để sửa lỗi và đã hỏi ý kiến người dùng trước. Mọi thay đổi nằm ở backend và hạ tầng.
2. **Giữ nguyên hợp đồng API (API contract)** cho mọi endpoint: cùng URL, method, tham số, mã HTTP,
   **cùng cấu trúc JSON request/response**, gồm cả:
   - Khóa `_id` (không phải `id`) cho user, order, coupon, product, collection.
   - Tên boolean dạng `isActive`, `isFeatured`, `isGuest` (giữ `@JsonProperty`).
   - Bọc phản hồi `{ "success": true, ... }`, khối `pagination: { page, limit, total, pages }`.
   - Phản hồi lỗi `{ "message": "..." }` (GlobalExceptionHandler) và nội dung thông báo lỗi tiếng Việt hiện có.
   - Đối tượng lồng nhau: `order.items[]`, `order.shippingInfo`, `order.userObj { _id, name, email }`,
     `user.addresses[]`, `user.wishlist[]`, `product.variants[] { size, stock, sku }`.
   - Kiểu ngày giờ ISO-8601 như hiện tại.
3. **Giữ nguyên id cũ** (chuỗi ObjectId 24 ký tự của MongoDB) khi chuyển user, order, coupon sang PostgreSQL.
   Lý do: JWT đang chứa userId; link `/orders/{id}`; mã đơn 8 ký tự hiển thị cho khách = 8 ký tự cuối của id;
   chatbot tra đơn bằng mã này. Bản ghi mới tạo sau khi nâng cấp cũng phải có id dạng chuỗi tương thích
   (khuyến nghị: sinh ObjectId hex 24 ký tự bằng `org.bson.types.ObjectId`).
4. **Không mất dữ liệu.** Chỉ **sao chép** dữ liệu từ MongoDB sang PostgreSQL; **không xóa** collection cũ
   cho tới khi người dùng xác nhận. Mật khẩu giữ nguyên chuỗi BCrypt hiện có.
5. **Không làm hỏng các tính năng đang chạy:** chatbot Spring AI (7 tool), RAG / Vector DB, user tracking,
   trang Admin Analytics, upload ảnh Cloudinary, gửi email, đăng nhập Google.
6. **Bảo mật:** mọi mật khẩu / chuỗi kết nối nằm trong `backend/.env` (đã được `.gitignore`), cập nhật
   `backend/.env.example` với giá trị mẫu. Không in secret ra log hay commit.
7. **Làm từng task, dừng chờ xác nhận:** tuân thủ tuyệt đối mục "QUY TRÌNH LÀM VIỆC BẮT BUỘC" bên dưới.
   **Git:** chỉ commit khi người dùng đồng ý; không push.
8. Frontend dùng **Next.js 16 có thay đổi so với kiến thức cũ**: nếu buộc phải đọc/chạy frontend, xem
   `frontend/node_modules/next/dist/docs/` (quy định trong `AGENTS.md`).
9. Trước khi viết code, **đọc lại các file liên quan** để xác nhận hiện trạng (prompt này có thể lệch nếu code đã đổi).

---

## ĐIỂM DỪNG HIỆN TẠI (2026-11-13) — ĐỌC TRƯỚC KHI LÀM TIẾP

**Trạng thái (cập nhật 2026-11-14):** đã xong **giai đoạn 0–4** và **5.1–5.5**: đơn hàng chạy hoàn toàn trên PostgreSQL (đặt hàng = 1 giao dịch), giá lấy từ CSDL, freeship tính sau giảm giá, COD hoàn tất → đã thu, trạng thái đơn chỉ đi tiến từng bước + lịch sử ghi đúng người đổi, chống tạo đơn trùng (Idempotency-Key), admin tìm đơn qua API, email đơn hàng qua outbox (gửi sau commit, tự thử lại), thống kê SQL theo giờ VN tách thực thu / dự kiến, kiểm thử đồng thời (khóa dòng đơn khi đổi trạng thái). 11/11 quyết định đã chốt. Tiếp theo: **5.10** (hồi quy toàn bộ giai đoạn 5).

**Hệ thống hiện tại chạy như thế nào**

| Dữ liệu | Nơi lưu hiện tại | Ghi chú |
|---|---|---|
| Tài khoản, địa chỉ, wishlist | **PostgreSQL** (từ task 2.3) | MongoDB `users` chỉ còn là bản sao lưu, không đọc / ghi nữa |
| Mã giảm giá, lượt dùng mã | **PostgreSQL** (từ task 3.3) | MongoDB `coupons` chỉ còn là bản sao lưu |
| Tồn kho theo size, đã bán, sổ kho | **PostgreSQL** (từ 4.3 / 4.3a) | MongoDB giữ BẢN SAO tồn kho để lọc / sắp xếp, đồng bộ qua outbox (4.4), đối soát mỗi giờ |
| Đơn hàng, món, lịch sử trạng thái, thanh toán | **PostgreSQL** (từ task 5.3) | MongoDB `orders` chỉ còn là bản sao lưu (89 đơn), không nhận đơn mới |
| Sản phẩm (nội dung), bộ sưu tập | MongoDB | Giữ ở MongoDB (nội dung) |
| Vector DB chatbot, tracking | MongoDB | Giữ lâu dài ở MongoDB (đúng thiết kế) |
| Chống dò mật khẩu | **Redis** | Redis lỗi → không chặn ai (fail-open) |

- Xem dữ liệu PostgreSQL: **Adminer** http://localhost:8081 (hướng dẫn `docs/huong-dan-xem-du-lieu.md`).
- Kiểm thử hiện có: **239 test** (236 đạt, 3 chỉ chạy khi bật cờ), gồm 8 bộ hồi quy chạy cả ứng dụng (`regression/UserFlowRegressionTest`,
  `CouponFlowRegressionTest`, `InventoryFlowRegressionTest`, `OrderFlowRegressionTest`, `ProductUpdateRegressionTest`, `IdempotencyAndSearchRegressionTest`, `OrderEmailRegressionTest`, `ConcurrencyRegressionTest`); contract API **23/23**. Chạy: `cd backend && ./mvnw verify`;
  contract (cần Docker đang chạy): `./mvnw test -Dtest=ApiContractTest -Dcontract=verify`.
- Công cụ chuyển dữ liệu (chỉ đọc MongoDB, không ghi đè dữ liệu mới ở PostgreSQL):
  `java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=migrate --migration.steps=users,coupons,inventory,orders`.

**Khi làm tiếp**
1. Làm tiếp **5.10** theo danh sách giai đoạn 5 đã duyệt, theo đúng "QUY TRÌNH LÀM VIỆC BẮT BUỘC".
   đã gửi: bảng tồn kho theo **size** (P3: không màu) + sổ kho, chuyển tồn kho 35 sản phẩm / 44 size, InventoryService, outbox đồng bộ MongoDB, hồi quy).
2. **Quyết định cần chốt trước giai đoạn 5:** A4 (máy trạng thái đơn), C2 (giữ hàng tạm khi thanh toán online), C3 (tự `paid` khi COD hoàn tất),
   C4 (thống nhất freeship), E1 (từ chối khi giá đổi), E5 (tách doanh thu dự kiến / thực nhận).
3. ✅ (5.3) Đã gắn lại khóa ngoại `coupon_usages.order_id → orders` (V5, kiểm tra lúc commit) và đưa áp mã + trừ kho + lưu đơn vào chung 1 giao dịch.

**Việc tồn đọng / ghi nhận (chưa làm, cần người dùng quyết khi phù hợp)**
- Ảnh banner trang đăng nhập đang lấy trực tiếp từ trang `latuiatelier.com` (thương hiệu khác): nên tải ảnh của shop lên Cloudinary (tránh mất ảnh / bản quyền).
- Tài khoản thử "Probe" (`probe.claude.test@example.com`, 0 đơn) còn trong PostgreSQL — có thể xóa trong Adminer. "Test" có 1 đơn nên giữ.
- P1: trang Yêu thích không làm; nút tim / trang `/wishlist` vẫn còn trên giao diện (chưa gỡ, chờ người dùng quyết).
- Tìm kiếm chưa bỏ dấu ("hotel" không ra "HÔTEL"); `frontend/src/middleware.js` nên đổi tên `proxy.js` theo Next.js 16.
- Form admin Coupon chưa có ô "số lượt mỗi khách" (`perUserLimit` chỉnh qua API); FREESHIP / SALE50K đang giới hạn mỗi khách 1 lần (theo C1).
- Frontend còn 42 cảnh báo lint (0 lỗi), chủ yếu gợi ý dùng `<Image>` thay `<img>`.
- MongoDB `users`, `coupons`, `orders` giữ làm bản sao lưu tới giai đoạn 8 (xuất file sao lưu rồi mới xóa).
- Contract test vẫn lấy admin / sản phẩm / mã mẫu từ MongoDB (đơn mẫu đã lấy từ PostgreSQL ở 5.3) → chuyển hết sang PostgreSQL trước khi lưu trữ MongoDB ở giai đoạn 8.

## BẢNG TIẾN ĐỘ (AI phải cập nhật sau MỖI task)

> Ký hiệu trạng thái: ⬜ Chưa làm · 🔄 Đang làm · ⏸ Xong, chờ người dùng xác nhận · ✅ Hoàn thành (đã xác nhận)
> · ⚠️ Hoàn thành có lưu ý · ⏭ Bỏ qua / hoãn (ghi lý do) · ❓ Chờ người dùng quyết định
>
> Quy tắc cập nhật:
> - Bắt đầu task: đổi sang 🔄. Làm và kiểm thử xong: đổi sang ⏸, điền ngày, kết quả kiểm thử, ghi chú.
> - Người dùng xác nhận: đổi sang ✅ và điền mã commit (nếu đã commit).
> - Mỗi dòng ghi ngắn gọn: test nào đã chạy, kết quả, điều chưa kiểm tra được.
> - Cập nhật thêm dòng "Tổng quan" ở cuối bảng (số mục ✅ / tổng).
> - Không xóa dòng; việc phát sinh ngoài kế hoạch thì thêm dòng mới vào đúng giai đoạn, đánh dấu "(phát sinh)".

### Giai đoạn 0. Khảo sát
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 0.1 | Đọc lại code, xác nhận hiện trạng khớp prompt | ✅ | 2026-11-12 | Backend không đổi so với commit `21c79a8`; 12 controller, 46 endpoint, 11 model; xác nhận 10 lỗi có sẵn đúng vị trí (vd. `OrderService` dòng 95 giá từ client, dòng 207/220 NPE đơn khách vãng lai, dòng 353 `ZoneId.systemDefault`, dòng 442 mã 6 ký tự); Docker đang chạy | `99672a5` | Chưa commit: sửa lỗi `itemsPrice` ở `CheckoutPage.jsx`, 2 file docs mới; 2 file docs cũ bị xóa từ trước |
| 0.2 | Đếm dữ liệu thật trong MongoDB (users, orders, coupons, products, variants) | ✅ | 2026-11-12 | Test tạm chỉ đọc (đã xóa). **users** 12 (3 admin, 4 Google), 2 địa chỉ, 0 wishlist, id đều là ObjectId, không trùng email. **products** 35 (35 đang bán), **44 variant, cả 44 thiếu sku**, size S/M/L/XL, tổng tồn 79, tổng sold 96, 0 đánh giá. **coupons** 3 (usedCount tổng 1, usedBy 1). **orders** 89 (pending 80, cancelled 5, completed 3, confirmed 1; 20 khách vãng lai; COD 76, chuyển khoản 13; paid 1), 90 item, tổng totalPrice 107.028.300đ, itemsPrice khớp item. Khác: collections 12, chatbot_knowledge 45, tracking_events 52 | | Lưu ý migration: sinh sku `<productId>-<size>`; **1 item trỏ tới sản phẩm đã bị xóa** (giữ snapshot, không FK); **85/89 đơn không có email giao hàng** → email xác nhận khách vãng lai thường không có địa chỉ (ảnh hưởng lỗi #5); 1 đơn thiếu quận/huyện |
| 0.3 | Liệt kê trường JSON frontend đang dùng, chụp mẫu JSON của các API chính (làm mốc so sánh) | ✅ | 2026-11-12 | Tạo `ApiContractTest` (chỉ chạy khi `-Dcontract=update|verify`, chỉ gọi API đọc, token tạo trong test): lưu **23 mốc** cấu trúc JSON (tên trường + kiểu, không có giá trị) vào `backend/src/test/resources/api-contract/`. Chạy `verify` lại: 23/23 khớp. Không có email / SĐT / id thật trong mốc. Bộ test thường: 6 đạt, 1 bỏ qua (test contract) | | Mốc `order-detail-admin-guest` = **HTTP 500** (xác nhận lỗi #4). Trường frontend dùng: user (`_id`, name, email, role, phone, addresses, wishlist, isActive, createdAt), order (`_id`, user, userObj, items, shippingInfo.*, orderStatus, paymentStatus, paymentMethod, itemsPrice, shippingPrice, discountAmount, totalPrice, couponCode, isGuest, createdAt), coupon (`_id`, code, description, discountType, discountValue, minOrderValue, maxDiscount, maxUses, usedCount, expiresAt, isActive), stats, reports, pagination |

### Giai đoạn 1. Hạ tầng
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 1.1 | PostgreSQL + Redis trong docker-compose (volume, healthcheck), `.env.example` | ✅ | 2026-11-12 | postgres 16.8-alpine + redis 7.4.2-alpine **healthy**; cổng chỉ 127.0.0.1; PostgreSQL user `mamais01_owner`, TZ UTC; Redis: mật khẩu (truy cập không mật khẩu → NOAUTH), AOF bật, 256MB allkeys-lru; **khởi động lại cả 2 → dữ liệu thử còn nguyên** (đã xóa dữ liệu thử); website 200; contract 23/23 khớp | | 4 biến mới đã thêm vào `backend/.env` (mật khẩu ngẫu nhiên, không hiển thị). Backend chưa phụ thuộc postgres/redis |
| 1.2 | Dependency JPA, Flyway, Redis, Cache, Testcontainers; tách package repository JPA / Mongo | ✅ | 2026-11-12 | Thêm data-jpa (Hibernate 6.6.53), postgresql 42.7.11, flyway 11.7.2 (+ postgresql), data-redis, cache, Testcontainers 1.21.4. `PersistenceConfig`: phân repository theo kiểu (`JpaRepository` → PostgreSQL, `MongoRepository` → MongoDB), không cảnh báo store. Khởi động: 5 repo Mongo, 0 repo JPA, Hikari kết nối PostgreSQL 16.8, Flyway OK (chưa có migration). Docker: backend kết nối `postgres:5432`, `depends_on` healthy. Test thường 6 đạt; contract 23/23; website + frontend 200 | | `ddl-auto=validate`, `open-in-view=false`, JDBC UTC; Redis repository tắt. `@Transactional` hiện có trong OrderService giờ gắn với transaction manager JPA (không ảnh hưởng thao tác Mongo) |
| 1.3 | Flyway V1: toàn bộ schema (gồm `inventory_movements`, `order_status_history`, `outbox_events`, `payments`) | ✅ | 2026-11-12 | `V1__create_core_schema.sql`: 14 bảng (users, user_addresses, user_wishlist, coupons, coupon_usages, product_variants, product_sales, inventory_movements, orders, order_items, order_status_history, payments, idempotency_keys, outbox_events) + sequence `order_number_seq`. `SchemaMigrationTest` (Testcontainers PostgreSQL 16.8): **9/9 đạt** (migrate + chạy lại + validate; email / mã trùng không phân biệt hoa thường; tồn kho không âm; variant trùng kể cả màu rỗng; trạng thái sai; sổ kho delta 0; cascade xóa đơn; xóa khách giữ đơn; sequence). Database thật: Flyway áp dụng v1 thành công, 14 bảng, chưa có dữ liệu. Toàn bộ test 15 đạt / 1 bỏ qua; contract 23/23; website 200 | | Cột chuẩn bị sẵn: `color`, `order_number`, `per_user_limit`, `released_at`, bảng `payments`. **Lưu ý migration (giai đoạn 5):** `total_price >= 0` có thể vướng đơn cũ nếu giảm giá lớn hơn tiền hàng + ship; kiểm tra khi chuyển dữ liệu |
| 1.4 | Tài khoản DB phân quyền (B2) | ✅ | 2026-11-12 | Script `docker/postgres/initdb/10-create-app-role.sh` (tạo / cập nhật `mamais01_app`, chạy lại an toàn) + Flyway callback `afterMigrate.sql` (cấp SELECT/INSERT/UPDATE/DELETE + sequence, thu hồi quyền trên `flyway_schema_history`, default privileges cho bảng sau này). Ứng dụng dùng `APP_DB_USER`, Flyway dùng `POSTGRES_USER`. Test: `SchemaMigrationTest` **10/10** (thêm test tài khoản app: ghi được; DROP / ALTER / CREATE / TRUNCATE / đọc lịch sử migration bị chặn). DB thật: `mamais01_app` không superuser / createdb / createrole; pool 10 kết nối bằng app; quyền trên `orders` = DELETE,INSERT,SELECT,UPDATE; DROP bằng app → "must be owner". Toàn bộ test 16 đạt / 1 bỏ qua; contract 23/23; website 200 | | Thêm `APP_DB_USER`, `APP_DB_PASSWORD` (ngẫu nhiên) vào `backend/.env`. **Còn lại:** `mamais01_owner` là superuser do image PostgreSQL tạo; production nên tách tài khoản quản trị riêng |
| 1.5 | Actuator health (A7), log có mã truy vết (B3), cấu hình kết nối (B4) | ✅ | 2026-11-12 | Actuator: chỉ mở `health`; khách thấy UP/DOWN, ADMIN thấy chi tiết (`OperationalHealthTest`: db=UP PostgreSQL, mongo=UP, redis=UP 7.4.2); readiness = PostgreSQL + MongoDB; `/actuator/**` khác chỉ ADMIN (`/actuator/env` → 403); Docker healthcheck backend dùng readiness (healthy). **Tắt Redis:** health tổng DOWN, readiness UP, website + frontend 200; bật lại tự UP. `RequestIdFilter` (header `X-Request-Id`, MDC, log `[req:...]`): unit test 3/3 (tự sinh, giữ giá trị hợp lệ, thay giá trị độc hại). Hikari: pool 10, chờ 5s, `statement_timeout` 15s; Mongo: timeout 5s / 30s. Toàn bộ test 19 đạt / 2 bỏ qua; contract 23/23 | | Health mail tắt (email không thiết yếu). Phát hiện: SecurityConfig vốn `permitAll` mọi đường dẫn ngoài `/api/**` → đã chặn rõ `/actuator/**` |
| 1.6 | Swagger (D9), CI GitHub Actions (D11), khung package theo module (D1) | ✅ | 2026-11-12 | **Swagger** springdoc 2.8.17: `/swagger-ui.html` 200, OpenAPI 3.1, 38 đường dẫn, nút Authorize (JWT); cờ `SWAGGER_ENABLED` mặc định tắt (máy phát triển bật trong `backend/.env`); tắt cờ → không còn tài liệu API. **CI** `.github/workflows/ci.yml` (backend `./mvnw verify` Java 21; frontend `npm ci` + `npm run build` Node 22): actionlint hợp lệ; chạy `./mvnw -B -ntp verify` cục bộ: 23 đạt / 2 bỏ qua, BUILD SUCCESS. **Module** `user`, `catalog`, `inventory`, `order`, `coupon`, `common` (package-info mô tả trách nhiệm + phân lớp). **ArchitectureTest** (ArchUnit 1.4.1) 4 quy tắc: repository nội bộ module, controller không gọi repository, common không phụ thuộc module, controller không dùng entity; **thử cố tình vi phạm → test bắt đúng** (đã xóa code thử). Contract 23/23; website + frontend 200 | | CI chưa chạy trên GitHub (chưa push). Frontend `npm run lint` chưa đưa vào CI vì có 3 lỗi lint có sẵn (`set-state-in-effect`) |
| 1.7 (phát sinh) | Đường dẫn không tồn tại trả **500** + thông báo tiếng Anh thay vì **404** (do `GlobalExceptionHandler` bắt mọi lỗi thành 500). Đề xuất: xử lý `NoResourceFoundException` / `NoHandlerFoundException` → 404 `{"message": "Không tìm thấy đường dẫn"}` | ✅ | 2026-11-12 | Đã sửa `GlobalExceptionHandler` + `GlobalExceptionHandlerTest` 2/2. Chạy thật: `/abc.png`, `/khong-ton-tai` → 404 tiếng Việt; lỗi nghiệp vụ cũ giữ nguyên (`/api/products/slug/...` → 404 "Product not found"). Toàn bộ test 25 đạt / 2 bỏ qua; contract 23/23; swagger, website, frontend 200 | | Người dùng đồng ý sửa |
| 1.8 (phát sinh) | Bộ bắt lỗi chung trả **nguyên văn thông báo lỗi nội bộ** cho người dùng (có thể lộ chi tiết kỹ thuật: SQL, tên class) và dùng `printStackTrace()` thay vì log có mã truy vết. Đề xuất: ghi log đầy đủ (kèm `requestId`), trả cho người dùng thông báo chung `"Đã xảy ra lỗi, vui lòng thử lại"` kèm mã truy vết để tra log | ✅ | 2026-11-12 | Lỗi bất ngờ: log `ERROR` đầy đủ (MDC requestId), người dùng nhận `{message chung, requestId}`. Lỗi do dữ liệu gửi lên: JSON hỏng → 400, tham số sai kiểu / thiếu → 400, sai phương thức → 405, sai Content-Type → 415 (trước đây đều 500 + thông báo kỹ thuật tiếng Anh). Lỗi nghiệp vụ cũ giữ nguyên thông báo. `GlobalExceptionHandlerTest` 4/4 (gồm test không lộ chi tiết nhưng log đầy đủ); toàn bộ test 27 đạt / 2 bỏ qua. Contract: **chỉ** `order-detail-admin-guest` (lỗi #4) đổi có chủ đích (thêm `requestId`) → cập nhật mốc, verify 23/23; website + frontend 200 | | Người dùng đồng ý sửa |

### Giai đoạn 2. Người dùng
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 2.1 | Entity / repository: users, user_addresses, user_wishlist | ✅ | 2026-11-12 | Module `user`: `UserEntity` (@Version, giữ createdAt cũ), `UserAddressEntity` (thứ tự, quận/huyện cho phép rỗng), `UserWishlistItem` (thêm / bỏ từng dòng); `UserJpaRepository` (email theo `lower()` dùng đúng index, nạp kèm địa chỉ 1 truy vấn, tìm kiếm LIKE có escape), `UserWishlistRepository`. **V2** migration: UNIQUE (user_id, position) kiểm tra khi COMMIT. `UserRepositoryTest` (Testcontainers + `ddl-auto=validate`) **6/6**: lưu / đọc + thứ tự địa chỉ, email không phân biệt hoa thường + chặn trùng, thay toàn bộ địa chỉ không lỗi, version tăng, wishlist, tìm kiếm + escape `%`. Chuyển `@EnableMongoAuditing` từ class main sang `MongoConfig` (sửa lỗi test slice; ops test xác nhận auditing vẫn bật). DB thật: Flyway v1 + v2 thành công, ràng buộc deferrable. Toàn bộ test 33 đạt / 3 bỏ qua; contract 23/23; website + frontend 200 | | Chưa có code nào dùng repository mới: website vẫn đọc người dùng từ MongoDB. Lưu ý: test chạy với database thật (contract / ops) cũng chạy Flyway trên DB thật |
| 2.2 | Migration dữ liệu users (giữ id, mật khẩu BCrypt) + báo cáo đối chiếu | ✅ | 2026-11-12 | Công cụ `migration/MongoToPostgresMigration` (chỉ chạy với profile `migrate`, MongoDB chỉ đọc) + `UserDocumentMapper` + `UserImportService` (module user). Test: mapper 4/4, import service 1/1 (tạo mới → chạy lại không đổi → sửa thì cập nhật, giữ nguyên thời gian gốc). **Chạy thật lần 1:** tạo 12, bỏ qua 0, **đối chiếu từng trường 12/12 khớp**. **Lần 2:** không đổi 12 (không tạo trùng). Mã thoát: 0 khi thành công, 1 khi lỗi. PostgreSQL: 12 tài khoản (3 admin, 4 Google), mật khẩu BCrypt 12/12, id ObjectId 12/12, 2 địa chỉ, 0 wishlist — khớp số liệu task 0.2. Toàn bộ test 38 đạt / 3 bỏ qua; contract 23/23; website + frontend 200 | | Website vẫn đọc người dùng từ MongoDB (chuyển ở task 2.5). Sửa trong lúc làm: entity tự ghi đè `updatedAt` (thêm cờ giữ thời gian khi chuyển dữ liệu); wishlist dùng `Persistable` (id tự gán) để thêm / xóa không lỗi. Lệnh: `java -jar target/backend-0.0.1-SNAPSHOT.jar --spring.profiles.active=migrate --migration.steps=users` |
| 2.2a (phát sinh) | **Lỗi #4:** xem / hủy đơn của khách vãng lai (đơn không gắn tài khoản) → `NullPointerException` → 500. Sửa: so sánh an toàn với null → admin xem được (200), người khác nhận 403 | ✅ | 2026-11-12 | `OrderService.getOrderById` / `cancelOrder` dùng `Objects.equals` (cùng kiểu lỗi ở `ProductService` kiểm tra đánh giá trùng cũng sửa luôn). Test mới `OrderServiceAccessTest` 3/3 (bỏ bản sửa thì 3 test lỗi NPE → chứng minh test bắt đúng lỗi). Toàn bộ test 41 đạt / 3 bỏ qua. Contract: **chỉ** `order-detail-admin-guest` đổi có chủ đích 500 → 200 (cùng cấu trúc đơn hàng như admin xem đơn thường) → cập nhật mốc, verify 23/23; website + frontend 200 | | Người dùng yêu cầu sửa lỗi hiện tại trước task mới |
| 2.2b (phát sinh) | **Lỗi #5 + #6:** email đơn hàng luôn gửi về **1 địa chỉ cố định ghi cứng trong code** (khách không bao giờ nhận email); mã đơn trong email 6 ký tự nhưng trang tra cứu cần 8 ký tự. Sửa: gửi tới email tài khoản / email giao hàng của khách, không có thì bỏ qua + log; mã đơn thống nhất 8 ký tự | ✅ | 2026-11-13 | Bỏ địa chỉ email ghi cứng. Người nhận: email khách nhập khi đặt đơn → không có thì email tài khoản → không có cả hai (khách vãng lai không nhập email) thì bỏ qua + log. Mã đơn trong tiêu đề / nội dung email đổi sang 8 ký tự (giống website, trang tra cứu, chatbot). Lỗi gửi email không làm hỏng đơn đã đặt; `System.err` / `printStackTrace` → log chuẩn có `requestId`, không ghi địa chỉ email khách vào log. Test mới `OrderEmailTest` 4/4. Toàn bộ test 45 đạt / 3 bỏ qua; contract 23/23 không đổi; website + frontend 200 (/, /shop, /checkout, /orders) | | Không tạo đơn thật để thử gửi email (tránh thêm dữ liệu rác vào MongoDB) — kiểm bằng test với EmailService giả lập |
| 2.2c (phát sinh) | **Checkout F5 bị đá về /shop:** lần vẽ đầu (hydrate) giỏ hàng chưa nạp từ localStorage → tưởng giỏ trống → chuyển trang. Sửa: chỉ kiểm tra giỏ trống sau khi đã nạp xong. Không đổi giao diện | ✅ | 2026-11-13 | Nguyên nhân: lúc hydrate, Zustand trả trạng thái ban đầu (giỏ trống, chưa đăng nhập) → effect chuyển về /shop. Hệ quả thứ 2 phát hiện thêm: form mất tự điền họ tên / SĐT / địa chỉ. Sửa: `CheckoutPage` chỉ vẽ `CheckoutContent` sau khi chạy trên trình duyệt; `useHasMounted` dùng `useSyncExternalStore` (bỏ setState trong effect). Kiểm bằng Chrome thật (puppeteer, ngoài project): **code cũ** mở /checkout → bị chuyển /shop; **code mới** mở và F5 vẫn ở /checkout, form tự điền đúng, không lỗi JS. `npm run build` đạt; lint frontend 36 → 34 lỗi | | Giao diện không đổi (trước khi hydrate vẫn vẽ trống như cũ) |
| 2.2d (phát sinh) | **Lint frontend 36 lỗi** (không gây crash hiện tại): xóa 2 file chết `AdminRoute`/`PrivateRoute` (dùng `Navigate` của react-router, không còn được dùng), sửa hook gọi có điều kiện ở `CollectionCarousel`, hàm dùng trước khi khai báo, ký tự `"`/`'` chưa escape. Không đổi giao diện | ✅ | 2026-11-13 | Lint frontend **36 → 0 lỗi** (cảnh báo 45 → 42). Xóa 4 file chết không ai dùng: `AdminRoute`, `PrivateRoute` (react-router cũ), `SearchBar`, `useSearch`. Hook dùng chung mới `useAsyncData` (loading tính ra, bỏ kết quả cũ khi đổi trang / bộ lọc nhanh, `reload`, `setData`) áp cho Collections, Coupons, Khách hàng, Đơn hàng admin, Sản phẩm, Product grid, Chi tiết đơn, Shop. Modal Coupon / Sản phẩm nạp form theo prop không cần effect; Header / Footer / ProductDetail / WelcomeModal / Carousel đọc trình duyệt bằng `useSyncExternalStore`; Carousel hết gọi hook có điều kiện; Đơn của tôi bỏ qua kết quả tab cũ. **Kiểm bằng Chrome thật: 27/27 đạt**: 13 mục trang công khai (lời chào, carousel desktop + điện thoại, Shop + lọc, tìm nhanh Header, chi tiết + đã xem gần đây, hồ sơ tự điền) và 14 mục trang admin / đơn hàng với API giả lập (không đụng database): danh sách, Sửa / Tạo mới điền form đúng, phân trang, lọc trạng thái, chi tiết đơn mã 8 ký tự; không lỗi JS / hydration. **Code cũ** chạy cùng kịch bản: đổi tab nhanh ở "Đơn của tôi" bị danh sách cũ ghi đè (lỗi thật, nay đã hết). `npm run build` đạt | | Giao diện không đổi. Ghi nhận thêm (chưa sửa, ngoài phạm vi): tìm "hotel" không ra "HÔTEL" (tìm kiếm chưa bỏ dấu); `middleware.js` nên đổi tên `proxy.js` theo Next.js 16 |
| 2.3 | Chuyển AuthService, AuthController (admin users), JwtAuthFilter sang PostgreSQL | ✅ | 2026-11-13 | `AuthService` + `AuthController` chuyển vào module `user` (PostgreSQL); `UserAccountService` là cổng duy nhất cho module khác (JwtAuthFilter, OrderService); xóa `UserRepository` MongoDB; `model.User` chỉ còn là dữ liệu API (giữ nguyên JSON). **Bảo mật:** bỏ đoạn code cũ ghi mật khẩu người dùng nhập + mã băm ra log mỗi lần đăng nhập. Thêm: đăng ký trùng email cùng lúc → 400 (chỉ mục unique); vai trò sai → 400; dữ liệu quá dài → 400 tiếng Việt (trước sẽ là 500 khi lên PostgreSQL); 2 người cùng sửa → 409; trang admin nạp wishlist / địa chỉ theo lô (không N+1); thời gian tới mili giây như cũ. Công cụ chuyển dữ liệu từ giờ **không ghi đè** tài khoản đã có ở PostgreSQL (trừ khi bật `--migration.users.overwrite-existing=true`). **Test:** `AuthServiceTest` 10/10 trên PostgreSQL thật (đăng ký, đăng nhập, mật khẩu BCrypt cũ $2a$/$2b$ từ Node.js, khóa tài khoản, hồ sơ + địa chỉ đổi thứ tự, wishlist, đổi mật khẩu, tìm kiếm admin, đổi quyền / email trùng, không lộ mật khẩu ra log); import không ghi đè 1/1; xung đột 409 1/1. Toàn bộ test 60 chạy: 57 đạt, 3 bỏ qua. Đồng bộ lại MongoDB → PostgreSQL: 12/12 khớp. Contract **23/23 khớp** (me, admin-users, đơn hàng...). HTTP thật trên Docker: 11/11 bước (đăng ký, trùng email, sai mật khẩu, hồ sơ + địa chỉ, wishlist, đổi mật khẩu, không token → 403, log 0 dòng lộ mật khẩu) rồi xóa tài khoản thử. Trình duyệt 27/27 | | **Cần người dùng:** đăng nhập thử bằng tài khoản thật (thường + Google) và xem hồ sơ / wishlist / trang Khách hàng. MongoDB `users` giữ nguyên làm bản sao lưu, không còn được đọc / ghi |
| 2.3a (phát sinh) | **Địa chỉ mặc định không bao giờ được lưu (lỗi có từ trước):** lớp `Address` trả JSON tên `"default"` thay vì `"isDefault"` (Lombok đặt tên getter `isDefault()`), nên frontend đọc `a.isDefault` luôn ra rỗng; chiều ngược lại frontend gửi `isDefault: true` cũng bị bỏ qua. Đề xuất: thêm `@JsonProperty("isDefault")` để JSON đúng tên frontend đang dùng (giữ thêm `"default"` nếu cần tương thích) | ✅ | 2026-11-13 | `Address` JSON dùng đúng tên `isDefault` (giữ thêm `default`). Nghiệp vụ **đúng 1 địa chỉ mặc định** khi có địa chỉ: chọn cái đầu được đánh dấu, không chọn thì địa chỉ đầu tiên; áp ở 3 lớp: entity `replaceAddresses`, mapper chuyển dữ liệu, PostgreSQL `V3` (sửa dữ liệu cũ + ràng buộc `EXCLUDE ... WHERE is_default DEFERRABLE`). Dữ liệu thật: 1 địa chỉ bị mất cờ → V3 sửa (2/2 mặc định). Test: AddressJsonTest 2/2, AuthServiceTest 13/13, Schema 11/11 (thêm 2 mặc định bị chặn, đổi mặc định trong 1 giao dịch commit được), mapper 5/5; toàn bộ 78 chạy: 75 đạt, 3 bỏ qua; contract 23/23; HTTP thật (lưu như trang Hồ sơ, chọn địa chỉ thứ 2, F5 vẫn đúng) rồi xóa tài khoản thử; trình duyệt 27/27. Đồng bộ lại: 11 không đổi, 1 giữ bản PostgreSQL (tài khoản người dùng vừa thêm wishlist khi thử 2.3: cơ chế không ghi đè hoạt động đúng) | | Người dùng yêu cầu sửa |
| 2.4 | Chống dò mật khẩu (A6), giới hạn đầu vào (A10) | ✅ | 2026-11-13 | **A6:** `LoginAttemptService` (Redis) đếm sai theo email (5 lần / 15 phút) và theo IP (20 lần, cấu hình được), kiểm tra TRƯỚC khi so mật khẩu → 429 "Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút"; đúng thì xóa bộ đếm email; email không tồn tại cũng tính; khóa Redis dùng SHA-256 của email (không lưu email chữ); Redis lỗi → không chặn ai, log cảnh báo, bỏ qua Redis 30 giây (đăng nhập không bị chậm 2 giây mỗi lần). **A10:** `Pagination` chuẩn hóa page / limit (1..100) cho 4 API danh sách; Bean Validation tiếng Việt cho đăng ký / đăng nhập / đổi mật khẩu / hồ sơ / địa chỉ; đặt hàng tối đa 50 món, qty 1–99, độ dài thông tin giao hàng khớp cột PostgreSQL; đánh giá điểm 1–5, bình luận ≤ 1000. **Lỗi thật đã chặn:** qty âm làm tồn kho TĂNG + tổng tiền âm; page=0 / limit=0 / limit âm → 500; đăng ký / đổi mật khẩu > 72 byte → 500 (BCrypt); đánh giá thiếu điểm → 500. **Test:** LoginAttemptServiceTest 5/5 trên Redis thật (lần 6 bị chặn, hết hạn, theo IP, không lưu email chữ, Redis lỗi fail-open), AuthServiceTest 12/12, InputLimitsTest 6/6; toàn bộ 73 chạy: 70 đạt, 3 bỏ qua; contract 23/23. **Thật trên Docker:** limit=100000 → 100, limit=0 / page=0 / limit=-5 → 200 (trước 500); qty -5 → 400 trước khi ghi DB; sai 5 lần → lần 6: 429; tắt Redis → đăng nhập vẫn chạy (lần đầu 2 giây, sau đó 0,01 giây), bật lại tự chặn tiếp; trang đăng nhập hiện đúng thông báo 429; trình duyệt 27/27; đã dọn bộ đếm thử | | Khác đặc tả có chủ đích: ngưỡng theo IP để 20 thay vì 5 (Docker Desktop cho mọi kết nối từ máy chủ cùng 1 IP 192.168.65.1; thực tế nhiều khách chung wifi). Không tin X-Forwarded-For (giả được); khi chạy sau reverse proxy cần bật forward-headers |
| 2.5 | Hồi quy: đăng ký, đăng nhập, Google, token cũ, hồ sơ, địa chỉ, wishlist, admin users | ✅ | 2026-11-13 | **Test hồi quy chạy CẢ ứng dụng** `regression/UserFlowRegressionTest` 8/8 (PostgreSQL + Redis + MongoDB thật trong container, gọi HTTP như frontend, kiểm tra mã trạng thái VÀ tên từng trường JSON): đăng ký / đăng nhập / trùng email; sai 5 lần → 429; tài khoản cũ từ MongoDB (mật khẩu bcryptjs $2a$, **token cũ** vẫn dùng được, ngày tạo giữ nguyên, `isDefault`); token sai / id không tồn tại / tài khoản bị khóa → 403 ngay; hồ sơ + địa chỉ + quá dài 400 + wishlist + đổi mật khẩu; **Google** (giả lập Google); admin: khách thường 403, danh sách / tìm / limit 100 / khóa / đổi quyền / không khóa admin / 404; đặt hàng: SĐT vào hồ sơ PostgreSQL, admin xem đơn Mongo có email khách từ PostgreSQL, qty âm 400. **Google tách thành `GoogleIdentityClient`**: thời gian chờ 5 giây (trước không có, Google chậm làm treo đăng nhập), **chặn email Google chưa xác minh** (chống chiếm tài khoản qua liên kết theo email), test 4/4 với Google giả lập + 3 kịch bản trong AuthServiceTest (16/16). Toàn bộ test 93 chạy: 90 đạt, 3 bỏ qua. Contract 23/23 (cập nhật có chủ đích `admin-users`: tài khoản mới nhất nay có địa chỉ, địa chỉ thêm trường `isDefault` từ 2.3a; người dùng vẫn đủ 14 trường). Trình duyệt 28/28; chatbot thật 200 | | Không gọi Google / gửi email thật trong test. Ghi chú: contract chụp theo dữ liệu thật nên đổi khi dữ liệu đổi (như lần này) |
| 2.5a (phát sinh) | **Backend không khởi động được khi thiếu `GEMINI_API_KEY`** (máy mới clone, CI): lớp cấu hình kết nối embedding của Spring AI 1.1.8 không có điều kiện bật / tắt, luôn báo "project-id must be set" (xuất hiện từ khi thêm module embedding). Sửa: `ChatbotEnvironmentPostProcessor` loại lớp đó khi thiếu key | ✅ | 2026-11-13 | Phát hiện nhờ test hồi quy 2.5. Kiểm chứng: chạy jar thật không có key → readiness 200, sản phẩm 200, chatbot trả "Chatbot chưa được cấu hình…", 0 lỗi project-id; có key → chatbot 200 | | Sửa ngay vì chặn test hồi quy / CI; báo người dùng |
| 2.5b (phát sinh) | **Lỗi người dùng báo ở trang Tài khoản:** "A component is changing a controlled input to be uncontrolled" (ProfilePage ô Email `value={user?.email}`). Nguyên nhân: các trang cần đăng nhập không có bước kiểm tra; đăng xuất ngay trên trang → `user` = null → ô nhập nhận `undefined`. Thêm nữa: chưa đăng nhập mở /profile vẫn hiện form hồ sơ trống | ✅ | 2026-11-13 | Thành phần dùng chung `RequireAuth` bọc Tài khoản, Đơn hàng của tôi, Chi tiết đơn, Yêu thích: chưa đăng nhập → /auth?from=<trang> (đăng nhập xong quay lại đúng trang); đăng xuất trên trang → gỡ nội dung trước, nút Đăng xuất vẫn đưa về trang chủ như cũ; ô Email `?? ''`. Tái hiện bằng Chrome thật: **trước** đăng xuất trên /profile → đúng lỗi trong ảnh; **sau**: không lỗi, chưa đăng nhập → /auth?from=%2Fprofile. Lưu địa chỉ 3 lần (tạo, đổi phường, đổi tỉnh) + F5 + Thanh toán tự điền: đúng. Trình duyệt 31/31; `npm run build` đạt; lint 0 lỗi; đã xóa tài khoản thử | | Giao diện không đổi với người đã đăng nhập |
| 2.5c (phát sinh) | **Trang Yêu thích hiển thị sai (lỗi có từ trước):** `WishlistPage` đưa thẳng `user.wishlist` (danh sách MÃ sản phẩm) vào `ProductCard` (cần đối tượng sản phẩm). Đề xuất: backend thêm API trả sản phẩm đầy đủ của wishlist (chỉ sản phẩm còn bán, giữ thứ tự thêm vào), frontend dùng API đó; không đổi giao diện | ➖ không làm | 2026-11-13 | | | Người dùng quyết định không làm trang Yêu thích (xem P1) |

### Giai đoạn 3. Mã giảm giá
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 3.0 (đã duyệt) | **Thay đổi hành vi cần người dùng đồng ý:** khi đặt hàng mà mã không còn dùng được (hết hạn / hết lượt / đã dùng / chưa đủ tối thiểu), hiện tại backend **lặng lẽ bỏ mã và vẫn tạo đơn giá đầy đủ**. Đề xuất: **từ chối đặt hàng, báo rõ lý do** để khách gỡ mã hoặc đổi mã (thực tế các sàn làm vậy) | ✅ | 2026-11-13 | | | Người dùng đồng ý: mã không dùng được khi đặt hàng → từ chối, báo rõ lý do (làm trong 3.3) |
| 3.1 | Entity / repository: coupons, coupon_usages; khóa lạc quan (A5). **Flyway V4:** thêm `guest_phone` (C1 cho khách vãng lai), chỉ mục đếm lượt theo (mã, khách) chưa hoàn; tạm bỏ khóa ngoại `order_id → orders` (đơn còn ở MongoDB tới giai đoạn 5, gắn lại sau). File: `coupon/entity`, `coupon/repository`, `V4__coupon_usage_rules.sql`. Kiểm thử: Testcontainers (ràng buộc, khóa lạc quan, quyền tài khoản app) | ✅ | 2026-11-13 | Module `coupon`: `CouponEntity` (tiền BigDecimal numeric(12,2), `@Version`), `CouponUsageEntity`, `CouponJpaRepository` (tìm mã không phân biệt hoa thường; **giành / hoàn lượt bằng 1 câu UPDATE nguyên tử có điều kiện**, tăng version), `CouponUsageRepository` (đếm lượt còn hiệu lực theo tài khoản / SĐT, lượt theo đơn). **V4**: bỏ tạm khóa ngoại order_id, thêm `guest_phone`, chỉ mục đếm lượt, 1 đơn tối đa 1 lượt / mã, CHECK `used_count <= max_uses`, CHECK phần trăm ≤ 100, CHECK lượt gắn đơn phải biết của ai. **Test** `CouponRepositoryTest` 8/8 trên PostgreSQL thật: **20 luồng cùng giành 5 lượt → đúng 5 thành công**, mã trùng (hoa thường) bị chặn, hoàn lượt không xuống dưới 0, đếm lượt bỏ qua lượt đã hoàn, 1 đơn 1 lượt, ràng buộc CSDL, 2 admin cùng sửa → người sau bị từ chối, khách dùng mã trong lúc admin đang sửa → admin nhận xung đột. Toàn bộ 101 chạy: 98 đạt, 3 bỏ qua. **DB thật:** Flyway V4 chạy, 3 ràng buộc mới có, khóa ngoại order_id đã bỏ, tài khoản app có SELECT/INSERT/UPDATE/DELETE; contract 23/23 | | Website vẫn đọc mã giảm giá từ MongoDB (chuyển ở 3.3); bảng coupons chưa có dữ liệu (chuyển ở 3.2) |
| 3.1a (phát sinh) | **Xem dữ liệu PostgreSQL trên trình duyệt** (người dùng yêu cầu): thêm Adminer 5.3.0 vào `docker-compose.yml` (http://localhost:8081, chỉ máy này truy cập, điền sẵn máy chủ `postgres`), hướng dẫn `docs/huong-dan-xem-du-lieu.md` | ✅ | 2026-11-13 | Kiểm bằng Chrome: trang mở 200; IP mạng LAN không truy cập được; đăng nhập bằng `mamais01_app` thành công (mật khẩu đọc từ .env, không in ra); thấy 14 bảng; mở `users` thấy 13 dòng; giao diện tiếng Việt | | Không ảnh hưởng backend / frontend |
| 3.2 | Migration coupons + usedBy: bước `coupons` trong công cụ chuyển dữ liệu (chạy lại an toàn, đối chiếu từng trường, không ghi đè dữ liệu mới ở PostgreSQL); `usedBy` → `coupon_usages` (không có mã đơn); mã cũ đặt `per_user_limit = 1` (C1). Kiểm thử: unit mapper + chạy thật, báo cáo số liệu (3 mã, usedCount 1, usedBy 1) | ✅ | 2026-11-13 | Bước `coupons` trong `MongoToPostgresMigration` + `CouponDocumentMapper` (chuẩn hóa Double / Integer → BigDecimal 2 số lẻ, mã in hoa; dữ liệu sai nghiệp vụ → báo lỗi, không tự sửa) + `CouponImportService` (mặc định không ghi đè; tài khoản trong usedBy không còn → lượt ẩn danh; ghi đè không xóa lượt thật có mã đơn). Test: mapper 4/4, import 3/3 trên PostgreSQL thật; toàn bộ 108 chạy: 105 đạt, 3 bỏ qua; contract 23/23. **Chạy thật lần 1:** nguồn 3 mã, 1 lượt (1 có tài khoản) → tạo 3, **đối chiếu 3/3 khớp**, mã thoát 0. **Lần 2:** không đổi 3. PostgreSQL: FREESHIP (cố định 30.000, tối thiểu 150.000, 0/500), SALE50K (cố định 50.000, tối thiểu 500.000, 0/∞), WELCOME20 (20%, trần 100.000, tối thiểu 200.000, 1/1000); cả 3 mỗi khách 1 lần; 1 lượt dùng gắn tài khoản có thật; tổng used_count = số lượt chưa hoàn | | Website vẫn đọc mã từ MongoDB (chuyển ở 3.3). Lệnh: `--spring.profiles.active=migrate --migration.steps=coupons`. Cân nhắc: FREESHIP / SALE50K thường cho dùng nhiều lần → có thể đặt per_user_limit = NULL (không giới hạn) nếu người dùng muốn |
| 3.3 | Chuyển CouponService, `/coupons/validate`, admin coupons, tool chatbot `checkCoupon` sang PostgreSQL; **1 bộ quy tắc duy nhất** cho kiểm tra mã và đặt hàng (hết lặp code). Nghiệp vụ: C1 (mỗi khách theo tài khoản / SĐT, mặc định 1 lần); **không vượt `max_uses` khi nhiều người đặt cùng lúc** (cập nhật nguyên tử có điều kiện); giảm giá không vượt tiền hàng (trước: mã cố định lớn hơn đơn → tổng âm); E3: đơn hủy khi pending / confirmed (khách hủy hoặc admin hủy) → hoàn lượt; ghi lượt dùng trước, lưu đơn MongoDB lỗi thì hoàn lại (bù trừ, tới giai đoạn 5 sẽ chung 1 giao dịch); admin tạo / sửa mã có kiểm tra (percent 1–100, fixed > 0, mã không trùng → 400 thay vì 500). JSON admin thêm `perUserLimit` (chỉnh qua API; form admin chưa có ô này để không đổi giao diện). Kiểm thử: service trên PostgreSQL thật, test đồng thời (nhiều luồng giành lượt cuối), contract | ✅ | 2026-11-13 | `coupon/service/CouponService` (PostgreSQL) thay service + repository MongoDB cũ; `CouponController` chuyển vào module coupon; `model.Coupon` thành dữ liệu API (+ `perUserLimit`). **1 bộ quy tắc** cho kiểm tra mã, chatbot và đặt hàng: giành lượt nguyên tử TRƯỚC rồi mới đếm lượt của khách (C1 không lọt khi đặt cùng lúc); khách vãng lai theo SĐT chuẩn hóa; tiền giảm BigDecimal, không vượt tiền hàng; mã không dùng được → 400 kèm lý do (3.0); E3 hoàn lượt khi khách hủy / admin hủy từ pending, confirmed; tạo đơn lỗi → giao dịch rollback → lượt tự trả. Đặt hàng **kiểm tra hết rồi mới ghi**. Admin: mã chỉ chữ không dấu / số / - _, trùng → 400, % ≤ 100, giá trị > 0, maxUses ≥ đã dùng, không xóa mã đã có người dùng (hãy tắt), sửa mã không tự bật lại mã đang tắt. Thông báo tiếng Việt (trước: tiếng Anh, "Minimum order value is 150000.0"). `/coupons/validate`: orderTotal sai kiểu → 400 (trước 500); đã đăng nhập thì kiểm tra luôn C1; chatbot `checkCoupon` cũng vậy. **Test:** CouponServiceTest 10/10 (**12 khách tranh 3 lượt → đúng 3**, **1 khách đặt 5 đơn cùng lúc → 1 đơn được giảm**, SĐT +84 / chấm / cách cùng 1 khách, hoàn lượt không trùng, quản trị), OrderCreateTest 4/4, toàn bộ 122 chạy: 119 đạt, 3 bỏ qua. Contract 23/23 (cập nhật có chủ đích `admin-coupons`: chỉ thêm `perUserLimit`). **Thật trên Docker:** kiểm tra mã (đúng tiền giảm, trần 100.000, tối thiểu, mã sai 404, orderTotal chữ 400), admin (danh sách, không xóa mã đã dùng, % > 100 và mã trùng 400); Chrome: nhập mã ở Thanh toán đúng tiền giảm; chatbot thật gọi `checkCoupon` trả đúng 60.000đ; trình duyệt 31/31; build frontend đạt | | Đơn vẫn lưu ở MongoDB: lượt mã (PostgreSQL) và đơn (MongoDB) gắn qua mã đơn do server cấp; giai đoạn 5 sẽ chung 1 giao dịch. Form admin chưa có ô `perUserLimit` (chỉnh qua API) |
| 3.3a (phát sinh) | **Lỗ hổng tạo đơn (mass assignment):** đơn nhận nguyên JSON trình duyệt gửi → gửi kèm `_id` của đơn khác thì **ghi đè đơn đó**; gửi `"paymentStatus":"paid"`, `"orderStatus":"completed"`, `deliveredAt`... được lưu nguyên. Kèm: tồn kho kiểm tra từng dòng → 2 dòng cùng size trừ kho xuống âm; món sau hết hàng thì món trước đã bị trừ kho; giá sản phẩm thiếu → 500 | ✅ | 2026-11-13 | Server tự cấp mã đơn, đặt lại trạng thái / thời gian / tiền giảm; kiểm tra toàn bộ món (gộp cùng sản phẩm + size) và mã giảm giá TRƯỚC khi trừ kho; giá thiếu / âm → 400. OrderCreateTest 4/4 (id + paid + completed bị bỏ qua; 3 + 3 với kho 5 → từ chối, kho không đổi; mã lỗi → không trừ kho, không lưu đơn) | | Sửa ngay trong 3.3 vì cùng luồng đặt hàng và là lỗ hổng bảo mật; báo người dùng |
| 3.3b (phát sinh) | **Bấm "Áp dụng" mã ở trang Thanh toán là GỬI LUÔN form đặt hàng** (nút trong form không có `type`, mặc định là submit; Enter trong ô mã và nút ✕ bỏ mã cũng vậy) → khách đã điền sẵn thông tin có thể bị đặt hàng ngay khi bấm Áp dụng | ✅ | 2026-11-13 | `CouponInput`: 2 nút `type="button"`, Enter chỉ áp mã. Chrome: trước — mỗi lần áp mã hiện thêm "Vui lòng chọn/nhập Họ tên" (form bị gửi); sau — chỉ còn thông báo áp mã. Trang admin Coupon hiện đúng lý do khi xóa thất bại. Không đổi giao diện | | Lỗi có từ trước, phát hiện khi kiểm thử 3.3 |
| 3.4 | Hồi quy mọi kịch bản mã (hợp lệ, hết hạn, hết lượt, chưa đạt tối thiểu, percent / fixed / trần, mỗi khách 1 lần, hoàn lượt khi hủy, khách vãng lai theo SĐT) bằng test chạy cả ứng dụng + trình duyệt (Thanh toán nhập mã, admin Coupon) + chatbot `checkCoupon` | ✅ | 2026-11-13 | **`regression/CouponFlowRegressionTest` 7/7** chạy cả ứng dụng (HTTP như frontend; đơn ở MongoDB, lượt mã ở PostgreSQL, container thật): admin tạo mã (JSON đủ 16 trường, mã in hoa, mỗi khách 1 lần) → kiểm tra mã (chưa đủ tối thiểu, trần 50k) → đặt hàng mã viết thường (giảm đúng, tổng đúng, trừ kho) → dùng lại bị chặn ở cả kiểm tra mã và đặt hàng (không tạo đơn, kho không đổi); khách vãng lai theo SĐT (0912 345 678 = +84912345678); hết lượt / hết hạn / đã tắt / không tồn tại → từ chối, không trừ kho; mã cố định > tiền hàng → giảm bằng tiền hàng; khách hủy → hoàn lượt + trả kho → dùng lại được; admin hủy khi đang giao → KHÔNG hoàn; admin hủy khi chờ xác nhận → hoàn; admin: không xóa mã đã dùng, sửa không bật lại, maxUses < đã dùng 400, mã trùng / % > 100 → 400, khách thường / chưa đăng nhập → 403; đặt hàng gửi kèm _id + paid + completed → bị bỏ qua. **Hạ tầng test:** `FullAppTestBase` dùng chung container + ứng dụng cho mọi test hồi quy (bộ mã chạy 3 giây). **Công cụ contract:** mảng rỗng khớp mảng có phần tử (khác biệt do dữ liệu không còn báo sai), bỏ ký hiệu "|empty"; mốc ghi đủ cấu trúc địa chỉ / bảng size / usedBy. Toàn bộ 129 chạy: 126 đạt, 3 bỏ qua; contract 23/23; Chrome nhập mã ở Thanh toán đúng | | Chatbot đã kiểm thật ở 3.3 (checkCoupon) |
| 3.4a (phát sinh) | **Giao diện Đăng ký bị cắt + bỏ đổi ngôn ngữ** (người dùng yêu cầu): tiêu đề "Tạo tài khoản" bị che dưới thanh menu vì cột form căn giữa theo chiều dọc mà form Đăng ký cao hơn màn hình; nút VI | EN đặt `absolute` đè lên tab | ✅ | 2026-11-13 | `AuthPage`: bỏ nút đổi ngôn ngữ và bộ chữ tiếng Anh (cố định tiếng Việt); cột form dùng `my-auto` + chừa chỗ thanh menu (form ngắn vẫn ở giữa, form dài bắt đầu từ trên). Chrome 1290×800 và điện thoại 390×844: tiêu đề không bị che, không còn nút ngôn ngữ; lint 0 lỗi | | Người dùng yêu cầu |
| 3.4b (phát sinh) | **Trang đăng nhập kiểu banner tách đôi** (người dùng yêu cầu): vào trang là 1 ảnh banner toàn màn hình, giữa chỉ có 1 chữ "ENTER" trắng trong suốt (ảnh lộ qua nét chữ, đọc được cả trên ảnh tối), rê chuột thì rõ hẳn, bấm mở tab Đăng nhập; bấm vào thì banner tách thành 2 nửa trượt sang 2 bên, form hiện ở giữa | ✅ | 2026-11-13 | `AuthPage`: 2 nửa của cùng 1 ảnh (ghép liền mạch) trượt ra (framer-motion, 0,9 giây), form hiện dần ở giữa; bấm chữ nào mở đúng tab đó; nút ✕ / phím Esc quay lại banner; bị chuyển tới từ trang cần đăng nhập (`?from=`) thì mở form ngay; màn hình hẹp: 2 nửa trượt hẳn ra, form chiếm toàn màn hình; tôn trọng "giảm chuyển động" của hệ điều hành; form ẩn thì không bấm / tab vào được (inert). Nút ACCOUNT khi chưa đăng nhập vốn đã dẫn tới /auth. Chrome 1290×800 + 390×844: banner → tách đôi → form "Tạo tài khoản" không bị menu che; Esc quay lại; /profile chưa đăng nhập → form mở ngay; đăng nhập sai 6 lần vẫn hiện 429; trình duyệt 36/36; lint 0 lỗi; build đạt | | Người dùng yêu cầu |

### Giai đoạn 4. Tồn kho
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 4.1 | Entity / repository: product_variants, product_sales, inventory_movements (A2) | ✅ | 2026-11-13 | `InventoryRepositoryTest` 10/10 trên PostgreSQL 16 (Testcontainers); `ArchitectureTest` 4/4; toàn bộ test 139 chạy (136 đạt, 3 bỏ qua); frontend lint 0 lỗi | `735797a` | Module `inventory`: `ProductVariantEntity` (@Version, stock >= 0, SKU unique), `ProductSalesEntity` (sold >= 0), `InventoryMovementEntity` (delta <> 0, stock_after >= 0); repositories hỗ trợ trừ/cộng kho nguyên tử và đối soát SUM(delta) = stock |
| 4.2 | Migration tồn kho + sold từ products.variants | ✅ | 2026-11-13 | `ProductDocumentMapperTest` 4/4; `InventoryImportTest` 4/4; chạy migration thật trên DB: 35 sản phẩm, 44 biến thể (SKU tự sinh), tổng tồn 79, tổng sold 96; sổ kho 18 dòng ban đầu, đối soát SUM(delta) = 79 == totalStock; đối chiếu 35/35 khớp; chạy lại lần 2 không đổi (35 unchanged); toàn bộ test 147 chạy (144 đạt, 3 bỏ qua) | `f32ac07` | Bước `inventory` trong `MongoToPostgresMigration`, `ProductDocumentMapper`, `InventoryImportService`; mặc định không ghi đè; lệnh: `--spring.profiles.active=migrate --migration.steps=inventory` |
| 4.3 | InventoryService: điều chỉnh kho, ghi sổ kho; admin sửa variant ghi qua PostgreSQL | ✅ | 2026-11-13 | `InventoryServiceTest` 5/5 (test đồng thời 10 luồng cùng mua món tồn 1 -> đúng 1 luồng thành công; admin điều chỉnh; hoàn kho; nạp hydrate đúng); `ProductServiceEventTest` 3/3; toàn bộ test 152 chạy (149 đạt, 3 bỏ qua) | `a18ae61` | `InventoryService` là cổng duy nhất cho tồn kho, trừ kho có điều kiện `decrementStock`, hoàn kho `incrementStock`, ghi nhận sổ kho `ADMIN_ADJUST`/`ORDER_PLACED`/`ORDER_CANCELLED`; `ProductService` nạp tồn kho thời gian thực từ PostgreSQL cho chi tiết sản phẩm và đồng bộ khi admin thêm/sửa size |
| 4.3a (phát sinh) | **Lỗi để lại sau 4.3:** website HIỂN THỊ tồn kho từ PostgreSQL nhưng đặt hàng / hủy đơn vẫn trừ / trả kho ở MongoDB (`reserveStock` / `releaseStock` chưa được gọi ở đâu) → mua hàng xong số tồn hiển thị không giảm, 2 nơi lệch nhau; thứ tự size hiển thị bị sắp theo chữ cái (L, M, S, XL); sổ kho tính "tồn sau" từ giá trị đọc trước khi trừ (sai khi đặt cùng lúc) | ✅ | 2026-11-14 | Đặt hàng: kiểm tra + trừ kho NGUYÊN TỬ ở PostgreSQL (`reserveStock`, gộp cùng sản phẩm + size), cùng giao dịch với lượt mã giảm giá; không còn sửa tồn kho / đã bán trong MongoDB. Hủy đơn: hoàn kho PostgreSQL, sổ kho ghi lý do (khách hủy / admin hủy = ORDER_CANCELLED; hủy khi đang giao = DELIVERY_FAILED). Hiển thị giữ thứ tự size admin nhập (S, M, L, XL; size mới xếp theo thứ tự chuẩn). Sổ kho ghi "tồn sau" đọc lại từ CSDL ngay sau câu UPDATE. **Lỗi thứ 2 phát hiện nhờ test hồi quy:** các câu UPDATE kho xóa bộ nhớ đệm Hibernate mà không ghi trước (`clearAutomatically` không có `flushAutomatically`) → đặt hàng làm MẤT thay đổi khác cùng giao dịch (ví dụ lưu SĐT vào hồ sơ); đã sửa. Test: OrderCreateTest 6/6, InventoryServiceTest 6/6 (sửa test cũ đang khẳng định thứ tự sai M trước S) | | Phát hiện khi kiểm tra lại 4.1–4.3 (phiên trước) trước khi làm 4.4 |
| 4.4 | Outbox (B1) + đồng bộ bản sao MongoDB + job đối soát | ✅ | 2026-11-14 | **Outbox dùng chung** (`common/outbox`): ghi sự kiện BẮT BUỘC trong giao dịch (MANDATORY), gộp sự kiện trùng đang chờ, nhận theo lô bằng `UPDATE ... FOR UPDATE SKIP LOCKED RETURNING` (nhiều máy chủ không nhận trùng), lỗi → thử lại chờ tăng dần 2s…10 phút, tối đa 10 lần, sự kiện treo quá 5 phút được nhận lại, dọn sự kiện xong sau 7 ngày; tác vụ nền mỗi 2 giây (`SchedulingConfig` riêng, không phụ thuộc chatbot). **Đồng bộ bản sao:** `InventoryMirrorService` xử lý `StockChanged` → ghi đè tồn kho + đã bán trong MongoDB bằng số liệu PostgreSQL (chạy lại an toàn). **Đối soát:** mỗi giờ (phút 15, giờ VN) + API admin `GET/POST /api/admin/inventory/reconciliation` (GET chỉ kiểm, POST sửa bản sao): so bản sao với PostgreSQL, sản phẩm chưa có tồn kho, sổ kho (tổng biến động phải bằng tồn — lệch thì báo, không tự sửa). **Test:** OutboxServiceTest 6/6 (rollback thì mất sự kiện, gộp trùng, 2 luồng nhận 40 sự kiện không trùng, thử lại, dừng sau 10 lần, nhận lại khi treo), OutboxPublisherTest 1/1, **InventoryFlowRegressionTest 5/5 chạy cả ứng dụng** (admin tạo sản phẩm → tồn PostgreSQL + sổ kho + đúng thứ tự size; đặt hàng → trừ PostgreSQL, sổ kho đúng, trang hiện ngay số mới, bản sao đồng bộ, hết hàng thì biến khỏi lọc "còn hàng"; **6 khách tranh 2 món → đúng 2**, sổ kho ghi tồn sau 1 và 0; hủy → hoàn kho + sổ kho + bản sao; làm lệch bản sao → đối soát phát hiện, POST sửa được, sổ kho khớp, khách thường 403). Cập nhật 2 bộ hồi quy cũ tạo tồn kho PostgreSQL như admin. Toàn bộ 167 chạy: 164 đạt, 3 bỏ qua. Contract 23/23 (cập nhật có chủ đích 7 mốc sản phẩm: chỉ `sku` null → chuỗi, do SKU tự sinh ở 4.2; frontend không dùng sku). **Thật:** trước khi bật, so PostgreSQL ↔ MongoDB: 0 lệch, 0 đơn mới từ lúc chuyển kho → triển khai Docker; đối soát thật: 35 sản phẩm, lệch 0, sổ kho lệch 0, outbox không lỗi; Chrome: Shop, lọc còn hàng, chi tiết sản phẩm size S, M, L, không lỗi JS | | Lọc "còn hàng" / size / sắp xếp bán chạy đọc bản sao MongoDB → trễ tối đa ~2 giây sau khi kho đổi (thiết kế CQRS: trang chi tiết và đặt hàng luôn dùng PostgreSQL). Tạo sản phẩm vẫn ghi MongoDB rồi mới ghi tồn kho PostgreSQL (2 CSDL, không chung giao dịch): nếu bước sau lỗi, đối soát sẽ báo "chưa có tồn kho" |
| 4.5 | Hồi quy: shop (lọc size / còn hàng / bán chạy), chi tiết, chatbot tồn kho, Vector DB | ✅ | 2026-11-14 | **InventoryFlowRegressionTest 8/8** chạy cả ứng dụng (thêm 3 kịch bản 4.5): lọc "size + còn hàng" đúng sau khi bán (bán hết M còn S → không hiện khi lọc M, vẫn hiện khi lọc S / còn hàng); **sắp xếp bán chạy** đổi thứ hạng theo đơn thật sau khi bản sao đồng bộ; **chatbot** `getProductDetails` trả `stockBySize` theo PostgreSQL ngay cả khi bản sao MongoDB chưa đồng bộ, size đúng thứ tự. Vector DB: nội dung tri thức KHÔNG chứa tồn kho (không bị dữ liệu cũ); công cụ chatbot đọc tồn kho qua ProductService (PostgreSQL). Toàn bộ 170 chạy: 167 đạt, 3 bỏ qua; contract 23/23. **Thật:** đối soát 35 sản phẩm lệch 0, sổ kho lệch 0; lọc M + còn hàng: 10 sản phẩm, tất cả còn size M; hỏi chatbot thật "HÔTEL MAMA LONGSLEEVE - BABY còn size M không" → "còn size M, 10 chiếc" (khớp tồn kho thật); Chrome: Shop, lọc còn hàng, chi tiết size S, M, L, không lỗi JS | | Xong giai đoạn 4 |
| 4.5a (phát sinh) | **Lọc "size + còn hàng" sai (lỗi có từ trước):** 2 điều kiện kiểm tra tách rời ("có size M" và "có size nào đó còn hàng") → sản phẩm HẾT size M nhưng còn size S vẫn hiện khi khách lọc size M + còn hàng | ✅ | 2026-11-14 | `ProductRepositoryCustomImpl`: dùng `$elemMatch` (cùng 1 size phải còn hàng); chỉ lọc size hoặc chỉ lọc còn hàng giữ như cũ. Chạy test trên code cũ → lỗi đúng chỗ; code mới đạt | | Phát hiện khi làm 4.5 (cùng phạm vi lọc size / còn hàng) |

### Giai đoạn 5. Đơn hàng
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 5.1 | Entity + repository module `order`: orders (mã đơn đọc được `order_number` từ `order_number_seq`, ví dụ DH2611140001), order_items (snapshot tên / ảnh / danh mục / giá / size / sku / variant lúc mua), order_status_history (A3), payments (E4), idempotency_keys; tiền BigDecimal. Kiểm thử: Testcontainers (ràng buộc, mã đơn tăng dần, khóa lạc quan, quyền tài khoản app) | ✅ | 2026-11-14 | Module `order`: `OrderEntity` (tiền BigDecimal, địa chỉ giao dạng ảnh chụp, `@Version`), `OrderItemEntity` (ảnh chụp tên / ảnh / danh mục / giá / size / sku lúc mua, đánh số dòng), `OrderStatusHistoryEntity` (A3), `PaymentEntity` (E4), `IdempotencyKeyEntity` (A1); enum `OrderStatus` / `PaymentStatus` / `PaymentMethod` lưu chữ thường như dữ liệu cũ; `OrderNumberGenerator`: mã đơn `DH` + ngày giờ VN + số thứ tự từ sequence (vd DH2611140001). **Lỗi thiết kế phát hiện nhờ test:** khóa chống trùng có id tự gán → save() GHI ĐÈ khóa cũ thay vì báo trùng → sửa bằng `Persistable` (luôn INSERT, trùng thì CSDL chặn). **Test** OrderRepositoryTest 6/6 trên PostgreSQL thật (lưu đơn + món đúng thứ tự, tiền chính xác, trạng thái lưu chữ thường; mã đơn đúng dạng, tăng dần, trùng bị chặn; tiền âm / qty 0 / trạng thái lạ bị CHECK chặn; 2 admin cùng đổi → người sau bị từ chối; lịch sử / thanh toán / khóa chống trùng; xóa tài khoản → đơn còn, thành khách vãng lai; xóa đơn → xóa dây chuyền). Toàn bộ 176 chạy: 173 đạt, 3 bỏ qua; contract 23/23; Docker healthy | | Website chưa đổi (đơn vẫn ở MongoDB tới 5.3); bảng orders chưa có dữ liệu (chuyển ở 5.2) |
| 5.2 | Chuyển 89 đơn / 90 món từ MongoDB (khách vãng lai 20, 1 món trỏ sản phẩm đã xóa → giữ snapshot, 85 đơn thiếu email, 1 thiếu quận); lịch sử trạng thái ban đầu, bản ghi thanh toán; chạy lại an toàn, không ghi đè, đối chiếu từng đơn + tổng tiền 107.028.300đ; **V5: gắn lại khóa ngoại coupon_usages.order_id → orders**. Website vẫn đọc MongoDB ở task này | ✅ | 2026-11-14 | Bước `orders` trong công cụ chuyển dữ liệu + `OrderDocumentMapper` (user ObjectId / chuỗi, tiền Double / Integer → BigDecimal; dữ liệu sai → báo lỗi, không tự sửa tiền) + `OrderImportService` (mặc định không ghi đè; tạo: **mã đơn theo ngày đặt giờ VN, cấp theo thứ tự thời gian**, gắn biến thể / SKU, lịch sử trạng thái ban đầu, bản ghi thanh toán; tài khoản không còn → bỏ liên kết). **Lỗi phát hiện nhờ test:** ghi đè làm mất thời gian gốc (cờ giữ thời gian bật sau lần lưu đầu) → đã sửa. Test: mapper 3/3, import 3/3 trên PostgreSQL thật; toàn bộ 182 chạy: 179 đạt, 3 bỏ qua; contract 23/23. **Chạy thật lần 1:** 89 đơn / 90 món / 107.028.300đ / 20 khách vãng lai → tạo 89, **đối chiếu 89/89 khớp, tổng tiền khớp**, công thức tiền 0 đơn lệch, mã thoát 0. **Lần 2:** không đổi 89. PostgreSQL: mã đơn DH2606300001 … DH2611100089 (duy nhất), trạng thái pending 80 / cancelled 5 / completed 3 / confirmed 1 (khớp nguồn), 98 dòng lịch sử, 89 thanh toán (paid 1, cancelled 4, pending 84), 89/90 món có danh mục, 60/90 món gắn SKU (29 món: admin đã gỡ size đó khỏi sản phẩm; 1 món: sản phẩm đã xóa — vẫn giữ ảnh chụp), 0 lượt mã trỏ tới đơn chưa có | | Website vẫn đọc / ghi đơn ở MongoDB (chuyển ở 5.3). **Đổi kế hoạch có lý do:** gắn lại khóa ngoại coupon_usages.order_id ở **5.3** (không phải 5.2) — gắn bây giờ thì đơn mới có mã giảm giá trên website (vẫn ghi MongoDB) sẽ lỗi. Lưu ý 5.3: hủy đơn cũ có size đã bị gỡ → không hoàn kho được (ghi log rõ) |
| 5.3 | **Chuyển TOÀN BỘ API đơn hàng sang PostgreSQL trong 1 lần** (đặt hàng, đơn của tôi, chi tiết, tra đơn, hủy, admin danh sách / đổi trạng thái / sửa giao hàng, thống kê, tool chatbot), JSON giữ nguyên (contract 23/23); đặt hàng: lượt mã + trừ kho + lưu đơn **chung 1 giao dịch PostgreSQL** (hết bù trừ 2 CSDL). MongoDB orders thành bản sao lưu. Hành vi nghiệp vụ giữ như hiện tại (đổi hành vi ở các task sau) | ✅ | 2026-11-14 | `OrderStore` (module order): lưu / đọc đơn ở PostgreSQL, trả đúng model `Order` cũ → JSON không đổi; tạo đơn bắt buộc chạy TRONG giao dịch của người gọi (MANDATORY) → lượt mã + trừ kho + lưu đơn cùng commit / rollback; tạo đơn: cấp mã DH…, chụp danh mục / SKU / biến thể, ghi lịch sử "Đặt hàng" + 1 lần thanh toán chờ thu; đổi trạng thái → thêm lịch sử (ai đổi, từ → tới) + cập nhật thanh toán (đã thu / hủy theo đơn); trạng thái lạ → 400 (trước: ghi bừa vào MongoDB); admin: sắp xếp chỉ theo trường cho phép, tìm theo mã giảm giá có thoát ký tự `%`/`_`; thống kê bằng SQL (không tải hết đơn); danh sách đơn tải món theo lô (tránh N+1). `OrderService` / controller / tool chatbot chỉ đổi nơi lưu. Hoàn kho cho size đã bị gỡ → ghi log cảnh báo. **V5:** gắn lại khóa ngoại `coupon_usages.order_id → orders` loại **DEFERRABLE INITIALLY DEFERRED** (lượt mã ghi trước đơn trong cùng giao dịch → kiểm tra lúc commit), kèm chặn rõ ràng nếu còn lượt mã trỏ đơn chưa chuyển. **Lỗi phát hiện nhờ contract:** bước chuyển 5.2 đổi chuỗi rỗng `""` thành NULL (40 đơn ghi chú rỗng, 1 đơn phường rỗng) → JSON khác (`note` chuỗi → null) → sửa: chuyển dữ liệu **giữ nguyên như nguồn** (chỉ cắt khoảng trắng), chạy lại có ghi đè: cập nhật 40, không đổi 49, đối chiếu 89/89. **Test:** OrderStoreTest 5/5 (PostgreSQL thật: lưu / đọc lại, mã đơn, SKU, lịch sử, thanh toán, lọc / sắp xếp / thống kê, khóa ngoại kiểm lúc commit, không có giao dịch thì không cho lưu); hồi quy toàn ứng dụng OrderFlowRegressionTest 2/2 (vòng đời đơn qua API, MongoDB không nhận đơn mới; **lỗi ở bước lưu đơn → lượt mã + tồn kho tự hoàn**); sửa test mã giảm giá dùng đơn thật (do có khóa ngoại); toàn bộ **189 chạy: 186 đạt, 3 bỏ qua**; contract **23/23** (đơn mẫu nay lấy từ PostgreSQL; cập nhật mốc 3 endpoint đơn chỉ vì đổi đơn mẫu — đã chứng minh với ĐÚNG đơn mẫu cũ API từ PostgreSQL khớp 23/23). **Nâng cấp thật (có dừng backend):** dừng backend → chạy lại bước orders (0 đơn mới) → V5 áp vào CSDL thật (khóa ngoại hợp lệ) → bật backend mới (healthy). **Kiểm tra trực tiếp Docker 17/17:** đặt hàng (JSON 19 khóa, ghi chú rỗng giữ ""), tồn kho −1 → hủy → hoàn, đơn của tôi, chi tiết, tra đơn bằng +84, sai SĐT 404, admin xác nhận, trạng thái lạ 400, thống kê +1, báo cáo; CSDL: mã DH261114…, 3 dòng lịch sử đúng người đổi, thanh toán → cancelled; MongoDB vẫn 89 đơn; đối soát kho 0 lệch; đã xóa đơn + tài khoản thử. **Chrome:** Admin / Orders (danh sách + chi tiết), Dashboard (89 đơn, 80 chờ), Reports, trang chi tiết đơn — 0 lỗi JS | | MongoDB `orders` giờ là bản sao lưu (89 đơn, không nhận đơn mới) tới giai đoạn 8. Chưa đổi hành vi: giá vẫn lấy từ giỏ, freeship tính trước giảm giá (5.4); chưa chặn đi lùi trạng thái (5.5); thống kê vẫn tính như cũ (5.8) |
| 5.4 | **Giá & tiền (E1, C4, A9, E4, C3):** giá lấy từ DB, giá trong giỏ khác giá hiện tại → từ chối "Giá sản phẩm X đã thay đổi"; phí ship 1 quy tắc chung (500.000đ, tính SAU giảm giá — sửa lỗi #10 lệch frontend / backend); BigDecimal; ghi `payments`; COD completed → tự paid. Kiểm thử: unit + hồi quy giá đổi / freeship | ✅ | 2026-11-14 | `OrderPricing` (1 nơi duy nhất cho quy tắc tiền, BigDecimal): tiền hàng = giá **trong CSDL** × SL; ship miễn phí khi tiền hàng **sau giảm giá** ≥ 500.000đ (khớp giỏ hàng; trước đây backend tính trước giảm giá → khách thấy 30.000đ ship nhưng đơn lưu 0đ hoặc ngược lại); tổng không âm. **E1:** giá trong giỏ khác giá hiện tại (tăng hoặc giảm, kể cả sửa request thành 1đ) → 400 "Giá sản phẩm X đã thay đổi (giá hiện tại …). Vui lòng xóa sản phẩm khỏi giỏ và thêm lại", không trừ kho / không dùng lượt mã; sản phẩm ngừng bán → 400; tên / ảnh món lấy từ CSDL (không tin trình duyệt). **C3:** COD chuyển sang hoàn tất → tự "đã thu" (đơn + lần thanh toán có `paid_at`); chuyển khoản không tự đánh dấu; admin chỉ định trạng thái thanh toán thì theo admin. Chatbot / chính sách ghi rõ freeship tính sau khi trừ mã. **Test:** OrderCreateTest 13/13 (+7: giá đổi tăng / giảm / sửa giá, ngừng bán, tên ảnh từ CSDL, freeship sau giảm giá đúng ngưỡng, BigDecimal không sai số, C3 4 trường hợp); hồi quy toàn ứng dụng: admin đổi giá qua API → giỏ cũ 400 → giá mới + mã 70k: 560k − 70k = 490k → ship 30k, tổng 520k, payments 520k; COD hoàn tất → paid. Toàn bộ **199 chạy: 196 đạt, 3 bỏ qua**; contract **23/23**. **Docker:** giá lệch 400 (thông báo tiếng Việt), sửa giá 1đ 400, giá đúng đặt được, tên / ảnh từ CSDL, 390k + ship 30k = 420k; đối soát kho 0 lệch; đã xóa đơn + tài khoản thử. **Chrome:** Checkout với giỏ giá cũ → hiện thông báo "giá đã thay đổi", không tạo đơn (89 → 89), 0 lỗi JS | | Khách gặp "giá đã thay đổi" phải tự xóa rồi thêm lại sản phẩm; nếu muốn giỏ tự cập nhật giá mới (có báo cho khách) thì cần sửa giao diện giỏ hàng — chờ người dùng quyết |
| 5.4a (phát sinh) | **Sửa sản phẩm 1 phần làm mất size / tồn kho** (phát hiện khi viết test 5.4): API sửa sản phẩm coi trường KHÔNG gửi là gửi rỗng → nút **"Lưu vị trí" ở Admin / Products** (chỉ gửi `position`) làm: mọi size bị gỡ khỏi sản phẩm, **tồn kho PostgreSQL về 0** (ghi sổ kho), mất "nổi bật" | ✅ | 2026-11-14 | Controller đọc danh sách khóa JSON thực sự gửi lên; `ProductService.updateProduct` chỉ đổi các trường đó (form sửa đầy đủ vẫn gửi mọi trường → hành vi như cũ). Dữ liệu thật **chưa bị** kể từ khi tồn kho ở PostgreSQL (0 dòng sổ kho "xóa size"). **Test:** ProductUpdateRegressionTest 2/2 (lưu vị trí giữ 3 size / tồn kho / nổi bật; đổi giá, ẩn sản phẩm chỉ đổi đúng trường; form đầy đủ vẫn thay size) — **đã chứng minh 2 test thất bại trên code cũ**. Docker: "lưu vị trí" trên sản phẩm thật (gửi lại đúng vị trí hiện tại) giữ nguyên size, tồn kho, nổi bật | | Có thể đây là nguyên nhân 29 món đơn cũ trỏ tới size "đã bị admin gỡ" (ghi nhận ở 5.2) — xảy ra trước khi có sổ kho nên không kiểm chứng được |
| 5.5 | **Máy trạng thái (A4) + lịch sử (A3):** chỉ đi tiến pending → confirmed → shipping → completed, hủy trước khi hoàn tất, không quay ngược (400 kèm lý do); mỗi lần đổi ghi `order_status_history` (ai, lúc nào, từ → tới); hủy khi đang giao = giao thất bại (hoàn kho DELIVERY_FAILED, không hoàn lượt mã); admin chỉ sửa địa chỉ giao khi chưa giao | ✅ | 2026-11-14 | `OrderStateMachine` (1 nơi duy nhất): đơn đi tiến **từng bước** (không nhảy cóc chờ xác nhận → hoàn tất), hủy được ở chờ xác nhận / đã xác nhận / đang giao, hoàn tất và đã hủy là trạng thái cuối; thanh toán: chờ thu → đã thu / thất bại, thất bại → chờ thu / đã thu, đã thu → hoàn tiền (chưa thu thì không hoàn). Sai quy tắc → 400 tiếng Việt nêu lý do và bước tiếp theo (vd. *Không thể chuyển đơn từ "Chờ xác nhận" sang "Hoàn tất": phải chuyển lần lượt từng bước (tiếp theo: Đã xác nhận)*). Gửi lại đúng trạng thái hiện tại → không đổi, không ghi lịch sử, không gửi email lặp. Lịch sử ghi **id tài khoản admin thực hiện** (trước: chữ "admin") kèm ghi chú (giao thành công / đã thu COD / giao thất bại / admin hủy). Hủy khi đang giao → lý do "Giao hàng không thành công, hàng về kho", sổ kho DELIVERY_FAILED, không hoàn lượt mã. Khách tự hủy chỉ khi chưa giao (thông báo tiếng Việt). Admin sửa địa chỉ chỉ khi chưa giao, kiểm tra độ dài + không để trống tên / SĐT / địa chỉ. Trang Admin / Orders hiện đúng lý do từ server thay cho "Cập nhật thất bại" (chỉ đổi chữ thông báo, không đổi giao diện). **Lỗi phát hiện nhờ test:** thông báo bị lặp chữ "đơn đã đã hủy" → sửa. **Test:** OrderStateMachineTest 18/18 (6 bước hợp lệ, 8 trường hợp bị chặn kèm lý do, cùng trạng thái, thanh toán, quyền sửa / hủy); hồi quy qua API: nhảy cóc 400, gửi lại không ghi lịch sử, quay lại 400, đang giao: khách không hủy / admin không sửa địa chỉ, hoàn tiền khi chưa thu 400, giao thất bại → hàng về kho, sau hủy không đổi được; lịch sử đúng 4 dòng, người đổi là id admin, sổ kho DELIVERY_FAILED. Toàn bộ **217 chạy: 214 đạt, 3 bỏ qua**; contract **23/23**. **Docker + Chrome 12/12:** trên Admin / Orders chọn Pending → Completed: toast nêu lý do, dropdown vẫn hiện Pending, 0 lỗi JS; API đi đúng quy trình, quay lại / sửa địa chỉ / khách hủy khi đang giao đều 400, giao thất bại → kho hoàn đúng; CSDL: 4 dòng lịch sử đúng người + ghi chú; đã xóa đơn + tài khoản thử | | Dropdown trạng thái trên Admin / Orders vẫn liệt kê mọi trạng thái (chọn sai thì server chặn + báo lý do); nếu muốn chỉ hiện các bước hợp lệ thì cần sửa giao diện — chờ người dùng quyết |
| 5.6 | **Chống tạo đơn trùng (A1):** frontend gửi `Idempotency-Key` (không đổi giao diện), bấm Đặt hàng 2 lần / mạng chập chờn gửi lại → trả đúng đơn đã tạo, không tạo đơn thứ 2; khóa hết hạn 24 giờ. Kèm **admin tìm đơn** theo mã đơn / SĐT / tên / mã giảm giá (lỗi #8: hiện chỉ tìm theo mã giảm giá) | ✅ | 2026-11-14 | `OrderPlacementService`: khóa được **giữ ngay đầu giao dịch** (trước khi giành mã / trừ kho) và gắn đơn khi lưu xong — request song song cùng khóa bị CSDL giữ lại rồi hoàn toàn bộ, nhận lại đơn của request trước; khóa chỉ bị "tiêu" khi đặt THÀNH CÔNG (lần bị từ chối vì hết hàng / giá đổi thì sửa giỏ rồi gửi lại cùng khóa vẫn được); khóa gắn **người đặt** (tài khoản hoặc SĐT khách vãng lai) + **dấu vân tay nội dung** (SHA-256 món / size / SL / giá / mã / thanh toán / người nhận) → người khác dùng lại khóa hoặc cùng khóa khác nội dung = 422, không lộ đơn; gửi lại trả 201 + đúng đơn cũ + header `Idempotent-Replayed: true`, không trừ kho / dùng mã / gửi email lần 2; khóa sai định dạng 400; không gửi khóa → như cũ. **V6:** thêm cột `owner`, `request_hash`. Dọn khóa hết hạn 03:30 hằng ngày (giờ VN). Frontend: Checkout tạo 1 khóa cho mỗi lần đặt (getRandomValues — chạy cả trên HTTP), giữ khi gửi lại, đổi sau khi đặt xong (không đổi giao diện). **Admin tìm đơn (#8):** theo mã 8 ký tự ("#ABCD1234"), mã DH…, SĐT (09… / +84… / vài số cuối, bỏ qua dấu cách), tên, email, mã giảm giá; kết hợp được với lọc trạng thái; thoát ký tự `%` `_`. **Test:** hồi quy toàn ứng dụng 6/6 (bấm 2 lần → 1 đơn, kho trừ 1, mã 1 lượt; khác nội dung / người khác / khách vãng lai dùng khóa → 422 không tạo đơn; lần đầu hết hàng → khóa chưa tiêu; **6 request cùng khóa gửi đồng thời → đúng 1 đơn, kho −1**; dọn khóa hết hạn; tìm theo 6 cách + kết hợp trạng thái + ký tự đặc biệt). Toàn bộ **223 chạy: 220 đạt, 3 bỏ qua**; contract **23/23**; V6 áp vào CSDL thật. **Chrome:** Checkout bấm "Đặt hàng ngay" 2 lần liên tiếp → trình duyệt gửi **2 request** cùng 1 khóa (trước 5.6 sẽ thành 2 đơn, trừ kho 2 lần) → chỉ 1 đơn, kho −1; gửi lại đúng request đó → trả đơn cũ (replayed); đổi nội dung → 422; admin tìm theo "#mã", "+84…", tên → thấy đơn; 0 lỗi JS; đối soát kho 0 lệch; đã xóa đơn + tài khoản thử | | Trang Admin / Orders **chưa có ô tìm kiếm** (API đã sẵn, tham số `search`) — thêm ô tìm kiếm là đổi giao diện, chờ người dùng quyết |
| 5.7 | Email xác nhận / đổi trạng thái gửi qua **outbox** (OrderPlaced, OrderStatusChanged) SAU khi đơn đã lưu chắc chắn, lỗi SMTP thì tự thử lại; không bao giờ gửi email cho đơn bị rollback | ✅ | 2026-11-14 | `OrderNotifier`: đặt hàng / đổi trạng thái chỉ **ghi sự kiện outbox cùng giao dịch** (`OrderConfirmationEmail`, `OrderStatusEmail`); 2 bộ xử lý outbox gửi email **sau khi commit**, dựng nội dung từ dữ liệu MỚI NHẤT; lỗi máy chủ mail → ném lỗi để outbox **thử lại** (chờ tăng dần, tối đa 10 lần) thay vì chỉ ghi log rồi mất email. Đơn bị hoàn lại (lỗi bước cuối, trùng khóa 5.6) → không có email "ma". Đổi trạng thái liên tiếp khi email trước chưa gửi → gộp 1 email theo trạng thái hiện tại; đơn đã sang trạng thái khác (hủy / hoàn tất) → không gửi email cũ. `EmailService.send` (đồng bộ, báo lỗi) cho outbox; `sendEmail` bất đồng bộ giữ cho chỗ khác. Đặt hàng không chờ gửi mail. **Test:** OrderEmailTest 8/8 (chỉ ghi sự kiện, người nhận, nội dung, theo trạng thái hiện tại, không gửi email cũ / khách không email, lỗi mail ném ra để thử lại, hoàn tất không gửi); hồi quy toàn ứng dụng 3/3 (đặt hàng → sự kiện → job nền gửi đúng người / tiêu đề / nội dung, xác nhận đơn → email cập nhật; **đơn bị hoàn → 0 sự kiện, 0 email**; **mail lỗi → FAILED lần 1 kèm lỗi → tới hạn thử lại → gửi được, DONE**). Toàn bộ **230 chạy: 227 đạt, 3 bỏ qua**; contract **23/23**. **Docker** (đơn thử không có email → không gửi thư thật nào): đặt hàng phản hồi 0,16s; 2 sự kiện DONE lần 1; log: "không có email người nhận, bỏ qua"; xác nhận rồi hủy ngay → email "Đã xác nhận" **tự bỏ qua** vì đơn đã hủy; 0 sự kiện email lỗi / chờ; đối soát kho 0 lệch; đã xóa đơn thử | | Gửi email là "ít nhất 1 lần": hiếm khi trùng 1 email (gửi xong nhưng máy chủ tắt trước khi kịp đánh dấu) — chấp nhận thay vì có thể mất email. Chưa gửi email khi đơn bị hủy / giao thành công (giữ như cũ) — thêm khi người dùng muốn |
| 5.8 | Thống kê / báo cáo bằng SQL trên PostgreSQL, **múi giờ Việt Nam** (lỗi #7: đang dùng giờ máy chủ), **E5: tách doanh thu dự kiến / thực nhận** (thêm trường, giữ trường cũ để dashboard không vỡ); đối chiếu số liệu với cách tính cũ | ✅ | 2026-11-14 | `OrderStatsService` (SQL ở PostgreSQL, không tải hết đơn) + `OrderReportService`. **Lỗi #7:** ngày / tháng tính theo **giờ Việt Nam** (trước theo múi giờ máy chủ — Docker UTC): trên dữ liệu thật **51/89 đơn (57%) từng bị xếp sai ngày**. **E5:** `totalRevenue` = **thực thu** (lần thanh toán đã thu của đơn không hủy); thêm `expectedRevenue` = **dự kiến** (đơn chưa hủy, chưa thu); `monthRevenue` = thực thu tháng này (giờ VN); `revenueGrowth` = so **cùng kỳ** tháng trước (1 → hôm nay, không so tháng dở với tháng đủ; trước luôn = 0); thêm `refundPendingOrders` = đơn đã hủy nhưng đã thu (cần hoàn tiền). Doanh số theo ngày: đủ mọi ngày trong khoảng (ngày không có đơn = 0; trước chỉ có ngày có đơn → biểu đồ 1 điểm), không tính đơn hủy. Bán chạy: từ ảnh chụp món trong đơn chưa hủy, tiền theo **giá lúc bán** (trước: số "đã bán" × giá HIỆN TẠI). `days` ngoài 1..365 được đưa về khoảng hợp lệ. **V7:** áp C3 cho dữ liệu cũ — 3 đơn COD đã giao nhưng ghi "chưa thu" → đã thu (kèm lịch sử "system" ghi rõ lý do, `paid_at` = lúc giao, tăng version); chuyển khoản / đang xử lý không bị đụng. Bỏ các hàm thống kê cũ trong OrderStore. **Test:** OrderStatsServiceTest 5/5 trên PostgreSQL thật với đồng hồ cố định (thực thu / dự kiến / cần hoàn / tăng trưởng cùng kỳ 25%; đơn 00:30 và 23:59 giờ VN vào đúng ngày, đủ ngày, bỏ đơn hủy; bán chạy theo giá lúc bán; kỳ trước = 0; V7 chạy 2 lần an toàn, chỉ sửa đúng đơn). Toàn bộ **235 chạy: 232 đạt, 3 bỏ qua**; contract **23/23** (cập nhật mốc `admin-stats` CHỈ vì thêm 2 trường mới `expectedRevenue`, `refundPendingOrders` — trường cũ giữ nguyên tên / kiểu). **Docker** (đối chiếu SQL tính tay): thực thu 2.494.000đ + dự kiến 97.933.300đ = 100.427.300đ (đúng bằng số cũ — chỉ tách ra); 1 đơn cần hoàn tiền; sau V7 còn 0 đơn COD hoàn tất chưa thu, 3 dòng lịch sử C3. **Chrome:** Dashboard TOTAL REVENUE 2.494.000đ, tăng trưởng hiển thị đúng, biểu đồ đủ 30 ngày (29 nhãn ngày), Reports bán chạy theo giá lúc bán; 0 lỗi JS | | **Thay đổi số hiển thị:** "TOTAL REVENUE" trên Dashboard giờ là tiền ĐÃ THU (2,49 triệu) thay vì tổng giá trị đơn chưa hủy (100,4 triệu) — đúng nghiệp vụ E5. Số "dự kiến" và "cần hoàn tiền" API đã trả nhưng giao diện chưa hiển thị (cần sửa giao diện — chờ người dùng quyết). **1 đơn đã hủy nhưng đã thu tiền** chưa hoàn — cần admin xử lý (không tự sửa vì liên quan tiền thật) |
| 5.9 | Test đồng thời trên cả ứng dụng: nhiều khách mua món cuối + mã còn 1 lượt + bấm đặt hàng 2 lần cùng lúc → không bán vượt, không dùng mã quá lượt, không tạo đơn trùng, số liệu kho / mã / đơn khớp nhau | ✅ | 2026-11-14 | `ConcurrencyRegressionTest` (mọi request chờ ở 1 chốt rồi gửi CÙNG LÚC, sau mỗi kịch bản kiểm bất biến: tồn = ban đầu − SL đơn chưa hủy, không âm, sổ kho khớp (công cụ đối soát), không lượt mã / khóa chống trùng / email mồ côi): 8 khách tranh 2 cái cuối, nửa dùng mã chỉ còn 1 lượt → đúng 2 đơn, mã ≤ 1 lượt, số đơn được giảm = số lượt; 2 admin cùng xác nhận / hủy 1 đơn (5 vòng) → không có 2 lần chuyển từ cùng 1 trạng thái, hoàn kho 0 hoặc 1 lần; khách bấm hủy 3 lần + admin chuyển đang giao cùng lúc (5 vòng); tải hỗn hợp 17 request (đặt mới, hủy, xác nhận, 3 lần gửi cùng khóa). **LỖI THẬT phát hiện nhờ test:** khách bấm hủy 3 lần cùng lúc → **kho được hoàn 3 lần** (cộng dư hàng). Nguyên nhân: kiểm tra trạng thái trên dữ liệu đọc trước, lệnh cộng kho xóa bộ nhớ đệm Hibernate → đơn được đọc lại bản mới nên khóa lạc quan `@Version` không phát hiện xung đột. **Sửa:** khóa dòng đơn `SELECT … FOR UPDATE` ngay đầu mọi thao tác đổi trạng thái / hủy / sửa địa chỉ → các thao tác trên 1 đơn chạy lần lượt, thao tác sau thấy trạng thái mới và bị máy trạng thái từ chối (thứ tự khóa luôn đơn → kho, không tạo vòng chờ). Test đã thất bại trên code cũ, đạt trên code mới, **chạy lặp 3 lần đều ổn định**. Toàn bộ **239 chạy: 236 đạt, 3 bỏ qua**; contract **23/23**. **Docker (HTTP thật, sản phẩm thử riêng):** 6 khách tranh 2 cái cuối → [201, 201, 400×4]; 3 lệnh hủy + 1 lệnh giao cùng lúc → đúng 1 thao tác thắng, tồn kho đúng, không hoàn dư; hủy hết → tồn về 2; đã xóa sản phẩm / đơn / 6 tài khoản thử; đối soát 35 sp 0 lệch | | Phát hiện khi dọn dữ liệu: xóa sản phẩm (MongoDB) **không** dọn biến thể tồn kho ở PostgreSQL → xử lý ở **7.2 (xóa mềm)**. Ghi nhận: lúc 23:01 ngày 14/11 có **1 đơn thật** từ tài khoản thật (đơn thật đầu tiên trên PostgreSQL) — không đụng tới; tổng hiện 90 đơn |
| 5.10 | Hồi quy toàn bộ: đặt hàng (đăng nhập / vãng lai, có / không mã), hủy, admin, email, tra đơn, chatbot tra đơn; trình duyệt (Thanh toán, Đơn của tôi, Chi tiết đơn, Admin Đơn hàng, Báo cáo); contract | ⬜ | | | | |

### Giai đoạn 6. Redis
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 6.1 | Cache sản phẩm / bộ sưu tập + xóa cache theo sự kiện | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |
| 6.2 | Rate limit chatbot, tracking, đăng nhập bằng Redis (lỗi #9) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13). Riêng chống dò mật khẩu đăng nhập bằng Redis ĐÃ LÀM ở 2.4 (A6); còn chatbot, tracking |
| 6.3 | Fail-open: tắt Redis, website vẫn chạy | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13). Đã kiểm chứng cho đăng nhập ở 2.4 (tắt Redis → vẫn đăng nhập được); còn cache khi làm 6.1 |

### Giai đoạn 7. Vận hành
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 7.1 | Script sao lưu / khôi phục PostgreSQL (A8) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |
| 7.2 | Xóa mềm (B5), lưu thời gian UTC (B6) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |

### Giai đoạn 8. Kiểm thử tổng thể và tài liệu
| Mã | Việc | Trạng thái | Ngày | Kiểm thử / kết quả | Commit | Ghi chú |
|---|---|---|---|---|---|---|
| 8.1 | Chạy toàn bộ checklist kiểm thử (tự động + trình duyệt) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |
| 8.2 | So sánh JSON API trước / sau với mốc ở 0.3 | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |
| 8.3 | README, `docs/database.md` (ERD), `docs/architecture.md` (B7, D12) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |
| 8.4 | Trình bày các mục chờ quyết định (C1–C5) | ⏸ để sau | | | | Tạm dừng theo yêu cầu người dùng (2026-11-13) |

### Các mục cần người dùng quyết định
| Mã | Nội dung | Trạng thái | Quyết định của người dùng |
|---|---|---|---|
| P1 | Trang Yêu thích (wishlist) | ✅ | **Không làm** (2026-11-13). Không sửa / mở rộng trang Yêu thích; phát sinh 2.5c đóng lại. Dữ liệu wishlist đang có vẫn giữ nguyên trong PostgreSQL, API `/api/auth/wishlist` giữ nguyên (không đổi giao diện) |
| P2 | Bình luận / đánh giá sản phẩm | ✅ | **Không làm** (2026-11-13). Không xây giao diện, không chuyển dữ liệu đánh giá; API `POST /api/products/{id}/reviews` cũ giữ nguyên (đã có giới hạn đầu vào ở task 2.4) |
| P3 | Màu sắc sản phẩm | ✅ | **Không làm** (2026-11-13). Màu đã nằm trong **tên sản phẩm** (mỗi màu là 1 sản phẩm riêng). Tồn kho chỉ theo **size**: cột `color` trong `product_variants` / `order_items` để trống (NULL), không xây chức năng chọn màu |
| C1 | Giới hạn mỗi khách dùng mã 1 lần | ✅ | **Có** (2026-11-13): giới hạn lượt dùng / khách, mặc định 1, chỉnh được theo từng mã (`per_user_limit`); khách vãng lai tính theo số điện thoại (chuẩn hóa 0xxxxxxxxx) |
| C2 | Giữ hàng tạm khi thanh toán online | ✅ | **Chưa làm** (2026-11-14): shop chưa có cổng thanh toán online; chuyển khoản giữ hành vi hiện tại |
| C3 | Tự động `paid` khi đơn COD `completed` | ✅ | **Có** (2026-11-14): đơn COD chuyển sang completed → tự đánh dấu paid (shipper đã thu tiền) |
| C4 | Thống nhất quy tắc freeship frontend / backend | ✅ | **Có** (2026-11-14): 1 quy tắc chung frontend / backend, mức hiện tại 500.000đ, tính trên tiền hàng SAU giảm giá |
| A4 | Máy trạng thái đơn hàng | ✅ | **Có** (2026-11-14): chỉ cho đi tiến pending → confirmed → shipping → completed; hủy được khi chưa hoàn tất (khách: pending / confirmed; admin: tới shipping = giao thất bại); không quay ngược, completed / cancelled là trạng thái cuối |
| E1 | Từ chối đặt hàng khi giá đã thay đổi | ✅ | **Có** (2026-11-14): server lấy giá hiện tại trong DB; giá trong giỏ khác giá hiện tại → từ chối và báo rõ "Giá sản phẩm X đã thay đổi" |
| E3 | Hoàn lượt mã giảm giá khi hủy đơn | ✅ | **Có** (2026-11-13): đơn bị hủy trước khi giao (pending / confirmed) → hoàn lượt dùng mã (ghi `released_at` trong `coupon_usages`, giảm `used_count`) |
| E5 | Tách doanh thu dự kiến / thực nhận | ✅ | **Có** (2026-11-14): báo cáo tách doanh thu dự kiến (đơn chưa hủy) và doanh thu thực nhận (đơn completed / paid) |

> **Phạm vi đã chốt (P1–P3):** KHÔNG làm trang Yêu thích, bình luận / đánh giá, màu sắc sản phẩm. Các giai đoạn sau (catalog, tồn kho, đơn hàng) bỏ qua những phần này: tồn kho theo size, cột `color` để NULL, không chuyển đánh giá.

**Tổng quan:** **32 / 42 việc chính hoàn thành** (Giai đoạn 0–4 xong, 5.1–5.9 xong) · việc phát sinh: 17 xong, 1 không làm (2.5c theo P1) · 11 / 11 quyết định đã chốt · Cập nhật lần cuối: 2026-11-14 — task 5.9

---

## QUY TRÌNH LÀM VIỆC BẮT BUỘC (áp dụng cho MỌI task)

**Task** là một đơn vị công việc nhỏ, kiểm thử được độc lập, ví dụ: "thêm PostgreSQL và Redis vào docker-compose",
"tạo entity + repository JPA cho users", "chuyển đăng nhập sang PostgreSQL", "chống tạo đơn trùng".
Mỗi giai đoạn trong "KẾ HOẠCH THEO GIAI ĐOẠN" gồm nhiều task.

1. **Trước khi bắt đầu giai đoạn:** liệt kê danh sách task của giai đoạn đó (tên task, file dự kiến sửa, cách kiểm thử)
   và **chờ người dùng đồng ý** danh sách.
2. **Mỗi lần chỉ làm 1 task.** Không làm trước task sau, không gộp nhiều task vào một lần.
3. **Làm xong task phải kiểm thử ngay:** biên dịch, chạy unit / integration test liên quan, chạy lại các test cũ để chắc không hỏng
   chức năng khác; với task chạm vào luồng người dùng thì kiểm tra trên ứng dụng đang chạy (API hoặc trình duyệt).
4. **Báo cáo theo mẫu:**
   ```
   ✅ / ⚠️ / ❌  Task <số>: <tên task>
   - Đã làm: <tóm tắt, các file đã sửa>
   - Kiểm thử: <lệnh / kịch bản đã chạy> → <kết quả, số test đạt / không đạt>
   - Chức năng cũ: <đã kiểm tra lại những gì, còn chạy đúng không>
   - Chưa kiểm tra được: <nếu có, và lý do>
   - Rủi ro / việc người dùng cần làm: <nếu có>
   - Task tiếp theo dự kiến: <tên task>
   → Bạn xác nhận để mình (1) commit task này và/hoặc (2) làm task tiếp theo?
   ```
5. **Cập nhật "BẢNG TIẾN ĐỘ"** ngay trong file này (`docs/prompt-nang-cap-database.md`) trước khi gửi báo cáo:
   trạng thái, ngày, kết quả kiểm thử, ghi chú, dòng "Tổng quan". Bản cập nhật bảng tiến độ được commit cùng task.
6. **DỪNG LẠI và chờ người dùng trả lời.** Tuyệt đối không tự làm task tiếp theo khi chưa có xác nhận.
   Chỉ commit khi người dùng đồng ý (commit message mô tả đúng task). Sau khi người dùng xác nhận: đổi trạng thái sang ✅,
   điền mã commit. Khi người dùng chốt một mục cần quyết định: ghi quyết định vào bảng "Các mục cần người dùng quyết định".
7. **Nếu kiểm thử thất bại:** không chuyển sang task khác; báo rõ lỗi, nguyên nhân, cách định sửa, rồi sửa trong phạm vi task đó.
   Nếu không sửa được, đề xuất quay lại trạng thái trước task (git) và chờ người dùng quyết định.
8. **Nếu phát hiện việc ngoài kế hoạch** (lỗi có sẵn mới, cần đổi thiết kế, cần đổi hành vi người dùng thấy, cần sửa frontend):
   dừng lại, mô tả và hỏi trước khi làm.
9. **Cuối mỗi giai đoạn:** báo cáo tổng kết giai đoạn (các task đã xong, số liệu migration nếu có, checklist hồi quy đã chạy)
   và chờ xác nhận trước khi sang giai đoạn tiếp theo.

---

## HIỆN TRẠNG HỆ THỐNG (đã khảo sát)

### Công nghệ
- Backend: Spring Boot **3.5.15**, Java 21, Spring Security + JWT (jjwt 0.12.6), Spring Data MongoDB,
  Spring AI **1.1.8** (Gemini chat + embedding, MongoDB Atlas Vector Store), Lombok, Cloudinary, Spring Mail.
- Frontend: Next.js 16.2.10, React 19.2.4, Zustand, Axios (`frontend/src/api/*.js`).
- Chạy bằng Docker: `docker-compose.yml` ở thư mục gốc (hiện chỉ có service `backend`, đọc `backend/.env`).
- Cấu hình: `backend/src/main/resources/application.yml` (đọc `.env` qua `spring.config.import`).

### Collection MongoDB hiện có
`users`, `products`, `orders`, `coupons`, `collections`, `chatbot_knowledge` (Vector DB), `tracking_events`.

### Model hiện tại (`backend/src/main/java/com/mamais01/backend/model/`)
| Model | Trường chính |
|---|---|
| `User` | `_id`, name, email (unique), password (BCrypt, `@JsonIgnore`), role (`user`/`admin`), avatar, phone, `addresses[]` (Address), `wishlist[]` (productId), `isActive`, resetPasswordToken/Expire (`@JsonIgnore`), googleId, authProvider (`local`/`google`), createdAt, updatedAt |
| `Address` (nhúng) | fullName, phone, street, ward, district, province, isDefault |
| `Coupon` | `_id`, code (unique), description, discountType (`percent`/`fixed`), discountValue, minOrderValue, maxDiscount, maxUses (null = không giới hạn), usedCount, `usedBy[]` (userId), expiresAt, `isActive`, createdAt, updatedAt |
| `Order` | `_id`, user (userId, null nếu khách vãng lai), `isGuest`, `items[]`, shippingInfo, paymentMethod (`cod`/`bank_transfer`/`momo`), paymentStatus (`pending`/`paid`/`failed`/`refunded`), orderStatus (`pending`/`confirmed`/`shipping`/`completed`/`cancelled`), couponCode, discountAmount, itemsPrice, shippingPrice, totalPrice, cancelledAt, cancelledReason, deliveredAt, createdAt, updatedAt, `userObj` (chỉ để trả về: `_id`, name, email) |
| `OrderItem` (nhúng) | product (productId), name, image, price, size, color, colorName, qty |
| `ShippingInfo` (nhúng) | fullName, email, phone, street, ward, district, province, note |
| `Product` | `_id`, name, slug (unique), description, price, originalPrice, images[], category, gender, condition, position, **`variants[]` { size, stock, sku }**, tags[], `isFeatured`, `isActive`, sizeGuide[], reviews[], rating, numReviews, **sold**, createdAt, updatedAt |
| `Review` (nhúng trong Product) | user (userId), name, rating, comment, createdAt, updatedAt |
| `Collection` | `_id`, title, imageUrl, link, position, isActive, createdAt, updatedAt |

### Toàn bộ API (phải giữ nguyên hành vi và JSON)
| Nhóm | Endpoint |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/google`, `GET/PUT /api/auth/me`, `PUT /api/auth/change-password`, `POST /api/auth/wishlist/{productId}` |
| Admin users | `GET /api/auth/users` (page, limit, search theo tên/email), `PUT /api/auth/users/{id}/toggle-active`, `PUT /api/auth/users/{id}/role`, `PUT /api/auth/users/{id}` |
| Products | `GET /api/products` (search, category, gender, condition, availability, minPrice, maxPrice, sizes, sort, order, page, limit, featured, admin), `GET /featured`, `GET /slug/{slug}`, `GET /{id}`, `GET /{id}/related`, `POST/PUT/DELETE` (admin), `POST /{id}/reviews` |
| Orders | `POST /api/orders` (khách vãng lai hoặc đã đăng nhập), `GET /api/orders/my`, `POST /api/orders/track`, `GET /api/orders/{id}`, `PUT /api/orders/{id}/cancel` |
| Admin orders | `GET /api/admin/orders` (status, paymentStatus, search, sort, order, page, limit), `PUT /{id}/status`, `PUT /{id}/shipping`, `GET /stats`, `GET /reports?days=` |
| Coupons | `POST /api/coupons/validate`, `GET/POST /api/admin/coupons`, `PUT/DELETE /api/admin/coupons/{id}`, `PUT /api/admin/coupons/{id}/toggle` |
| Collections | `GET /api/collections`, `POST/PUT/DELETE` (admin) |
| Khác | `POST /api/admin/upload` (Cloudinary), `POST /api/chat` (chatbot), `GET /api/admin/chatbot/knowledge`, `POST /api/admin/chatbot/knowledge/sync`, `POST /api/events` (tracking), `GET /api/admin/analytics` |

Quyền truy cập: xem `config/SecurityConfig.java` (public: login/register/google, GET products/collections,
POST orders, POST orders/track, POST coupons/validate, POST chat, POST events; `/api/admin/**` cần ADMIN).

### Quy tắc nghiệp vụ hiện tại (phải giữ, trừ khi mục "Lỗi có sẵn" yêu cầu sửa)
- **Đặt hàng** (`OrderService.createOrder`): kiểm tra có sản phẩm và thông tin giao hàng; nếu đã đăng nhập thì gắn user,
  và nếu user chưa có số điện thoại thì lưu số điện thoại từ đơn; với mỗi món: tìm sản phẩm, tìm variant theo size,
  báo lỗi nếu không đủ hàng (giữ nguyên câu thông báo "Sản phẩm X (Size Y) không đủ hàng trong kho (Còn: N)");
  **trừ tồn kho, tăng `sold`**; phí ship **0đ nếu tiền hàng ≥ 500.000đ, ngược lại 30.000đ**; áp mã giảm giá nếu hợp lệ
  (còn hoạt động, chưa hết hạn, chưa hết lượt, đạt giá trị tối thiểu; percent có trần maxDiscount; tăng usedCount,
  thêm user vào usedBy); total = itemsPrice + shippingPrice − discountAmount; gửi email xác nhận.
- **Hủy đơn** (khách): chỉ chủ đơn, chỉ khi `pending` hoặc `confirmed`; hoàn tồn kho và giảm `sold`.
- **Admin cập nhật trạng thái**: `completed` thì ghi deliveredAt; chuyển sang `cancelled` thì hoàn kho;
  chuyển sang `confirmed`/`shipping` thì gửi email thông báo.
- **Tra đơn công khai** (`trackOrder`): mã 8 ký tự cuối của id + số điện thoại (chuẩn hóa 0xxx/84xxx/+84xxx); trả thông tin tối thiểu.
- **Mã giảm giá**: code lưu chữ hoa; tìm không phân biệt hoa thường; `CouponService.calculateDiscount` dùng chung cho API và chatbot.
- **Bộ lọc sản phẩm** (`ProductRepositoryCustomImpl`): khách chỉ thấy `isActive=true`; `availability=in-stock` ⇔ có variant `stock > 0`;
  `out-of-stock` ⇔ không variant nào `stock > 0`; `sizes` lọc theo `variants.size`; sort theo `position` (mặc định), `createdAt`, `price`, `sold`, `rating`.
- **Wishlist**: bật/tắt productId trong user. **Đánh giá**: mỗi user 1 đánh giá / sản phẩm.
- **Bộ lọc JWT** (`security/JwtAuthFilter`): đọc userId từ token → tải user → nếu `isActive` thì gắn quyền `ROLE_USER`/`ROLE_ADMIN`.
- **Chatbot** (`chatbot/tools/ShopTools.java`) gọi `ProductService`, `CouponService`, `OrderService` (getMyOrders, trackOrder),
  đọc `product.getVariants()` để hiển thị tồn kho. **Vector DB** (`chatbot/knowledge/KnowledgeBaseService`) đọc `productRepository.findAll()`
  từ MongoDB và lắng nghe `ProductChangedEvent` (phát ra khi admin thêm / sửa / xóa sản phẩm).
- **Admin Analytics / tracking** dùng MongoDB `tracking_events`: giữ nguyên.

### Các nơi đang dùng repository (sẽ bị ảnh hưởng)
- `UserRepository`: `security/JwtAuthFilter`, `controller/AuthController`, `service/AuthService`, `service/OrderService`.
- `CouponRepository`: `service/CouponService`, `service/OrderService`.
- `OrderRepository`: `service/OrderService` (gồm `findByShippingInfoPhoneIn` cho tra đơn).
- `ProductRepository`: `service/ProductService`, `service/OrderService`, `repository/ProductRepositoryCustomImpl`, `chatbot/knowledge/KnowledgeBaseService`.

---

## LỖI CÓ SẴN ĐÃ PHÁT HIỆN (xử lý trong quá trình nâng cấp)

| # | Lỗi | Yêu cầu |
|---|---|---|
| 1 | `createOrder` tính tiền theo **giá do trình duyệt gửi lên** (`item.getPrice()`) → có thể bị sửa giá | Tính theo giá sản phẩm trong database; ghi giá đó vào order_item. Không đổi JSON. Cách xử lý khi giá trong giỏ khác giá hiện tại: xem E1 |
| 2 | `@Transactional` hiện **không có tác dụng** với MongoDB (không có transaction manager) → trừ kho và tạo đơn có thể lệch nhau | Đưa tồn kho + đơn + lượt dùng mã vào cùng 1 giao dịch PostgreSQL |
| 3 | Kiểm tra tồn kho kiểu "đọc rồi ghi" → 2 người mua món cuối cùng lúc có thể cùng thành công | Trừ kho bằng câu lệnh có điều kiện hoặc khóa (xem phần thiết kế) |
| 4 | `getOrderById` gọi `order.getUser().equals(...)` → **NullPointerException với đơn khách vãng lai** (user = null), kể cả admin xem | Xử lý null: admin xem được mọi đơn; khách chỉ xem đơn của mình |
| 5 | Email xác nhận: `userObj` chưa được nạp trước khi gửi nên **luôn gửi về địa chỉ cố định** `minhkhoatrannam@gmail.com`; khách vãng lai cũng vậy | Gửi tới email của user; khách vãng lai gửi tới `shippingInfo.email`; chỉ dùng địa chỉ dự phòng cấu hình được (biến môi trường) khi không có email. Gửi **sau khi giao dịch commit** và lỗi gửi mail không làm hỏng đơn |
| 6 | Email dùng mã đơn **6 ký tự**, giao diện và tra đơn dùng **8 ký tự** | Thống nhất 8 ký tự |
| 7 | `getAdminStats` / `getAdminReports` **tải toàn bộ đơn vào bộ nhớ**; ngày tính theo `ZoneId.systemDefault()` (trong Docker là UTC) | Viết lại bằng SQL aggregate; nhóm theo ngày múi giờ `Asia/Ho_Chi_Minh`; giữ nguyên cấu trúc JSON trả về |
| 8 | Admin tìm đơn (`search`) **chỉ tìm theo mã giảm giá** | Mở rộng tìm theo mã đơn, tên / email / số điện thoại người nhận (không đổi tham số API) |
| 9 | Bộ chống spam (`ChatRateLimiter`, `TrackingController`) lưu trong bộ nhớ 1 server | Chuyển sang Redis, lỗi Redis thì quay về bộ nhớ (fail-open có giới hạn) |
| 10 | Frontend tính freeship theo `tiền hàng − giảm giá`, backend theo `tiền hàng` | **Không sửa frontend.** Ghi chú lại để người dùng quyết định; backend giữ quy tắc hiện tại |

---

## THIẾT KẾ MỤC TIÊU

### 1. Phân bổ dữ liệu
| Dữ liệu | PostgreSQL | MongoDB | Ghi chú |
|---|---|---|---|
| Người dùng, địa chỉ, wishlist | ✅ gốc | | `wishlist` lưu productId (tham chiếu sang MongoDB, không có FK) |
| Mã giảm giá, lượt dùng mã | ✅ gốc | | `usedBy[]` → bảng `coupon_usages` |
| **Tồn kho theo size** (`stock`, `sku`) và **`sold`** | ✅ gốc | 🔁 bản sao để đọc | Xem mục 3 |
| Đơn hàng, chi tiết đơn | ✅ gốc | | Snapshot tên, ảnh, giá, size tại thời điểm mua |
| Nội dung sản phẩm, đánh giá, bộ sưu tập | | ✅ gốc | Giữ nguyên |
| Vector DB, tracking | | ✅ gốc | Giữ nguyên |
| Cache, rate limit | Redis | | Dữ liệu có thời hạn |

### 2. Schema PostgreSQL (quản lý bằng Flyway, `backend/src/main/resources/db/migration/`)
Gợi ý, có thể tinh chỉnh nhưng phải giữ các ràng buộc:
- `users` (id varchar(24) PK, name, email **unique theo lower(email)**, password_hash, role CHECK in ('user','admin'), avatar, phone,
  is_active, google_id unique (nullable), auth_provider, reset_password_token, reset_password_expire, created_at, updated_at)
- `user_addresses` (id, user_id FK → users ON DELETE CASCADE, full_name, phone, street, ward, district, province, is_default, position)
- `user_wishlist` (user_id FK, product_id varchar(24), created_at, PK(user_id, product_id)), giữ thứ tự như hiện tại
- `coupons` (id varchar(24) PK, code **unique theo upper(code)**, description, discount_type CHECK, discount_value numeric(12,2),
  min_order_value, max_discount, max_uses, used_count, expires_at, is_active, created_at, updated_at)
- `coupon_usages` (id, coupon_id FK, user_id nullable, order_id FK, used_at)
- `product_variants` (id bigserial PK, product_id varchar(24), **sku unique** (dữ liệu cũ thiếu sku thì sinh `<productId>-<size>`),
  size varchar(10), **color varchar(50) nullable** (để sau này bán theo size + màu mà không phải đổi cấu trúc),
  stock int **CHECK (stock >= 0)**, version, unique(product_id, size, color)). Tồn kho tính theo **variant**, không theo cặp (product, size).
  JSON `variants[] { size, stock, sku }` trả về giữ nguyên.
- `product_sales` (product_id PK, sold int CHECK (sold >= 0)), hoặc cột trong bảng riêng tương đương
- `orders` (id varchar(24) PK, user_id FK nullable → users, is_guest, ship_full_name, ship_email, ship_phone, ship_street, ship_ward,
  ship_district (nullable, xem E10), ship_province, ship_note, order_number (unique, xem E7), payment_method, payment_status, order_status (CHECK các giá trị hợp lệ), coupon_code,
  discount_amount, items_price, shipping_price, total_price **numeric(12,2)**, cancelled_at, cancelled_reason, delivered_at, created_at, updated_at)
- `order_items` (id, order_id FK ON DELETE CASCADE, product_id varchar(24), variant_id / sku, name, image, **category**, price numeric(12,2),
  size, color, color_name, qty CHECK (qty > 0)). Lưu **snapshot** (tên, ảnh, danh mục, giá tại lúc mua) để mọi báo cáo
  (doanh thu theo danh mục, theo sản phẩm...) chỉ cần SQL, không phải kết hợp dữ liệu với MongoDB. `category` không cần trả trong JSON.
- Index: orders(user_id, created_at desc), orders(order_status), orders(created_at), orders(ship_phone), order_items(product_id), order_items(category), product_variants(product_id), coupons(upper(code)).
- Dùng `numeric` cho tiền trong DB; entity dùng `BigDecimal` hoặc giữ `Double` ở DTO trả về để **JSON không đổi kiểu số**.

### 3. Tồn kho: PostgreSQL là gốc, MongoDB là bản sao để đọc (CQRS đơn giản)
- Mọi thay đổi tồn kho và `sold` (đặt hàng, hủy, admin đổi trạng thái, admin sửa variant) **ghi vào PostgreSQL trong giao dịch**.
- Cập nhật `variants[].stock` và `sold` trong document sản phẩm MongoDB **qua Transactional Outbox (mục B1)**: sự kiện được ghi
  vào bảng `outbox_events` trong cùng giao dịch, job nền xử lý sau khi commit và thử lại khi lỗi. Nhờ vậy **bộ lọc sản phẩm, sắp xếp theo `sold`, chatbot và Vector DB không phải viết lại**.
- Có job đối soát định kỳ (ví dụ 15 phút) và khi khởi động: so PostgreSQL với MongoDB, sửa lệch, ghi log số lệch.
- API trả về sản phẩm cho **trang chi tiết** nên lấy `stock` từ PostgreSQL (chính xác nhất) rồi ghép vào JSON `variants[]` như cũ.
- Admin tạo / sửa sản phẩm (gửi `variants[]` như hiện tại): lưu nội dung vào MongoDB, **upsert tồn kho vào PostgreSQL**
  (thêm size mới, xóa size bị bỏ nếu không có đơn tham chiếu thì xóa, có thì đặt stock = 0).

### 4. Đặt hàng chuẩn giao dịch
Trong **một** `@Transactional` (JPA transaction manager):
1. Kiểm tra đầu vào như cũ; nạp sản phẩm từ MongoDB (phải tồn tại và `isActive`), lấy **giá từ database**.
2. Trừ kho từng món bằng câu lệnh có điều kiện, ví dụ
   `UPDATE product_variants SET stock = stock - :qty WHERE id = :variantId AND stock >= :qty`
   → số dòng = 0 thì ném lỗi với **đúng câu thông báo cũ** (đọc stock hiện tại để điền "Còn: N").
   Sắp xếp các món theo variant id trước khi trừ để tránh deadlock.
3. Tăng `sold`.
4. Mã giảm giá: khóa dòng (`SELECT ... FOR UPDATE`) hoặc
   `UPDATE coupons SET used_count = used_count + 1 WHERE id = :id AND (max_uses IS NULL OR used_count < max_uses)`;
   ghi `coupon_usages`. Giữ đúng các điều kiện hợp lệ hiện có. Mã không hợp lệ thì **bỏ qua giảm giá như hiện tại** (không báo lỗi).
5. Tạo `orders` + `order_items` (id dạng ObjectId 24 ký tự); ghi `inventory_movements` (A2), `order_status_history` (A3)
   và các sự kiện `outbox_events` (đồng bộ MongoDB, gửi email, xóa cache) trong **cùng giao dịch**.
6. Sau commit: job outbox đồng bộ bản sao MongoDB (mục 3), gửi email (lỗi mail chỉ ghi log, thử lại có giới hạn), xóa cache Redis.
- Toàn bộ bước 1–5 nằm sau lớp **chống tạo đơn trùng (A1)**.
- Hủy đơn / admin chuyển sang `cancelled` (kể cả giao thất bại từ `shipping`): hoàn kho (sổ kho ghi lý do `ORDER_CANCELLED` hoặc `DELIVERY_FAILED`), giảm `sold` trong giao dịch, đảm bảo không hoàn 2 lần.
- Kiểm thử bắt buộc: **10 luồng cùng mua món chỉ còn 1** → đúng 1 đơn thành công, tồn kho = 0, không âm.

### 5. Redis
- Docker image Redis bản cố định (ví dụ `redis:7.4-alpine`), có healthcheck, bật persistence nếu cần.
- **Spring Cache + RedisCacheManager**: cache `GET /api/products` (theo bộ tham số), `/featured`, `/slug/{slug}`, `/{id}`, `/{id}/related`,
  `GET /api/collections`; TTL hợp lý (ví dụ 5–10 phút). **Xóa cache** khi admin thêm / sửa / xóa sản phẩm hoặc bộ sưu tập,
  và khi tồn kho / sold thay đổi (có thể dùng lại `ProductChangedEvent` và sự kiện tồn kho).
  Chú ý: trang chi tiết phải luôn trả tồn kho đúng, nên không cache phần tồn kho, hoặc xóa cache ngay sau commit.
- **Rate limit dùng chung**: chuyển `ChatRateLimiter` (10 tin/phút, 150 tin/ngày) và giới hạn của `TrackingController` (60 lần/phút)
  sang Redis (INCR + EXPIRE hoặc Bucket4j-Redis). Giữ nguyên thông báo lỗi và mã HTTP.
- **Redis lỗi không được làm sập website**: cache lỗi thì đọc thẳng database (CacheErrorHandler bỏ qua lỗi);
  rate limit lỗi thì quay về bộ nhớ trong.

### 6. Cấu hình và hạ tầng
- `docker-compose.yml`: thêm `postgres` (bản cố định, ví dụ `postgres:16-alpine`) và `redis`, có **volume** lưu dữ liệu,
  **healthcheck**, backend `depends_on` với `condition: service_healthy`. Không mở cổng DB ra ngoài nếu không cần
  (có thể mở cổng cho công cụ quản trị khi phát triển).
- Thêm dependency: `spring-boot-starter-data-jpa`, driver PostgreSQL, `flyway-core` + `flyway-database-postgresql`,
  `spring-boot-starter-data-redis`, `spring-boot-starter-cache`, Testcontainers (test).
- Repository JPA và Mongo **tách package**, khai báo rõ `@EnableJpaRepositories` / `@EnableMongoRepositories` với `basePackages`
  để Spring không nhầm. `@Transactional` của nghiệp vụ dùng transaction manager JPA.
- `spring.jpa.hibernate.ddl-auto=validate` (schema do Flyway quản lý), `open-in-view=false`.
- Biến mới trong `backend/.env` và `.env.example`: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `SPRING_DATASOURCE_URL`,
  `REDIS_HOST`, `REDIS_PORT`, `MAIL_FALLBACK_TO` (nếu dùng).

### 7. Chuyển dữ liệu (migration) từ MongoDB sang PostgreSQL
- Viết công cụ chuyển dữ liệu chạy **một lần**, có thể chạy lại (idempotent, upsert theo id), ví dụ Spring profile `migrate`
  (`CommandLineRunner`), **không chạy tự động** khi khởi động bình thường.
- Thứ tự: users (+ addresses, wishlist) → coupons (+ usages từ `usedBy`) → product_variants + product_sales (từ `products.variants`, `sold`)
  → orders (+ items). Giữ nguyên id, mật khẩu BCrypt, createdAt / updatedAt.
- Dữ liệu bẩn (thiếu trường, giá trị lạ, đơn tham chiếu user / sản phẩm không còn tồn tại) → ghi log rõ ràng, xử lý an toàn
  (ví dụ user_id = null, giữ snapshot item), không làm dừng toàn bộ.
- **Kiểm tra sau khi chuyển** và in báo cáo: số user / coupon / order / order_item / dòng tồn kho ở 2 bên phải khớp;
  tổng `totalPrice` của các đơn khớp; tổng tồn kho và tổng `sold` khớp; liệt kê bản ghi bị bỏ qua và lý do.
- MongoDB giữ nguyên làm bản sao lưu.

---

## YÊU CẦU NGHIỆP VỤ VÀ KỸ THUẬT BẮT BUỘC ĐỂ ĐẠT CHUẨN THỰC TẾ

Các mục dưới đây là những thứ một hệ thống bán hàng thực tế phải có. Tất cả **không thay đổi giao diện**:
lỗi mới (nếu có) trả về qua `{ "message": "..." }` bằng tiếng Việt rõ ràng, giao diện hiện có đã hiển thị được dạng này.
Mục nào **làm thay đổi hành vi** mà người dùng đang thấy (ví dụ chặn một thao tác trước đây cho phép) thì phải
**liệt kê và hỏi xác nhận trước khi làm**.

### A. Ưu tiên 1: bắt buộc

| # | Chức năng | Vì sao cần (nghiệp vụ thực tế) | Yêu cầu triển khai | Tiêu chí hoàn thành |
|---|---|---|---|---|
| A1 | **Chống tạo đơn trùng** (idempotency) | Khách bấm "Đặt hàng" 2 lần, mạng chập chờn, trình duyệt gửi lại → tạo 2 đơn, trừ kho 2 lần | Frontend không gửi được header mới (không sửa giao diện), nên chống trùng phía server: tạo "dấu vân tay" đơn = hash(userId hoặc số điện thoại giao hàng + danh sách {productId, size, qty} + couponCode); lưu trong Redis 60 giây (`SET NX`). Trùng trong thời gian này thì **trả lại đúng đơn đã tạo** (HTTP 201, cùng JSON). Redis lỗi thì dùng bảng/ràng buộc trong PostgreSQL làm dự phòng. Nếu request có header `Idempotency-Key` thì ưu tiên dùng header (chuẩn cho client sau này) | Gửi cùng 1 đơn 2 lần liên tiếp: chỉ có 1 đơn, tồn kho chỉ trừ 1 lần |
| A2 | **Sổ biến động tồn kho** (`inventory_movements`) | Thực tế không chỉ lưu "còn bao nhiêu" mà lưu **mọi lần thay đổi** để đối soát, truy vết thất thoát | Bảng ghi mỗi thay đổi: variant_id (kèm product_id, size), delta (+/−), lý do (`ORDER_PLACED`, `ORDER_CANCELLED`, `DELIVERY_FAILED`, `RETURN_RESTOCK`, `ADMIN_ADJUST`, `MIGRATION`), order_id, người thực hiện (userId admin hoặc `system`), thời điểm. Ghi **trong cùng giao dịch** với thay đổi tồn kho. Không sửa / xóa dòng cũ | Tổng delta theo variant = tồn kho hiện tại; test kiểm tra điều này |
| A3 | **Lịch sử trạng thái đơn** (`order_status_history`) | Biết ai đổi trạng thái, lúc nào, từ gì sang gì; giải quyết khiếu nại | Bảng: order_id, from_status, to_status, from_payment_status, to_payment_status, changed_by (userId / `customer` / `system`), note (lý do hủy), changed_at. Ghi khi tạo đơn, khách hủy, admin đổi trạng thái / thanh toán, sửa thông tin giao hàng | Mỗi thao tác trên đơn sinh đúng 1 dòng lịch sử |
| A4 | **Máy trạng thái đơn hàng** (state machine) | Hiện admin đổi được trạng thái tùy ý (ví dụ `completed` → `pending`), dễ làm sai tồn kho và doanh thu | Chỉ cho phép: `pending → confirmed / cancelled`, `confirmed → shipping / cancelled`, `shipping → completed / cancelled`; `completed`, `cancelled` là trạng thái cuối. **Khách** chỉ hủy được khi `pending` / `confirmed` (như hiện tại). **Admin** chuyển `shipping → cancelled` mang nghĩa *giao thất bại / khách không nhận, hàng hoàn về kho*: bắt buộc nhập lý do, hoàn kho, ghi lịch sử. Chuyển sai → 400 "Không thể chuyển đơn từ X sang Y". Cài đặt dưới dạng bảng chuyển trạng thái cấu hình được để sau này thêm trạng thái (xem mục E) mà không sửa logic. **Đây là thay đổi hành vi: hỏi xác nhận trước** | Test toàn bộ ma trận chuyển trạng thái |
| A5 | **Khóa lạc quan** (`@Version`) cho đơn hàng, mã giảm giá, tồn kho | 2 admin cùng sửa 1 đơn / 1 mã → bản sau ghi đè bản trước mà không biết | Cột `version`; xung đột → 409 "Dữ liệu đã được người khác cập nhật, vui lòng tải lại" | Test 2 cập nhật đồng thời: 1 thành công, 1 nhận 409 |
| A6 | **Chống dò mật khẩu** (brute-force) | Đăng nhập là mục tiêu tấn công phổ biến nhất | Redis đếm số lần sai theo email và theo IP: 5 lần sai / 15 phút → khóa tạm, trả 429 "Bạn đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút". Đăng nhập đúng thì xóa bộ đếm. Redis lỗi → không chặn (fail-open) nhưng ghi log | Test 6 lần sai liên tiếp: lần 6 bị chặn |
| A7 | **Health check và giám sát** (Spring Boot Actuator) | Vận hành cần biết ngay database nào đang lỗi | Bật `/actuator/health` (công khai, chỉ trạng thái UP/DOWN tổng) và chi tiết từng thành phần PostgreSQL, MongoDB, Redis, mail chỉ cho ADMIN hoặc chỉ trong mạng nội bộ. Docker healthcheck của backend dùng endpoint này | Tắt Redis: health báo Redis DOWN, website vẫn phục vụ |
| A8 | **Sao lưu và khôi phục** | Dữ liệu tiền bạc phải khôi phục được | Script `scripts/backup-postgres.sh` (`pg_dump` qua `docker compose exec`, file có ngày giờ, giữ N bản gần nhất) và `scripts/restore-postgres.sh`; hướng dẫn trong README. Ghi chú cách sao lưu MongoDB (`mongodump`) | Sao lưu → xóa DB thử nghiệm → khôi phục → dữ liệu đúng |
| A9 | **Tiền tệ chính xác** | `Double` có sai số làm tròn | DB `numeric(12,2)`, tính toán `BigDecimal`, làm tròn VNĐ về số nguyên (`HALF_UP`) giống `Math.round` hiện tại; JSON vẫn trả số như cũ | Test tổng tiền với giảm giá phần trăm lẻ |
| A10 | **Giới hạn đầu vào** | Tránh request quá lớn làm chậm hệ thống | `limit` tối đa 100 cho mọi API phân trang; số món / đơn tối đa (ví dụ 50), `qty` 1–99; validate độ dài chuỗi (tên, ghi chú, địa chỉ) bằng Bean Validation | Gửi `limit=100000` → bị giới hạn, không lỗi 500 |

### B. Ưu tiên 2: nên có

| # | Chức năng | Yêu cầu triển khai |
|---|---|---|
| B1 | **Transactional Outbox** | Bảng `outbox_events` ghi trong cùng giao dịch với đơn / tồn kho (sự kiện: đồng bộ bản sao MongoDB, gửi email, xóa cache). Job nền đọc và xử lý, thử lại khi lỗi, đánh dấu đã xử lý. Đảm bảo **không mất sự kiện** kể cả khi server tắt ngay sau commit (thay cho `@TransactionalEventListener` đơn thuần) |
| B2 | **Phân quyền tài khoản database** | 2 tài khoản PostgreSQL: tài khoản migration (Flyway, quyền tạo bảng) và tài khoản ứng dụng (chỉ SELECT / INSERT / UPDATE / DELETE trên các bảng cần thiết). Tạo bằng script khởi tạo của container |
| B3 | **Log có mã truy vết** (correlation id) | Mỗi request có `X-Request-Id` (tự sinh nếu không có), đưa vào log (MDC) và header phản hồi; log đặt hàng, hủy, đổi trạng thái, điều chỉnh kho ở mức INFO, không ghi dữ liệu nhạy cảm (mật khẩu, token, số điện thoại đầy đủ) |
| B4 | **Cấu hình kết nối** | HikariCP (pool size, timeout), timeout cho MongoDB và Redis; không để request treo vô hạn |
| B5 | **Xóa mềm** | Sản phẩm đã có đơn hàng không xóa cứng dữ liệu tồn kho / lịch sử; dữ liệu đơn hàng giữ snapshot tên, ảnh, giá nên không phụ thuộc sản phẩm còn tồn tại |
| B6 | **Lưu thời gian chuẩn** | Lưu UTC (`timestamptz`), thống kê và hiển thị theo `Asia/Ho_Chi_Minh` |
| B7 | **Sơ đồ ERD và tài liệu dữ liệu** | Vẽ sơ đồ quan hệ bảng PostgreSQL (Mermaid trong `docs/database.md`), bảng phân vai 3 kho dữ liệu, luồng đặt hàng; dùng cho thuyết trình |

### D. Nguyên tắc kiến trúc để dễ mở rộng về sau (bắt buộc tuân thủ khi viết code)

| # | Nguyên tắc | Cách áp dụng trong dự án | Lợi ích khi phát triển sau này |
|---|---|---|---|
| D1 | **Chia module theo nghiệp vụ** (package by feature) | Tách package rõ ràng: `user`, `catalog` (sản phẩm, bộ sưu tập), `inventory`, `order`, `coupon`, `chatbot`, `tracking`, `common` (lỗi, cấu hình, bảo mật). Mỗi module có `controller`, `service`, `repository`, `dto`, `entity/document` riêng. Chuyển dần, mỗi lần một module, không làm vỡ API | Thêm chức năng mới (ví dụ điểm thưởng) thành module mới, không đụng code cũ; dễ tách microservice nếu cần |
| D2 | **Module chỉ gọi nhau qua Service** | Module khác **không** được dùng trực tiếp repository của module này (ví dụ `order` gọi `InventoryService.reserve(...)`, không gọi `ProductVariantRepository`) | Đổi cách lưu trữ một module (ví dụ chuyển database) chỉ sửa trong module đó |
| D3 | **Tách Entity khỏi DTO API** | Entity JPA / document Mongo không trả thẳng ra API; dùng DTO + mapper (thủ công hoặc MapStruct) để giữ đúng JSON hiện tại | Đổi cấu trúc bảng mà không làm vỡ giao diện; giao diện mới chỉ cần DTO mới |
| D4 | **Sự kiện nghiệp vụ** (domain events qua outbox) | Phát `OrderPlaced`, `OrderCancelled`, `OrderStatusChanged`, `StockChanged`, `ProductChanged`. Email, đồng bộ MongoDB, xóa cache, chatbot, tracking **đăng ký nghe sự kiện** thay vì bị gọi cứng trong `OrderService` | Thêm tính năng mới (điểm thưởng, thông báo, thống kê) chỉ cần thêm một bộ nghe sự kiện, không sửa luồng đặt hàng (nguyên tắc open/closed) |
| D5 | **Thay đổi schema tương thích ngược** | Flyway; thêm cột / bảng trước (expand), chuyển code, rồi mới bỏ cái cũ (contract); không sửa file migration đã chạy | Nâng cấp không phải dừng hệ thống, không mất dữ liệu |
| D6 | **Snapshot dữ liệu trong đơn hàng** | `order_items` lưu tên, ảnh, **danh mục**, giá, size, sku tại thời điểm mua | Báo cáo theo danh mục / sản phẩm chỉ cần SQL; sửa hoặc xóa sản phẩm không làm sai đơn cũ |
| D7 | **Tồn kho theo variant / sku** | Bảng `product_variants` có cột `color` (nullable) ngay từ đầu | Sau này bán theo size + màu không phải đổi cấu trúc bảng tồn kho |
| D8 | **Cấu hình và bật / tắt tính năng** | Mọi tham số (phí ship, ngưỡng freeship, TTL cache, giới hạn rate limit, số lần đăng nhập sai) đặt trong `application.yml` / biến môi trường, không viết cứng trong code. Tính năng lớn có cờ bật / tắt (như `chatbot.knowledge.enabled`) | Đổi quy tắc kinh doanh không cần sửa code; bật thử tính năng mới an toàn |
| D9 | **Tài liệu API tự động** | Thêm `springdoc-openapi`: Swagger UI tại `/swagger-ui.html` (chỉ bật ở môi trường phát triển hoặc cho ADMIN) | Người làm giao diện mới / app mobile xem ngay toàn bộ API |
| D10 | **Xử lý lỗi thống nhất** | Giữ `GlobalExceptionHandler` và định dạng `{ "message": ... }`; thêm mã lỗi nội bộ (ví dụ `OUT_OF_STOCK`, `COUPON_EXPIRED`) dưới dạng trường **bổ sung** không phá JSON cũ | Giao diện mới xử lý lỗi theo mã thay vì so chuỗi |
| D11 | **Kiểm thử tự động + CI** | Test ở mục "KIỂM THỬ BẮT BUỘC"; thêm GitHub Actions chạy `./mvnw test` (Testcontainers) và `npm run build` mỗi lần push | Thêm chức năng mới vẫn biết ngay chức năng cũ có hỏng không |
| D12 | **Tài liệu kiến trúc** | `docs/database.md` (ERD, phân vai 3 kho, luồng dữ liệu), `docs/architecture.md` (sơ đồ module, luồng sự kiện), ghi lại các quyết định thiết kế quan trọng (ADR ngắn: vì sao chọn gì) | Người mới (hoặc chính nhóm sau vài tháng) đọc là hiểu |

### E. Đúng nghiệp vụ bán hàng thực tế (Việt Nam)

Thiết kế mở rộng phải phản ánh đúng cách một shop thời trang online vận hành thật. Quy ước cột "Quyết định":
**Áp dụng** = làm luôn (không đổi giao diện); **Hỏi** = thay đổi hành vi / con số người dùng thấy, phải hỏi trước;
**Chuẩn bị sẵn** = thiết kế dữ liệu / sự kiện để sau này thêm được mà không phải đổi cấu trúc, chưa làm giao diện.

| # | Nghiệp vụ | Hiện tại | Thực tế thường làm | Quyết định |
|---|---|---|---|---|
| E1 | **Giá khi đặt hàng** | Lấy giá trình duyệt gửi lên | Server lấy giá hiện tại trong DB, lưu snapshot vào đơn. Nếu giá trong giỏ khác giá hiện tại → **từ chối và báo rõ** "Giá sản phẩm X đã thay đổi, vui lòng kiểm tra lại giỏ hàng" (không âm thầm tính giá khác) | **Hỏi** (đổi hành vi khi giá vừa thay đổi) |
| E2 | **Trừ kho lúc nào** | Trừ ngay khi đặt | Với COD / chuyển khoản thủ công: trừ (giữ hàng) ngay khi đặt là đúng thực tế; hủy / giao thất bại thì hoàn kho | **Áp dụng** (giữ như hiện tại, làm đúng giao dịch) |
| E3 | **Hoàn lượt mã giảm giá khi đơn bị hủy** | Không hoàn | Đa số sàn trả lại lượt dùng mã khi đơn bị hủy trước khi giao | **Hỏi** |
| E4 | **Thanh toán** | `paymentStatus` sửa tay | COD: `pending` → `paid` khi giao thành công; chuyển khoản: `pending` → `paid` khi admin xác nhận đã nhận tiền; hủy đơn đã `paid` → `refunded` | **Hỏi** phần tự động (C3); **Chuẩn bị sẵn** bảng `payments` (order_id, method, amount, status, mã giao dịch nhà cung cấp, paid_at, refunded_at) ghi song song, `orders.payment_status` vẫn giữ để JSON không đổi → sau này thêm VNPay / MoMo, thanh toán lại, hoàn tiền một phần mà không đổi schema đơn |
| E5 | **Doanh thu trong báo cáo** | Tính mọi đơn khác `cancelled` (kể cả đơn chưa giao) | Tách **doanh thu dự kiến** (đơn chưa hủy) và **doanh thu thực nhận** (đơn `completed` / `paid`) | **Hỏi** (đổi con số trên dashboard); trước mắt giữ cách tính cũ, có sẵn truy vấn cho cách tính mới |
| E6 | **"Đã bán" (`sold`)** | Tăng khi đặt, giảm khi hủy | Giữ như hiện tại (phổ biến); ghi chú khác biệt với "đã giao thành công" | **Áp dụng** (giữ nguyên) |
| E7 | **Mã đơn hàng cho khách** | 8 ký tự cuối của id | Thực tế dùng mã dễ đọc, tăng dần (ví dụ `MM251112-000123`) | **Chuẩn bị sẵn** cột `order_number` (unique, sinh bằng sequence) cho đơn mới; giao diện vẫn dùng mã 8 ký tự như cũ |
| E8 | **Giao vận** | Chỉ có trạng thái `shipping` | Có đơn vị vận chuyển, mã vận đơn, phí ship thực tế, ngày giao dự kiến | **Chuẩn bị sẵn** thiết kế bảng `shipments` (order_id, carrier, tracking_code, fee, status, shipped_at, delivered_at) và sự kiện `OrderStatusChanged`; chưa cần tạo nếu chưa dùng |
| E9 | **Đổi trả / hoàn hàng** | Chưa có chính sách (policies.md ghi "CHƯA CÓ THÔNG TIN") | Module đổi trả riêng (yêu cầu đổi trả, duyệt, nhận hàng, hoàn tiền / đổi size), có thời hạn | **Chuẩn bị sẵn**: sổ kho có lý do `RETURN_RESTOCK`; module mới chỉ cần nghe sự kiện và ghi sổ kho, không sửa module đơn hàng |
| E10 | **Địa chỉ giao hàng** | Tỉnh / quận-huyện / phường-xã | Từ 01/07/2025 Việt Nam bỏ cấp huyện (chính quyền địa phương 2 cấp); dữ liệu cũ vẫn có quận / huyện | **Áp dụng**: cột quận / huyện cho phép rỗng; snapshot địa chỉ trong đơn giữ nguyên văn bản khách nhập. Không đổi form giao diện (kiểm tra lại quy định hiện hành khi làm) |
| E11 | **Khách vãng lai** | Đơn không gắn tài khoản | Khi khách tạo tài khoản bằng cùng email / số điện thoại có thể liên kết đơn cũ | **Chuẩn bị sẵn** (giữ `ship_email`, `ship_phone` có index) |
| E12 | **Cảnh báo sắp hết hàng** | Không có | Admin được báo khi tồn kho một variant dưới ngưỡng | **Chuẩn bị sẵn**: ngưỡng trong cấu hình, sự kiện `StockChanged` mang đủ dữ liệu; có thể thêm thẻ trên dashboard sau |
| E13 | **Hóa đơn / VAT** | Không có | Shop có đăng ký kinh doanh cần xuất hóa đơn điện tử | Ngoài phạm vi; ghi vào hướng phát triển |

Nguyên tắc chung: **trạng thái, lý do biến động kho, phương thức thanh toán** lưu dạng giá trị có kiểm soát (enum / CHECK / bảng tham chiếu),
và mọi quy tắc kinh doanh có thể đổi (ngưỡng freeship, phí ship, thời hạn đổi trả, ngưỡng sắp hết hàng) nằm trong cấu hình (D8).

### C. Ưu tiên 3: hỏi người dùng trước khi làm (thay đổi quy tắc kinh doanh)

| # | Chức năng | Ghi chú |
|---|---|---|
| C1 | **Giới hạn mỗi khách dùng mã 1 lần** | Hiện `usedBy` có lưu nhưng **không chặn** dùng lại. Thực tế thường giới hạn mỗi tài khoản 1 lần (thêm cột `per_user_limit`) |
| C2 | **Giữ hàng tạm khi thanh toán online** | Chỉ cần nếu sau này tích hợp cổng thanh toán (MoMo / VNPay): giữ kho 10–15 phút, hết hạn thì nhả |
| C3 | **Tự động `paymentStatus = paid` khi đơn COD `completed`** | Tránh đơn đã giao nhưng vẫn "chưa thanh toán" |
| C4 | **Đồng bộ quy tắc freeship** giữa frontend và backend | Liên quan lỗi #10, cần quyết định tính trên tiền hàng hay sau giảm giá |
| C5 | **Các mục "Hỏi" của bảng E** | E1 (từ chối khi giá thay đổi), E3 (hoàn lượt mã khi hủy), E4 (tự động trạng thái thanh toán), E5 (tách doanh thu dự kiến / thực nhận) |

---

## KẾ HOẠCH THEO GIAI ĐOẠN (mỗi giai đoạn chạy được, kiểm thử xong, hỏi rồi mới commit)

| Giai đoạn | Nội dung | Tiêu chí hoàn thành |
|---|---|---|
| 0. Khảo sát | Đọc lại code, xác nhận hiện trạng khớp prompt; đếm dữ liệu thật trong MongoDB; liệt kê mọi trường JSON frontend dùng (`frontend/src/api`, `components`) | Báo cáo khác biệt (nếu có) trước khi làm |
| 1. Hạ tầng | Docker (postgres, redis), dependency, cấu hình 2 loại repository, Flyway V1 tạo schema (gồm cả bảng của mục A2, A3, B1), Actuator health (A7), log có mã truy vết (B3), cấu hình kết nối (B4), tài khoản DB phân quyền (B2), Swagger (D9), CI GitHub Actions (D11), khung package theo module (D1) | Backend khởi động, kết nối đủ 3 kho; `/actuator/health` báo trạng thái; mọi chức năng cũ vẫn chạy trên MongoDB |
| 2. Người dùng | Entity / repository JPA cho users, addresses, wishlist; `AuthService`, `AuthController` (admin users), `JwtAuthFilter`, OrderService (populate userObj) dùng PostgreSQL; chống dò mật khẩu (A6); giới hạn đầu vào (A10); migration users | Đăng ký, đăng nhập thường + Google, JWT cũ còn hiệu lực, hồ sơ, đổi mật khẩu, địa chỉ, wishlist, admin quản lý user: JSON y hệt trước |
| 3. Mã giảm giá | Coupons + coupon_usages; `CouponService`, `/coupons/validate`, admin coupons; khóa lạc quan (A5); migration | Mọi kịch bản mã hợp lệ / hết hạn / hết lượt / chưa đạt tối thiểu cho kết quả như cũ |
| 4. Tồn kho | product_variants, product_sales, **sổ biến động kho (A2)**; ghi qua PostgreSQL, đồng bộ bản sao MongoDB qua **outbox (B1)**, job đối soát; admin sửa variant | Trang shop, lọc size / còn hàng, sort bán chạy, trang chi tiết, chatbot hiển thị tồn kho đúng; tổng sổ biến động = tồn kho |
| 5. Đơn hàng | orders + order_items; createOrder / cancel / admin status / shipping / tra đơn / đơn của tôi / admin list + search; **chống tạo đơn trùng (A1)**, **lịch sử trạng thái (A3)**, **máy trạng thái (A4, hỏi trước)**, tiền tệ `BigDecimal` (A9); bảng `payments` và cột `order_number` (E4, E7); địa chỉ không bắt buộc quận / huyện (E10); stats & reports bằng SQL (có sẵn truy vấn doanh thu thực nhận, E5); sửa lỗi 1–8; migration orders | Đặt hàng khách vãng lai và đã đăng nhập, mã giảm giá, hủy, admin đổi trạng thái, email, tra đơn qua chatbot; test đồng thời mua món cuối; gửi đơn 2 lần chỉ ra 1 đơn |
| 6. Redis | Cache sản phẩm / bộ sưu tập + xóa cache; rate limit dùng Redis; fail-open khi Redis lỗi | Tắt Redis giữa chừng: website vẫn chạy |
| 7. Vận hành | Script sao lưu / khôi phục (A8), xóa mềm (B5), kiểm tra lưu thời gian UTC (B6) | Sao lưu và khôi phục thành công |
| 8. Kiểm thử và tài liệu | Chạy toàn bộ checklist bên dưới; cập nhật README, **ERD và tài liệu dữ liệu (B7, D12)**, `docs/architecture.md`, `docs/` | Báo cáo kết quả; trình bày các mục ưu tiên 3 (C1–C4) để người dùng quyết định |

Trong mọi giai đoạn: code mới phải tuân thủ nhóm **D (D1–D8, D10)**; các module được chuyển sang cấu trúc package mới
dần dần khi đụng tới (không có giai đoạn "đập đi viết lại").

---

## KIỂM THỬ BẮT BUỘC

**Tự động**
- Unit test service (tính giá, phí ship, giảm giá percent / fixed / maxDiscount, điều kiện mã, hủy đơn, hoàn kho).
- Integration test với **Testcontainers** (PostgreSQL, Redis): repository, Flyway, giao dịch đặt hàng, rollback khi lỗi giữa chừng.
- **Test đồng thời**: nhiều luồng cùng mua món còn 1 → chỉ 1 thành công; mã giảm giá còn 1 lượt → chỉ 1 đơn được giảm.
- Test hợp đồng API: so sánh JSON trả về của các endpoint chính trước và sau nâng cấp (cùng khóa, cùng kiểu dữ liệu).
- **Chống tạo đơn trùng**: gửi cùng một đơn 2 lần trong 60 giây → 1 đơn, tồn kho trừ 1 lần.
- **Sổ biến động kho**: sau mọi kịch bản đặt / hủy / điều chỉnh, tổng delta = tồn kho hiện tại.
- **Lịch sử trạng thái**: mỗi thao tác trên đơn sinh đúng 1 dòng lịch sử, đúng người thực hiện.
- **Máy trạng thái** (nếu được xác nhận): toàn bộ ma trận chuyển trạng thái hợp lệ / không hợp lệ.
- **Khóa lạc quan**: 2 cập nhật đồng thời vào cùng đơn / mã → 1 thành công, 1 nhận 409.
- **Chống dò mật khẩu**: 5 lần sai → lần thứ 6 bị chặn 429; đăng nhập đúng xóa bộ đếm.
- **Outbox**: tắt ứng dụng ngay sau khi tạo đơn → khởi động lại, sự kiện vẫn được xử lý (bản sao MongoDB, email).

**Thủ công / trình duyệt (giao diện không đổi)**
- [ ] Đăng ký, đăng nhập email, đăng nhập Google, đăng xuất, token cũ trước nâng cấp còn dùng được
- [ ] Hồ sơ: sửa thông tin, đổi mật khẩu, địa chỉ
- [ ] Trang chủ, shop (mọi bộ lọc: danh mục, giới tính, tình trạng, còn / hết hàng, giá, size, sắp xếp), chi tiết, sản phẩm liên quan
- [ ] Giỏ hàng, mã giảm giá, thanh toán khách vãng lai và đã đăng nhập, mã đơn 8 ký tự, email xác nhận
- [ ] Đơn của tôi, chi tiết đơn, hủy đơn (hoàn kho)
- [ ] Admin: dashboard, sản phẩm (thêm / sửa variant / xóa), product grid, đơn hàng (lọc, tìm, đổi trạng thái, sửa giao hàng), khách hàng, mã giảm giá, bộ sưu tập, báo cáo, analytics, upload ảnh
- [ ] Chatbot: tìm sản phẩm, tồn kho theo size, tư vấn size, tìm theo nhu cầu (Vector DB), RAG chính sách, mã giảm giá, đơn của tôi, tra đơn, thêm vào giỏ từ thẻ
- [ ] Tracking: banner đồng ý / từ chối, sự kiện gửi lên, trang Analytics
- [ ] Tắt Redis: website vẫn chạy. Khởi động lại toàn bộ bằng `docker compose up`: dữ liệu PostgreSQL còn nguyên (volume)
- [ ] Bấm "Đặt hàng" 2 lần thật nhanh: chỉ có 1 đơn
- [ ] Đăng nhập sai 6 lần: bị chặn tạm, thông báo tiếng Việt hiển thị đúng trên giao diện hiện có
- [ ] `/actuator/health` báo đúng trạng thái 3 kho dữ liệu
- [ ] Chạy script sao lưu, khôi phục vào database thử nghiệm thành công

---

## BÁO CÁO KHI HOÀN THÀNH MỖI GIAI ĐOẠN
(Ngoài báo cáo sau **mỗi task** theo mẫu ở mục "QUY TRÌNH LÀM VIỆC BẮT BUỘC".)
1. Danh sách task đã xong trong giai đoạn; quyết định thiết kế và lý do.
2. Kết quả kiểm thử tổng hợp: test nào chạy, đạt / không đạt; checklist hồi quy đã chạy; phần nào chưa kiểm tra được
   (ví dụ cần tài khoản admin / Google thật).
3. Số liệu migration (trước / sau, bản ghi bỏ qua).
4. Rủi ro còn lại, việc cần người dùng làm (ví dụ thêm biến vào `.env`).
5. **Dừng lại, chờ người dùng xác nhận** trước khi sang giai đoạn tiếp theo.
