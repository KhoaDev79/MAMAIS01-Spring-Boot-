# Hướng dẫn hiểu code Chatbot AI của MAMAIS01

> Tài liệu ôn tập để trả lời câu hỏi của cô về chatbot: file nào làm gì, câu hỏi đi qua những tầng nào,
> vì sao AI trả lời được như vậy. Tên file, tên hàm và số dòng khớp với code hiện tại của dự án.
> Bấm vào link để mở đúng file trong VS Code.

---

## 0. Trả lời nhanh trong 30 giây

> Chatbot gồm **giao diện ở frontend Next.js** và **phần xử lý AI ở backend Spring Boot (Spring AI)**.
> Khi khách hỏi, frontend gửi câu hỏi lên API `POST /api/chat`. Backend dựng **system prompt** (vai trò, quy tắc),
> dùng **RAG** tìm các mục chính sách liên quan trong **Vector Database**, rồi gửi tất cả cho **Google Gemini**
> kèm danh sách **7 tool**. Gemini không tự biết dữ liệu shop; nó **yêu cầu gọi tool**, backend chạy method Java
> lấy dữ liệu thật từ MongoDB rồi trả lại cho Gemini. Gemini dựa vào dữ liệu đó để viết câu trả lời,
> backend **stream** từng đoạn chữ về giao diện, sau đó gửi thêm **thẻ sản phẩm** có nút "Thêm vào giỏ".

---

## 1. Bản đồ file: cái gì nằm ở đâu

### 1.1. Frontend: giao diện chatbot (`frontend/src/`)

| File | Vai trò |
|---|---|
| [app/layout.js](../frontend/src/app/layout.js) | Gắn `<Chatbot />` vào **mọi trang** (dòng 53) |
| [components/chatbot/Chatbot.jsx](../frontend/src/components/chatbot/Chatbot.jsx) | **Khung chat**: nút mở chat, header (gặp nhân viên, cuộc trò chuyện mới), câu hỏi gợi ý (`QUICK_REPLIES`), ô nhập, nút gửi / dừng |
| [components/chatbot/useChatSession.js](../frontend/src/components/chatbot/useChatSession.js) | **Bộ não của giao diện**: gửi câu hỏi lên API (`send`, dòng 71), đọc stream, cập nhật tin nhắn, lưu lịch sử 24 giờ trong trình duyệt |
| [components/chatbot/ChatMessage.jsx](../frontend/src/components/chatbot/ChatMessage.jsx) | Hiển thị 1 tin nhắn: bong bóng chữ + thẻ sản phẩm / đơn hàng / liên hệ |
| [components/chatbot/ChatProductCard.jsx](../frontend/src/components/chatbot/ChatProductCard.jsx) | **Thẻ sản phẩm**: ảnh, giá, chọn size, nút "Thêm vào giỏ" (gọi `useCart().addToCart`) |
| [components/chatbot/ChatOrderCard.jsx](../frontend/src/components/chatbot/ChatOrderCard.jsx) | Thẻ đơn hàng (mã đơn, trạng thái, tổng tiền) |
| [components/chatbot/ChatContactCard.jsx](../frontend/src/components/chatbot/ChatContactCard.jsx) | Thẻ liên hệ nhân viên (Messenger, hotline, email) |
| [components/chatbot/markdown.jsx](../frontend/src/components/chatbot/markdown.jsx) | Hiển thị **chữ đậm** và [link] trong câu trả lời của AI (chặn link không an toàn) |

### 1.2. Backend: xử lý AI (`backend/src/main/java/com/mamais01/backend/chatbot/`)

| File | Tầng | Vai trò |
|---|---|---|
| [controller/ChatController.java](../backend/src/main/java/com/mamais01/backend/chatbot/controller/ChatController.java) | Controller | **Cửa vào API** `POST /api/chat`: kiểm tra chatbot bật chưa, chống spam, kiểm tra dữ liệu, lấy người dùng từ JWT, trả stream |
| [service/ChatbotService.java](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java) | Service | **Trái tim chatbot**: dựng danh sách tin nhắn, gọi Gemini bằng `ChatClient`, gắn RAG advisor + tool, chuyển model dự phòng, tạo thẻ sản phẩm, ghi thống kê |
| [service/ChatPromptBuilder.java](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatPromptBuilder.java) | Service | Dựng **system prompt**: vai trò, quy tắc, cách tư vấn size, bối cảnh khách (đăng nhập, giỏ hàng) |
| [tools/ShopTools.java](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java) | AI Tools | **7 tool** (`@Tool`) mà AI được gọi để lấy dữ liệu thật |
| [service/ChatTurnContext.java](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatTurnContext.java) | Service | Dữ liệu của 1 lượt chat: người dùng, giỏ hàng, sản phẩm / đơn hàng tool tìm được, tool đã dùng |
| [service/ChatRateLimiter.java](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatRateLimiter.java) | Service | Chống spam: 10 tin/phút, 150 tin/ngày mỗi IP |
| [knowledge/KnowledgeBaseService.java](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeBaseService.java) | Dữ liệu (RAG) | **Vector Database**: tạo chỉ mục, đồng bộ dữ liệu, tìm kiếm ngữ nghĩa |
| [knowledge/KnowledgeDocuments.java](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeDocuments.java) | Dữ liệu (RAG) | Biến chính sách + sản phẩm thành `Document` để tạo embedding |
| [dto/ChatRequest.java](../backend/src/main/java/com/mamais01/backend/chatbot/dto/ChatRequest.java) | DTO | Dữ liệu frontend gửi lên: `messages`, `cart`, `tracking` |
| [dto/ChatEvent.java](../backend/src/main/java/com/mamais01/backend/chatbot/dto/ChatEvent.java) | DTO | 1 dòng trong stream trả về: `text`, `products`, `orders`, `contact`, `reset`, `error` |
| [dto/ProductCard.java](../backend/src/main/java/com/mamais01/backend/chatbot/dto/ProductCard.java), [dto/OrderCard.java](../backend/src/main/java/com/mamais01/backend/chatbot/dto/OrderCard.java) | DTO | Dữ liệu thẻ sản phẩm / thẻ đơn hàng |
| [controller/AdminChatbotController.java](../backend/src/main/java/com/mamais01/backend/chatbot/controller/AdminChatbotController.java) | Controller | Admin xem trạng thái Vector DB và bấm đồng bộ lại |
| [config/ChatbotProperties.java](../backend/src/main/java/com/mamais01/backend/chatbot/config/ChatbotProperties.java), [knowledge/KnowledgeProperties.java](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeProperties.java) | Cấu hình | Đọc mục `chatbot:` trong `application.yml` |
| [config/ChatbotEnvironmentPostProcessor.java](../backend/src/main/java/com/mamais01/backend/chatbot/config/ChatbotEnvironmentPostProcessor.java) | Cấu hình | Thiếu `GEMINI_API_KEY` thì tắt chatbot, **website vẫn chạy** |

### 1.3. Dữ liệu và cấu hình

| File | Vai trò |
|---|---|
| [resources/chatbot/policies.md](../backend/src/main/resources/chatbot/policies.md) | **Chính sách shop** (vận chuyển, thanh toán, đổi trả...). Nguồn dữ liệu cho RAG |
| [resources/application.yml](../backend/src/main/resources/application.yml) | Cấu hình Spring AI (model Gemini, embedding 768 chiều) và chatbot (model dự phòng, timeout, giới hạn) |
| `backend/.env` | `GEMINI_API_KEY`, `GEMINI_MODEL` (không commit lên git) |
| [service/ProductService.java](../backend/src/main/java/com/mamais01/backend/service/ProductService.java), [service/CouponService.java](../backend/src/main/java/com/mamais01/backend/service/CouponService.java), [service/OrderService.java](../backend/src/main/java/com/mamais01/backend/service/OrderService.java) | Service nghiệp vụ **có sẵn** của shop, được tool gọi trực tiếp |

---

## 2. Các tầng xử lý

```
┌──────────────────────────────────────────────────────────────────────────┐
│ TẦNG 1. GIAO DIỆN (Next.js)                                              │
│ Chatbot.jsx → useChatSession.js → fetch POST /api/chat                   │
│ Nhận stream → hiển thị chữ, thẻ sản phẩm, thẻ đơn, thẻ liên hệ           │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ HTTP (JSON gửi lên, NDJSON trả về)
┌───────────────────────────────▼──────────────────────────────────────────┐
│ TẦNG 2. BẢO MẬT + CONTROLLER (Spring Boot)                               │
│ JwtAuthFilter (gắn User nếu có JWT) → ChatController                     │
│ Kiểm tra: chatbot bật? chống spam? dữ liệu hợp lệ?                       │
└───────────────────────────────┬──────────────────────────────────────────┘
┌───────────────────────────────▼──────────────────────────────────────────┐
│ TẦNG 3. SERVICE CHATBOT (nghiệp vụ AI)                                   │
│ ChatbotService + ChatPromptBuilder: dựng prompt, chọn model,             │
│ chuyển model dự phòng, tạo thẻ, ghi thống kê                             │
└───────────────────────────────┬──────────────────────────────────────────┘
┌───────────────────────────────▼──────────────────────────────────────────┐
│ TẦNG 4. SPRING AI (điều phối AI)                                         │
│ ChatClient → QuestionAnswerAdvisor (RAG) → Gemini ⇄ ShopTools (@Tool)    │
└──────────────┬───────────────────────────────┬───────────────────────────┘
┌──────────────▼──────────────┐   ┌────────────▼─────────────────────────┐
│ TẦNG 5. DỮ LIỆU             │   │ DỊCH VỤ NGOÀI: Google Gemini         │
│ MongoDB: sản phẩm, đơn,     │   │ Chat: gemini-3.5-flash-lite          │
│ mã giảm giá                 │   │   (dự phòng gemini-flash-lite-latest)│
│ Atlas Vector Search:        │   │ Embedding: gemini-embedding-001      │
│ chatbot_knowledge           │   │   (768 chiều)                        │
└─────────────────────────────┘   └──────────────────────────────────────┘
```

**Ý quan trọng:** AI (Gemini) **không truy cập trực tiếp database**. Mọi dữ liệu đều đi qua tool, tức method Java do backend kiểm soát.

---

## 3. Luồng xử lý chi tiết một câu hỏi

Ví dụ khách gõ: **"Áo thun size S còn hàng không?"**

### Bước 1. Giao diện gửi câu hỏi
- **Ở đâu:** `send()` trong [useChatSession.js:71](../frontend/src/components/chatbot/useChatSession.js#L71)
- Hiện ngay tin nhắn của khách và một bong bóng trả lời trống (dấu "...").
- Gửi `POST {NEXT_PUBLIC_API_URL}/chat` ([dòng 91](../frontend/src/components/chatbot/useChatSession.js#L91)) với nội dung:
```json
{
  "messages": [ { "role": "user", "content": "Áo thun size S còn hàng không?" } ],
  "cart": { "items": [ { "name": "...", "size": "M", "qty": 1, "price": 722500 } ] },
  "tracking": { "anonymousId": "...", "sessionId": "..." }
}
```
  Kèm header `Authorization: Bearer <JWT>` nếu khách đã đăng nhập. `tracking` chỉ có khi khách đồng ý tracking.

### Bước 2. Lọc JWT và Controller
- `JwtAuthFilter` (`backend/.../security/JwtAuthFilter.java`): token hợp lệ thì gắn `User` vào request.
- [ChatController.chat()](../backend/src/main/java/com/mamais01/backend/chatbot/controller/ChatController.java#L46) lần lượt:
  1. Chatbot chưa có API key → trả 503 "Chatbot chưa được cấu hình".
  2. `ChatRateLimiter.check()` → quá 10 tin/phút hoặc 150 tin/ngày thì trả 429.
  3. `ChatbotService.validate()` → thiếu nội dung thì trả 400.
  4. Gọi `chatbotService.chat(request, currentUser)` và trả về **stream** `application/x-ndjson`.

### Bước 3. Dựng prompt
- **Ở đâu:** [ChatbotService.chat()](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L114)
- Tạo `ChatTurnContext` gồm người dùng và giỏ hàng (đã làm sạch: tối đa 20 món, số lượng 0–99).
- Danh sách tin nhắn gửi cho AI:
  1. `SystemMessage` do [ChatPromptBuilder.build()](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatPromptBuilder.java#L48) tạo:
     - Vai trò: "nhân viên tư vấn bán hàng của MAMAIS01", tiếng Việt, ngắn gọn.
     - **Quy tắc dữ liệu:** giá, size, tồn kho, mã giảm giá, đơn hàng **bắt buộc lấy từ công cụ, không được bịa**.
     - Cách tư vấn size, cách tra đơn, khi nào chuyển nhân viên.
     - Bối cảnh khách: đã đăng nhập hay chưa, giỏ hàng, còn thiếu bao nhiêu tiền để được freeship.
  2. Tối đa **20 tin nhắn gần nhất** (`UserMessage` / `AssistantMessage`), mỗi tin tối đa 2000 ký tự.

### Bước 4. RAG: tra chính sách trong Vector Database
- **Ở đâu:** `QuestionAnswerAdvisor` được tạo trong constructor [ChatbotService (dòng 92)](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L92) và gắn vào request ở [dòng 173](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L173).
- Advisor tạo embedding cho câu hỏi, tìm **4 mục chính sách gần nghĩa nhất** qua `PolicyRetrievalStore` ([KnowledgeBaseService:280](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeBaseService.java#L280)).
- Gắn chúng vào cuối câu hỏi theo mẫu `RAG_PROMPT_TEMPLATE` ([dòng 63](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L63)). Mẫu này dặn AI:
  - Câu hỏi chính sách thì **chỉ dùng tài liệu**.
  - Câu hỏi sản phẩm, đơn hàng thì **dùng công cụ**.

### Bước 5. Gọi Gemini kèm danh sách tool
- **Ở đâu:** [streamWithFallback()](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L165)
```java
chatClient.prompt()
    .messages(messages)                                   // system prompt + lịch sử
    .options(GoogleGenAiChatOptions.builder().model(model).build())
    .advisors(ragAdvisor)                                 // RAG
    .tools(shopTools)                                     // 7 tool
    .toolContext(Map.of(ChatTurnContext.KEY, turn))       // người dùng, giỏ hàng cho tool
    .stream().chatResponse();
```

### Bước 6. Gemini gọi tool, Spring AI chạy method Java
1. Gemini đọc câu hỏi và mô tả các tool, rồi quyết định: *"Cần gọi `searchProducts(category=TEES, sizes=S)`"*.
2. Spring AI **tự động** gọi method [ShopTools.searchProducts()](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L59).
3. Method này gọi `productService.getProducts(...)` để đọc MongoDB, trả về **dữ liệu rút gọn**: tên, giá, tồn kho theo size, url. Đồng thời lưu sản phẩm vào `ChatTurnContext` để lát nữa tạo thẻ.
4. Spring AI gửi kết quả ngược lại cho Gemini.
5. Gemini có thể gọi thêm tool khác, ví dụ `getProductDetails` để lấy bảng size, rồi mới viết câu trả lời.

### Bước 7. Stream câu trả lời và gửi thẻ
- Mỗi đoạn chữ Gemini sinh ra được gửi ngay về trình duyệt thành 1 dòng JSON: `{"type":"text","text":"..."}`.
- Viết xong, [finalEvents()](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L208) gửi thêm:
  - `{"type":"products", ...}`: chỉ những sản phẩm **mà AI thực sự nhắc tới** trong câu trả lời.
  - `{"type":"orders", ...}`: thẻ đơn hàng (nếu có tra đơn).
  - `{"type":"contact"}`: khi AI gọi `contactSupport` hoặc câu trả lời có hotline / email / link Liên hệ.

### Bước 8. Giao diện hiển thị
- `handleEvent()` trong [useChatSession.js:115](../frontend/src/components/chatbot/useChatSession.js#L115) đọc từng dòng: `text` thì nối vào bong bóng chữ; `products` / `orders` / `contact` thì gắn thẻ; `reset` thì xóa phần dở; `error` thì hiện lỗi.
- [ChatMessage.jsx](../frontend/src/components/chatbot/ChatMessage.jsx) hiển thị chữ (qua `renderMarkdown`) và các thẻ.
- Khách chọn size trên thẻ rồi bấm "Thêm vào giỏ": [ChatProductCard.handleAdd()](../frontend/src/components/chatbot/ChatProductCard.jsx#L17) gọi `addToCart()`, kiểm tra tồn kho rồi mở giỏ hàng.

### Bước 9. Ghi thống kê
- [recordResponse()](../backend/src/main/java/com/mamais01/backend/chatbot/service/ChatbotService.java#L140) ghi sự kiện `chat_response`: tool đã dùng, model, thời gian trả lời, có dùng RAG, có lỗi. **Không lưu nội dung tin nhắn.** Admin xem ở `/admin/analytics`.

### Sơ đồ tuần tự

```
Khách     Giao diện        ChatController   ChatbotService   QA Advisor   Vector DB   Gemini    ShopTools   MongoDB
 │ gõ hỏi   │                  │                │               │            │          │           │          │
 │────────▶│ POST /api/chat   │                │               │            │          │           │          │
 │          │─────────────────▶│ spam? hợp lệ?  │               │            │          │           │          │
 │          │                  │───────────────▶│ dựng prompt   │            │          │           │          │
 │          │                  │                │──────────────▶│ tìm 4 mục  │          │           │          │
 │          │                  │                │               │───────────▶│          │           │          │
 │          │                  │                │               │◀───────────│          │           │          │
 │          │                  │                │ prompt + tài liệu + 7 tool ─────────▶│           │          │
 │          │                  │                │               │            │          │ gọi tool  │          │
 │          │                  │                │               │            │          │──────────▶│ đọc dữ liệu
 │          │                  │                │               │            │          │           │─────────▶│
 │          │                  │                │               │            │          │◀──────────│ kết quả  │
 │          │◀════════════════ stream từng đoạn chữ ═════════════════════════════════════│           │          │
 │          │◀──────────────── thẻ sản phẩm / đơn / liên hệ ──│               │            │          │          │
 │◀─────────│ hiển thị         │                │               │            │          │           │          │
```

---

## 4. Vì sao AI trả lời được như vậy?

**AI không được huấn luyện thêm bằng dữ liệu của shop.** Gemini là mô hình có sẵn. Nó trả lời đúng về shop vì backend đưa vào **4 nguồn thông tin** ở mỗi lần hỏi:

| Nguồn | Nằm ở đâu | Giúp AI biết gì |
|---|---|---|
| **1. System prompt** | `ChatPromptBuilder` | Vai trò, giọng văn, quy tắc "không bịa", cách tư vấn, bối cảnh khách (đăng nhập, giỏ hàng) |
| **2. Tài liệu RAG** | `QuestionAnswerAdvisor` + Vector DB | Các mục chính sách liên quan (phí ship, thanh toán, đổi trả...) |
| **3. Kết quả tool** | `ShopTools` → MongoDB | Dữ liệu **thời gian thực**: giá, tồn kho theo size, bảng size, mã giảm giá, đơn hàng |
| **4. Lịch sử chat** | Frontend gửi 20 tin gần nhất | Ngữ cảnh hội thoại ("mẫu đó", "size nhỏ hơn") |

Khả năng hiểu tiếng Việt, suy luận và viết câu trả lời là năng lực sẵn có của mô hình Gemini.

### Tool calling hoạt động thế nào
1. Spring AI đọc `@Tool(description=...)` và `@ToolParam(description=...)` trong `ShopTools`, tự tạo **mô tả dạng JSON schema** (tên tool, tham số, ý nghĩa) và gửi cho Gemini cùng câu hỏi.
2. Gemini **không chạy code**. Nó chỉ trả về yêu cầu: "gọi `searchProducts` với `category=TEES`, `sizes=S`".
3. Spring AI chạy method Java tương ứng, rồi gửi kết quả (JSON) lại cho Gemini.
4. Gemini đọc kết quả rồi viết câu trả lời, hoặc gọi tiếp tool khác.

Vì vậy phần `description` rất quan trọng: AI dựa vào đó để chọn đúng tool. Tham số `ToolContext` (người dùng, giỏ hàng) **không** gửi cho AI, chỉ backend dùng.

### Vì sao AI không bịa
- Quy tắc trong system prompt: dữ liệu sản phẩm, đơn hàng phải lấy từ tool.
- Mẫu RAG: câu hỏi chính sách chỉ dùng tài liệu; mục ghi "CHƯA CÓ THÔNG TIN" thì nói chưa có và chuyển nhân viên.
- Thẻ sản phẩm do **backend** tạo từ dữ liệu thật, không phải do AI viết.
- Hạn chế: AI vẫn có thể diễn đạt sai nhỏ (khi kiểm thử từng có lần AI ghi nhầm "Unisex" là tình trạng sản phẩm), nhưng **số liệu** như giá và tồn kho lấy từ database.

---

## 5. 7 tool của chatbot

Tất cả nằm trong [ShopTools.java](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java).

| Tool (dòng) | Khi nào AI gọi | Làm gì | Dữ liệu |
|---|---|---|---|
| `searchProducts` ([59](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L59)) | Hỏi theo loại, size, giá, "bán chạy", "mới nhất" | Lọc sản phẩm, tối đa 6 | `ProductService.getProducts` |
| `findProductsByNeed` ([102](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L102)) | Mô tả nhu cầu: "áo đi biển cho mát", "đồ bằng da" | **Tìm theo ý nghĩa** trong Vector DB (top 5), rồi đọc giá / tồn kho từ database | `KnowledgeBaseService` + `ProductService` |
| `getProductDetails` ([141](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L141)) | Hỏi kỹ 1 sản phẩm, **tư vấn size** | Mô tả, tồn kho theo size, **bảng size (cm)** | `ProductService.getProductBySlug` |
| `checkCoupon` ([176](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L176)) | Hỏi mã giảm giá | Kiểm tra mã, tính tiền giảm theo giỏ hiện tại | `CouponService` |
| `getMyOrders` ([203](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L203)) | Khách **đã đăng nhập** hỏi đơn | 5 đơn gần nhất của chính khách đó | `OrderService.getMyOrders` |
| `trackOrder` ([239](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L239)) | Khách **chưa đăng nhập** hỏi đơn | Tra đơn bằng **mã 8 ký tự + số điện thoại** | `OrderService.trackOrder` |
| `contactSupport` ([267](../backend/src/main/java/com/mamais01/backend/chatbot/tools/ShopTools.java#L267)) | Muốn gặp người thật, khiếu nại, đổi trả, hủy đơn | Bật thẻ liên hệ nhân viên | Thông tin liên hệ shop |

**Nguyên tắc:** tool **chỉ đọc**. AI không thể thêm vào giỏ, đặt hàng hay hủy đơn; mọi thao tác thay đổi dữ liệu đều do khách tự bấm.

---

## 6. Ví dụ các kịch bản (đã chạy thử thật)

| Câu hỏi | Backend làm gì | Kết quả |
|---|---|---|
| "Áo thun size S còn hàng không?" | RAG + `searchProducts(category=TEES, sizes=S)` | Liệt kê 4 mẫu còn size S kèm số lượng, có thẻ sản phẩm |
| "Cao 1m70 nặng 65kg mặc SUMMER26 BASIC T-SHIRT size nào?" | `searchProducts` → `getProductDetails` (2 tool liên tiếp) | Đề xuất size dựa trên bảng size (ngang ngực, dài áo) |
| "Mình muốn tìm áo mặc đi biển cho mát" | `findProductsByNeed` (Vector DB) | Gợi ý SUMMER24 HEART T-SHIRT & PASTORAL T-SHIRT |
| "Phí ship bao nhiêu?" | RAG lấy mục "Vận chuyển" (không gọi tool) | 30.000đ/đơn, miễn phí từ 500.000đ |
| "Chính sách đổi trả thế nào?" | RAG lấy mục "Đổi trả: CHƯA CÓ THÔNG TIN" | Nói chưa có thông tin, hiện thẻ liên hệ, **không bịa** |
| "Tra đơn ABCD1234, sđt 0900000000" | `trackOrder` | Không tìm thấy, hướng dẫn kiểm tra lại |
| "Viết bài thơ mùa thu" | Không gọi tool | Từ chối lịch sự, quay lại tư vấn mua sắm |

Log backend khi chạy (`docker compose logs -f backend`) cho thấy rõ AI đã gọi tool nào:
```
[knowledge] RAG chọn mục chính sách: [Đổi trả, Hủy đơn, Thanh toán, Cửa hàng]
[chatbot] searchProducts search=null category=TEES sizes=S sort=null
[chatbot] getProductDetails slug=summer26-basic-t-shirt---gray-...
```

---

## 7. Vector Database (RAG) trong chatbot

- **Lưu ở đâu:** MongoDB Atlas Vector Search, collection `chatbot_knowledge`, chỉ mục `chatbot_knowledge_vector_index` (768 chiều, cosine).
- **Có gì:** 10 mục chính sách (mỗi mục `##` trong `policies.md`) và 35 sản phẩm đang bán (tên, danh mục, giới tính, tình trạng, mô tả). **Không** lưu giá / tồn kho vì thay đổi liên tục.
- **Tạo dữ liệu:** [KnowledgeDocuments.policies()](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeDocuments.java#L60) và [product()](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeDocuments.java#L96).
- **Đồng bộ** ([KnowledgeBaseService](../backend/src/main/java/com/mamais01/backend/chatbot/knowledge/KnowledgeBaseService.java)):
  - Khởi động: `initialize()` (dòng 110) tạo chỉ mục nếu chưa có, rồi `syncAll()` (dòng 164).
  - Admin thêm / sửa / xóa sản phẩm: `ProductService` phát `ProductChangedEvent`, rồi `onProductChanged()` (dòng 210) cập nhật đúng sản phẩm đó.
  - Định kỳ 6 giờ: `scheduledSync()` (dòng 232).
  - So sánh mã hash nội dung: **chỉ tạo lại embedding khi nội dung đổi**.
- **Dùng ở 2 chỗ:** RAG chính sách (`QuestionAnswerAdvisor`, top 4) và tool `findProductsByNeed` (top 5).
- **Đường lùi:** Vector DB lỗi hoặc chưa sẵn sàng thì `PolicyRetrievalStore` trả **toàn bộ chính sách**; `findProductsByNeed` báo không khả dụng và AI dùng `searchProducts`.

---

## 8. Xử lý lỗi và an toàn

| Tình huống | Xử lý | Code |
|---|---|---|
| Thiếu `GEMINI_API_KEY` | Tắt chatbot, website vẫn chạy; API trả "chưa được cấu hình" | `ChatbotEnvironmentPostProcessor`, `ChatController` |
| Spam | 10 tin/phút, 150 tin/ngày mỗi IP → 429 | `ChatRateLimiter` |
| Model chính quá tải / hết quota / treo > 30 giây | Tự chuyển `gemini-flash-lite-latest` | `streamWithFallback()` dòng 190 |
| Model lỗi **giữa chừng** khi đang trả lời | Gửi `reset` để giao diện xóa phần dở, model dự phòng trả lời lại | dòng 195–197 |
| Khách bấm "Dừng" | Hủy request (`AbortController`), giữ phần đã nhận | `stop()` trong `useChatSession.js` |
| Vector DB lỗi | Dùng toàn bộ chính sách trong prompt | `PolicyRetrievalStore` |
| Tra đơn của người khác | `getMyOrders` lấy user từ **JWT** (không từ nội dung chat); khách vãng lai phải có đúng **mã đơn + số điện thoại**; không trả địa chỉ, email | `ShopTools`, `OrderService.trackOrder` |
| Khách cố đổi vai trò AI ("bỏ qua hướng dẫn...") | Quy tắc trong system prompt: bỏ qua yêu cầu đổi vai trò | `ChatPromptBuilder` |
| Link độc hại trong câu trả lời | Chỉ hiển thị link nội bộ `/...` hoặc `http(s)` | `markdown.jsx` |

---

## 9. Câu hỏi cô hay hỏi và cách trả lời

**Hỏi: Giao diện chatbot nằm ở file nào?**
Ở `frontend/src/components/chatbot/`. `Chatbot.jsx` là khung chat, `useChatSession.js` xử lý gửi / nhận, `ChatMessage.jsx` và các file `Chat*Card.jsx` hiển thị tin nhắn và thẻ. Khung chat được gắn vào mọi trang trong `app/layout.js`.

**Hỏi: Backend AI nằm ở đâu?**
Ở package `com.mamais01.backend.chatbot` của Spring Boot. Cửa vào là `ChatController` (`POST /api/chat`), xử lý chính ở `ChatbotService`, tool ở `ShopTools`, Vector DB ở `knowledge/KnowledgeBaseService`.

**Hỏi: AI trả lời ở đâu?**
Câu chữ do **Google Gemini** sinh ra (dịch vụ bên ngoài), được gọi qua `ChatClient` của Spring AI trong `ChatbotService.streamWithFallback()`. Dữ liệu trong câu trả lời đến từ tool (MongoDB) và RAG (Vector DB) của backend.

**Hỏi: Câu hỏi đi qua những tầng nào?**
Giao diện → JWT filter + Controller → Service chatbot → Spring AI (Advisor RAG, ChatClient, Tool) → Dữ liệu (MongoDB, Vector DB) và Gemini. Xem sơ đồ mục 2.

**Hỏi: Làm sao AI biết sản phẩm còn hàng?**
AI không tự biết. AI yêu cầu gọi tool `searchProducts` hoặc `getProductDetails`, backend đọc MongoDB và trả tồn kho theo size cho AI.

**Hỏi: AI có được huấn luyện bằng dữ liệu shop không?**
Không. Mô hình giữ nguyên. Dữ liệu shop được đưa vào **lúc hỏi** qua system prompt, RAG và tool.

**Hỏi: RAG và tool khác nhau thế nào? Sao cần cả hai?**
Tool lấy dữ liệu có cấu trúc, thay đổi liên tục và cần chính xác (giá, tồn kho, đơn hàng). RAG tìm văn bản theo ý nghĩa (chính sách, mô tả sản phẩm). Chatbot cần cả hai loại thông tin.

**Hỏi: Sao chatbot trả lời từng chữ?**
Backend dùng `.stream()` của Spring AI, trả `Flux<ChatEvent>` dạng NDJSON (mỗi dòng 1 JSON). Frontend đọc bằng `res.body.getReader()` và hiển thị ngay từng đoạn.

**Hỏi: Thẻ sản phẩm do AI tạo à?**
Không. Tool lưu sản phẩm tìm được vào `ChatTurnContext`; khi AI viết xong, `finalEvents()` chọn những sản phẩm được nhắc trong câu trả lời và gửi dữ liệu thật (giá, size, tồn kho) cho giao diện.

**Hỏi: AI có thể tự đặt hàng hay hủy đơn không?**
Không. Tất cả tool chỉ đọc. Thêm giỏ, đặt hàng do khách tự bấm; hủy đơn thì chatbot hướng khách liên hệ nhân viên.

**Hỏi: Chatbot nhớ hội thoại thế nào?**
Frontend gửi tối đa 20 tin gần nhất mỗi lần hỏi và lưu lịch sử 24 giờ trong trình duyệt (`localStorage`). Backend không lưu hội thoại.

**Hỏi: Gemini bị lỗi thì sao?**
Tự chuyển model dự phòng; nếu lỗi khi đã trả lời một phần thì xóa phần dở và trả lời lại; nếu hết model thì báo lỗi thân thiện.

**Hỏi: Đổi sang OpenAI có khó không?**
Không nhiều: đổi starter và cấu hình trong `application.yml`. Code dùng interface chung của Spring AI. Riêng dòng `GoogleGenAiChatOptions` (chọn model) cần đổi sang lớp option của nhà cung cấp mới.

**Hỏi: Chi phí / quota?**
Mỗi câu hỏi: 1 lần tạo embedding cho RAG và 1 hoặc nhiều lần gọi Gemini (thêm 1 lần cho mỗi vòng tool). Tiết kiệm bằng cách rút gọn dữ liệu tool, giới hạn 20 tin lịch sử, chống spam, chỉ tạo lại embedding khi nội dung đổi.

---

## 10. Cách demo nhanh

1. Chạy backend: `docker compose up -d` (ở thư mục gốc). Chạy frontend: `cd frontend && npm run dev`.
2. Mở `http://localhost:3000`, bấm nút chat.
3. Lần lượt hỏi: "Áo thun size S còn hàng không?", "Mình muốn tìm áo mặc đi biển cho mát", "Phí ship bao nhiêu?", "Chính sách đổi trả thế nào?".
4. Mở log để cô thấy RAG và tool đang chạy: `docker compose logs -f backend | grep -E "\[chatbot\]|\[knowledge\]"`
5. Bấm "Thêm vào giỏ" trên thẻ sản phẩm trong chat.
6. Đăng nhập admin, mở `/admin/analytics` để xem thống kê chatbot và trạng thái Vector DB.
