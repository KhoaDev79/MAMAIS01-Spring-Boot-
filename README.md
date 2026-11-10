# MAMAIS01 — Clothes Shop

Web bán quần áo gồm **frontend Next.js** và **backend Spring Boot**, dữ liệu lưu trên MongoDB Atlas.

## Cấu trúc thư mục

```
MAMAIS01/
├── frontend/                 # Next.js 16 + React 19 + Tailwind 4
│   ├── src/
│   │   ├── app/              # Các trang (App Router) + API route chatbot
│   │   ├── components/       # Component dùng chung (layout, ui, admin, pages)
│   │   ├── api/              # Hàm gọi backend (axios)
│   │   ├── hooks/            # Custom hooks
│   │   ├── store/            # State toàn cục (zustand)
│   │   ├── lib/, utils/      # Hằng số, hàm tiện ích
│   │   └── middleware.js
│   ├── public/               # Ảnh, icon tĩnh
│   ├── .env.example          # Mẫu biến môi trường frontend
│   └── package.json
│
├── backend/                  # Spring Boot 3.4 (Java 21) + MongoDB
│   ├── src/main/java/com/mamais01/backend/
│   │   ├── config/           # Security, CORS...
│   │   ├── controller/       # REST API
│   │   ├── security/         # JWT
│   │   └── ...
│   ├── src/main/resources/application.yml
│   ├── .env.example          # Mẫu biến môi trường backend
│   ├── Dockerfile
│   └── pom.xml
│
├── docs/                     # Tài liệu phân tích, thiết kế
├── docker-compose.yml        # Chạy backend bằng Docker
└── README.md
```

## Cài đặt lần đầu

```bash
cp backend/.env.example backend/.env          # rồi điền giá trị thật
cp frontend/.env.example frontend/.env.local  # rồi điền giá trị thật
cd frontend && npm install
```

## Chạy project

**1. Backend** (cổng 8080), chọn một trong hai cách:

```bash
# Cách A: Docker (khuyên dùng)
docker compose up -d --build
docker compose logs -f backend   # xem log
docker compose down              # tắt

# Cách B: chạy trực tiếp (cần Java 21)
cd backend && ./mvnw spring-boot:run
```

**2. Frontend** (cổng 3000):

```bash
cd frontend
npm run dev
```

Mở http://localhost:3000

## Chatbot AI (Gemini)

| Tính năng | Ghi chú |
|-----------|---------|
| Tìm sản phẩm, gợi ý bán chạy / mới nhất / theo giá | Thẻ sản phẩm có chọn size + "Thêm vào giỏ" ngay trong chat |
| Tư vấn size | Dựa trên bảng size (cm) của từng sản phẩm |
| Tra cứu đơn hàng | Đã đăng nhập: đơn của tôi. Chưa đăng nhập: mã đơn 8 ký tự + SĐT (`POST /api/orders/track`) |
| Kiểm tra mã giảm giá | Tính số tiền giảm theo giỏ hàng hiện tại |
| Biết giỏ hàng của khách | Nhắc còn thiếu bao nhiêu để được freeship |
| Chuyển nhân viên | Messenger / hotline / email |
| Chống spam, lưu lịch sử chat 24h | Giới hạn 10 tin/phút, 150 tin/ngày mỗi IP |

### Kiến trúc: Spring Boot + Spring AI 1.1 (Google Gemini)

```
Giao diện chat (Next.js) ──POST /api/chat (stream NDJSON)──▶ ChatController
                                                              │ rate limit, validate, lấy User từ JWT
                                                              ▼
                                                        ChatbotService ── ChatPromptBuilder (system prompt + policies.md + giỏ hàng)
                                                              │ ChatClient.stream() + tools + model dự phòng
                                                              ▼
                                                   Gemini ⇄ ShopTools (@Tool) ⇄ ProductService / CouponService / OrderService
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
| `backend/.env` | MongoDB, JWT, Cloudinary, Gmail SMTP, CORS |
| `frontend/.env.local` | `NEXT_PUBLIC_API_URL` (địa chỉ backend), `GEMINI_API_KEY` (chatbot) |

Không commit các file `.env` và `.env.local`. Chỉ commit file `.env.example`.
