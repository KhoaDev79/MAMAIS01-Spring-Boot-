# MAMAIS01 — Clothes Shop

Website bán quần áo gồm **frontend Next.js** và **backend Spring Boot**. Dữ liệu nằm ở 3 cơ sở dữ liệu, mỗi loại giữ đúng phần việc của nó:

| CSDL | Giữ dữ liệu gì |
|---|---|
| **PostgreSQL 16** | Tiền và hàng: tài khoản, mã giảm giá, **tồn kho**, **đơn hàng**, thanh toán, sổ kho |
| **MongoDB Atlas** | Nội dung sản phẩm, bộ sưu tập, **Vector DB** của chatbot, tracking |
| **Redis 7** | Cache cửa hàng, giới hạn tần suất, chống dò mật khẩu (Redis lỗi thì website vẫn chạy) |

Tài liệu:
- [Kiến trúc](docs/architecture.md): luồng đặt hàng, outbox, cache, khi một thành phần gặp sự cố.
- [Cơ sở dữ liệu](docs/database.md): sơ đồ bảng, khóa ngoại, migration.
- [Sao lưu / khôi phục](docs/sao-luu-khoi-phuc.md).
- [Việc còn lại](docs/viec-con-lai.md).
- [Nhật ký nâng cấp database](docs/prompt-nang-cap-database.md).

## Cấu trúc thư mục

```
MAMAIS01/
├── frontend/                 # Next.js 16 + React 19 + Tailwind 4
│   ├── src/
│   │   ├── app/              # Các trang (App Router) + API route chatbot dự phòng
│   │   ├── components/       # Component dùng chung (layout, ui, admin, pages)
│   │   ├── api/              # Hàm gọi backend (axios)
│   │   ├── hooks/, store/    # Custom hooks, state toàn cục (zustand)
│   │   └── lib/, utils/      # Hằng số, hàm tiện ích, tracking
│   └── .env.example          # Mẫu biến môi trường frontend
│
├── backend/                  # Spring Boot 3.5 (Java 21)
│   ├── src/main/java/com/mamais01/backend/
│   │   ├── user/ coupon/ inventory/ order/   # Module nghiệp vụ trên PostgreSQL
│   │   ├── common/           # Outbox, cache, giới hạn tần suất
│   │   ├── chatbot/ tracking/                # Spring AI + Gemini, tracking (MongoDB)
│   │   └── controller/ service/ model/ ...   # Sản phẩm, bộ sưu tập (MongoDB), điều phối
│   ├── src/main/resources/db/migration/      # Flyway: cấu trúc bảng PostgreSQL (V1–V7)
│   ├── .env.example          # Mẫu biến môi trường backend
│   └── Dockerfile
│
├── docker/                   # Script khởi tạo PostgreSQL, script sao lưu
├── scripts/                  # db-backup.sh, db-verify-backup.sh, db-restore.sh
├── backups/                  # Bản sao lưu (KHÔNG commit)
├── docs/                     # Tài liệu
└── docker-compose.yml        # backend, postgres, redis, adminer, db-backup
```

## Cài đặt lần đầu

```bash
cp backend/.env.example backend/.env          # rồi điền giá trị thật
cp frontend/.env.example frontend/.env.local  # rồi điền giá trị thật
cd frontend && npm install
```

## Chạy project

**1. Backend + CSDL** (Docker, cổng 8080):

```bash
docker compose up -d --build     # backend, PostgreSQL, Redis, Adminer, sao lưu tự động
docker compose ps                # xem trạng thái (backend / postgres / redis phải "healthy")
docker compose logs -f backend   # xem log
docker compose down              # tắt (dữ liệu vẫn giữ trong volume)
```

Lần đầu, Flyway tự tạo bảng PostgreSQL. Chạy trực tiếp không qua Docker (cần Java 21 và PostgreSQL / Redis đang chạy): `cd backend && ./mvnw spring-boot:run`.

**2. Frontend** (cổng 3000):

```bash
cd frontend
npm run dev                      # phát triển
npm run build && npm start       # bản production
```

Mở http://localhost:3000. Tài khoản admin vào trang `/admin`.

## Công cụ vận hành

| Việc | Cách làm |
|---|---|
| Xem dữ liệu PostgreSQL trên trình duyệt | **Adminer** http://localhost:8081 (server `postgres`, tài khoản trong `backend/.env`) |
| Sao lưu ngay / kiểm tra bản sao lưu / khôi phục | `sh scripts/db-backup.sh`, `sh scripts/db-verify-backup.sh`, `sh scripts/db-restore.sh <file>`. Tự sao lưu 03:00 mỗi ngày. Xem [hướng dẫn](docs/sao-luu-khoi-phuc.md). |
| Email / sự kiện bị lỗi (ví dụ sai mật khẩu Gmail) | Trang **Admin / Email & Events**: xem lý do, bấm **Gửi lại** |
| Đối soát tồn kho PostgreSQL ↔ MongoDB | Tự chạy mỗi giờ. Gọi tay: `GET` (chỉ báo cáo) hoặc `POST` (sửa) `/api/admin/inventory/reconciliation` |
| Khôi phục sản phẩm đã xóa (xóa mềm) | `POST /api/products/{id}/restore` (admin) |

## Kiểm thử

```bash
cd backend && ./mvnw test        # 263 test: unit, tích hợp, hồi quy toàn ứng dụng (cần Docker cho Testcontainers)
cd backend && ./mvnw test -Dtest=ApiContractTest -Dcontract=verify   # hợp đồng JSON của 23 API (cần CSDL thật đang chạy)
cd frontend && npx eslint src && npm run build
```

## Chatbot AI (Gemini)

| Tính năng | Ghi chú |
|-----------|---------|
| Tìm sản phẩm, gợi ý bán chạy / mới nhất / theo giá | Thẻ sản phẩm có chọn size + "Thêm vào giỏ" ngay trong chat |
| Tư vấn size | Dựa trên bảng size (cm) của từng sản phẩm |
| Tra cứu đơn hàng | Đã đăng nhập: đơn của tôi. Chưa đăng nhập: mã đơn 8 ký tự + SĐT (`POST /api/orders/track`) |
| Kiểm tra mã giảm giá | Tính số tiền giảm theo giỏ hàng hiện tại |
| Biết giỏ hàng của khách | Nhắc còn thiếu bao nhiêu để được freeship |
| Chuyển nhân viên | Messenger / hotline / email |
| Chống spam, lưu lịch sử chat 24h | Giới hạn 10 tin/phút, 150 tin/ngày mỗi IP (đếm trên Redis) |

### Kiến trúc: Spring Boot + Spring AI 1.1 (Google Gemini)

```
Giao diện chat (Next.js) ──POST /api/chat (stream NDJSON)──▶ ChatController
                                                              │ rate limit, validate, lấy User từ JWT
                                                              ▼
                                                        ChatbotService ── ChatPromptBuilder (system prompt + policies.md + giỏ hàng)
                                                              │ ChatClient.stream() + tools + model dự phòng
                                                              ▼
                                                   Gemini ⇄ ShopTools (@Tool) ⇄ ProductService / CouponService / OrderService (đơn hàng đọc từ PostgreSQL)
```

Code backend (`backend/src/main/java/com/mamais01/backend/chatbot/`):
- `controller/ChatController.java`: API `POST /api/chat`, chống spam, trả stream.
- `service/ChatbotService.java`: luồng xử lý chính, gọi Gemini, chuyển model dự phòng, gửi thẻ sản phẩm/đơn hàng.
- `tools/ShopTools.java`: các công cụ `@Tool` AI được dùng (chỉ đọc dữ liệu, không tự đặt/hủy đơn).
- `service/ChatPromptBuilder.java`: system prompt.
- `backend/src/main/resources/chatbot/policies.md`: **chính sách shop, chủ shop cập nhật ở đây.** Mục ghi "CHƯA CÓ THÔNG TIN" thì bot không tự đoán.
- Cấu hình trong `application.yml` (mục `spring.ai` và `chatbot`). Thiếu `GEMINI_API_KEY` thì chatbot tạm tắt, shop vẫn chạy.

Giao diện: `frontend/src/components/chatbot/`.

### RAG / Vector Database (MongoDB Atlas Vector Search)

- `chatbot/knowledge/KnowledgeBaseService.java`: kho tri thức gồm các mục trong `policies.md` và mô tả sản phẩm đang bán, embedding bằng `gemini-embedding-001` (768 chiều), lưu ở collection `chatbot_knowledge`.
- Tự đồng bộ khi khởi động, khi admin thêm / sửa / xóa sản phẩm, và định kỳ 6 giờ. Chỉ tạo lại embedding cho nội dung đã đổi.
- Chatbot dùng `QuestionAnswerAdvisor` để lấy 4 mục chính sách liên quan cho mỗi câu hỏi, và tool `findProductsByNeed` để tìm sản phẩm theo ý nghĩa.
- Vector Database lỗi hoặc chưa sẵn sàng thì chatbot tự quay về đưa toàn bộ chính sách vào prompt. Tắt hẳn bằng `CHATBOT_KNOWLEDGE_ENABLED=false`.
- Admin: `GET /api/admin/chatbot/knowledge` (trạng thái), `POST /api/admin/chatbot/knowledge/sync` (đồng bộ lại).

### User tracking

- Frontend: `frontend/src/lib/tracking/tracker.js` (hàm `track()`) và `components/tracking/TrackingProvider.jsx` (banner xin đồng ý, ghi lượt xem trang). Chỉ chạy khi khách bấm "Đồng ý".
- Backend: `tracking/` có `POST /api/events` (kiểm tra và lưu vào `tracking_events`, tự xóa sau 180 ngày) và `GET /api/admin/analytics`.
- Trang quản trị: `/admin/analytics` hiển thị phễu chuyển đổi, lượt xem, sản phẩm được quan tâm, từ khóa tìm kiếm, thống kê chatbot và trạng thái Vector Database.

Bản dự phòng: chatbot cũ chạy trên server Next.js (`frontend/src/app/api/chat/route.js`). Bật bằng `NEXT_PUBLIC_CHAT_PROVIDER=next` trong `frontend/.env.local`.

## Biến môi trường

| File | Dùng cho |
|------|----------|
| `backend/.env` | PostgreSQL (`POSTGRES_*`, tài khoản ứng dụng `APP_DB_*`), Redis (`REDIS_*`), MongoDB (`MONGODB_URI`), JWT, Cloudinary, Gmail SMTP (`EMAIL_USER`, `EMAIL_PASS` là **Mật khẩu ứng dụng** của Google), Gemini, CORS. Xem chú thích trong `backend/.env.example` |
| `frontend/.env.local` | `NEXT_PUBLIC_API_URL` (địa chỉ backend), `GEMINI_API_KEY` (chatbot dự phòng) |

Khi đưa lên server thật: bật HTTPS, đặt mật khẩu mạnh cho database và Redis, và nếu chạy sau reverse proxy thì khai báo IP proxy trong `security.trusted-proxies`. Xem [việc còn lại](docs/viec-con-lai.md).

Không commit các file `.env` và `.env.local`. Chỉ commit file `.env.example`.
