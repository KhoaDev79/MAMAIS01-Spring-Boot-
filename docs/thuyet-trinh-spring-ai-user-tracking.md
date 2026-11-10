# Nội dung thuyết trình: Spring AI – Vector Database và User Tracking. Áp dụng vào website MAMAIS01

> Tài liệu nguồn để đưa vào NotebookLM (hoặc công cụ AI khác) tạo slide.
> - Phần 1 (lý thuyết): kiến thức chung, chọn lọc những yếu tố trọng tâm nhất của 2 nội dung được giao.
> - Phần 2 (áp dụng): mọi thông số, tên lớp, ví dụ và kết quả đều lấy từ mã nguồn và các lần chạy thử thật
>   của dự án MAMAIS01. Không có số liệu giả định.

---

## PROMPT (dán vào NotebookLM khi yêu cầu tạo slide)

```
Hãy tạo bộ slide thuyết trình bằng tiếng Việt gồm 18 slide, dựa DUY NHẤT vào tài liệu nguồn
"thuyet-trinh-spring-ai-user-tracking.md". Yêu cầu:

1. Bám đúng phần "DÀN Ý SLIDE": giữ thứ tự, tiêu đề, ý chính và các bảng của từng slide.
2. Trọng tâm là PHẦN 1 (slide 3-12): tìm hiểu Spring AI – Vector Database (backend Spring Boot)
   và cơ chế User tracking trên UI (frontend). Mỗi slide nêu rõ "Ý chính" ở đầu slide.
3. Mỗi slide tối đa 6 ý ngắn; ưu tiên sơ đồ, bảng, quy trình có mũi tên theo "Hình minh họa gợi ý".
   Đoạn code chỉ giữ vài dòng quan trọng nhất.
4. KHÔNG thêm số liệu, phiên bản, tên công cụ, tính năng hay kết quả không có trong tài liệu.
5. PHẦN 2 (slide 13-17) là những gì nhóm ĐÃ TRIỂN KHAI trong dự án: ghi đúng tên lớp, API, cấu hình.
6. Đưa "Ghi chú thuyết trình" của từng slide vào speaker notes.
7. Phong cách: tối giản, nền sáng, chữ đen, một màu nhấn (cam đỏ), hợp website thời trang.
8. Slide 18 "Hỏi & đáp": đưa "PHỤ LỤC A" vào speaker notes.
```

---

## THÔNG TIN CHUNG

- **Đề tài nhóm:** Website bán quần áo MAMAIS01 có chatbot AI tư vấn bán hàng.
- **Yêu cầu của cô:**
  1. Tìm hiểu 2 nội dung: (a) **Spring AI – Vector Databases**: backend trong project Spring Boot; (b) **Front-end: cơ chế User tracking trên UI** của hệ thống.
  2. Áp dụng vào đề tài nhóm; trình bày cấu trúc backend chatbot và luồng xử lý câu hỏi.
- **Công nghệ dự án (đã kiểm chứng trong mã nguồn):** Next.js 16.2.10, React 19.2.4; Spring Boot 3.5.15, Java 21, **Spring AI 1.1.8**; MongoDB Atlas (+ Atlas Vector Search); Google Gemini: chat `gemini-3.5-flash-lite` (dự phòng `gemini-flash-lite-latest`), embedding `gemini-embedding-001` (768 chiều); Docker.

---

## DÀN Ý SLIDE

### Slide 1. Tiêu đề
**Tiêu đề:** Spring AI – Vector Database và User Tracking
**Phụ đề:** Tìm hiểu và áp dụng vào website thời trang MAMAIS01
**Dòng nhỏ:** Spring Boot 3.5 · Spring AI 1.1.8 · MongoDB Atlas Vector Search · Google Gemini · Next.js 16
**Ghi chú thuyết trình:** Giới thiệu nhóm và 2 phần: tìm hiểu lý thuyết, áp dụng vào dự án.

---

### Slide 2. Nội dung trình bày
- **Phần 1A. Spring AI – Vector Database (backend):** Spring AI và cách tích hợp; Embedding và tìm kiếm tương đồng; Vector Database và `VectorStore`; ETL pipeline và RAG; khi nào dùng RAG, khi nào dùng Tool calling.
- **Phần 1B. User tracking trên UI (frontend):** mục đích và chỉ số; định danh người dùng; thu thập sự kiện; gửi và xử lý dữ liệu; công cụ, quyền riêng tư, hạn chế.
- **Phần 2. Áp dụng vào MAMAIS01:** kiến trúc; luồng xử lý chatbot; RAG trong dự án; User tracking trong dự án; kết quả.

**Hình minh họa gợi ý:** 3 cột thẻ có icon (database, con trỏ chuột, giỏ hàng).

---

## PHẦN 1A. SPRING AI – VECTOR DATABASE (BACKEND SPRING BOOT)

### Slide 3. Spring AI: tích hợp AI vào Spring Boot
**Ý chính:** Spring AI cho ứng dụng Spring Boot gọi mô hình AI qua một API thống nhất; đổi nhà cung cấp chủ yếu bằng cấu hình.

- **Các thành phần trọng tâm:**
  - `ChatClient` / `ChatModel`: gửi prompt, nhận câu trả lời (gọi một lần hoặc stream).
  - `EmbeddingModel`: biến văn bản thành vector.
  - `VectorStore`: lưu và tìm kiếm vector (API chung cho nhiều Vector Database).
  - **Tool calling** (`@Tool`): cho AI gọi method Java để lấy dữ liệu thật.
  - **Advisor**: xử lý chèn trước/sau khi gọi AI (RAG, bộ nhớ hội thoại).
- **Tích hợp vào Spring Boot (3 bước):**
  1. Thêm **BOM** `spring-ai-bom` để quản lý phiên bản.
  2. Thêm **starter** của mô hình AI và của Vector Database (`spring-ai-starter-model-...`, `spring-ai-starter-vector-store-...`).
  3. Khai báo cấu hình trong `application.yml` (API key, tên model, số chiều...). **Auto-configuration** tự tạo các bean `ChatModel`, `EmbeddingModel`, `VectorStore`, `ChatClient.Builder`.

```yaml
# Trích application.yml của MAMAIS01 (viết gộp khóa cho gọn)
spring.ai.google.genai:
  api-key: ${GEMINI_API_KEY}
  chat.options.model: ${GEMINI_MODEL}
  embedding.text.options:
    model: gemini-embedding-001
    dimensions: 768
```

**Hình minh họa gợi ý:** `Ứng dụng Spring Boot → ChatClient / EmbeddingModel / VectorStore → [Gemini | OpenAI | Ollama ...] / [MongoDB Atlas | pgvector | Redis ...]`.
**Ghi chú thuyết trình:** Lợi ích lớn nhất là viết code theo interface chung của Spring, không phụ thuộc SDK riêng của từng nhà cung cấp.

---

### Slide 4. Embedding và tìm kiếm tương đồng
**Ý chính:** Vector Database tìm theo **ý nghĩa** chứ không theo từ khóa, nhờ embedding và độ đo khoảng cách.

- **Embedding:** một đoạn văn bản thành một vector số có cố định **N chiều** (ví dụ 768, 1536, 3072). Văn bản gần nghĩa thì vector gần nhau.
- **Độ đo tương đồng:**
  - **Cosine similarity:** so góc giữa 2 vector, phổ biến nhất cho văn bản.
  - **Dot product** (tích vô hướng) và **Euclidean** (khoảng cách thẳng).
- **Tìm kiếm:**
  - **kNN chính xác:** so với mọi vector, chậm khi dữ liệu lớn.
  - **ANN (gần đúng)**, ví dụ chỉ mục **HNSW**: nhanh, độ chính xác đủ dùng. Hầu hết Vector Database dùng cách này.
- **Quy tắc quan trọng:** dữ liệu và câu hỏi **phải dùng cùng một model embedding và cùng số chiều**.
- **Ví dụ đo thật** (`gemini-embedding-001`, 768 chiều), độ tương đồng cosine với "áo mặc đi biển cho mát":

| Văn bản | Cosine |
|---|---|
| Áo thun cotton mỏng nhẹ, thoáng khí, phù hợp mùa hè | **0,717** |
| Hoodie nỉ dày giữ ấm mùa đông | 0,631 |
| Phí vận chuyển 30.000đ/đơn, miễn phí cho đơn từ 500.000đ | 0,593 |

**Hình minh họa gợi ý:** mặt phẳng 2D có các chấm gần/xa + bảng điểm trên.
**Ghi chú thuyết trình:** Tìm từ khóa "đi biển" sẽ không ra "áo thun thoáng khí"; tìm theo vector thì ra.

---

### Slide 5. Vector Database và `VectorStore` trong Spring AI
**Ý chính:** Vector Database lưu "nội dung + metadata + vector"; Spring AI dùng một interface `VectorStore` cho mọi loại Vector DB.

- **Một bản ghi (`Document`):** `id`, nội dung văn bản, **metadata** (loại, nguồn, tiêu đề...), vector embedding.
- **API chính của `VectorStore`:**
  - `add(List<Document>)`: tự tạo embedding rồi lưu.
  - `similaritySearch(SearchRequest)`: tìm các document gần nhất.
  - `delete(ids)` / `delete(filterExpression)`: xóa.
- **`SearchRequest`:**
  - `query`: câu cần tìm.
  - `topK`: số kết quả.
  - `similarityThreshold`: điểm tối thiểu.
  - `filterExpression`: lọc theo metadata, cú pháp chung cho mọi Vector DB, ví dụ `type == 'product'`.

```java
List<Document> docs = vectorStore.similaritySearch(SearchRequest.builder()
        .query("áo mặc đi biển cho mát").topK(5)
        .filterExpression("type == 'product'").build());
```

| Vector Database (Spring AI hỗ trợ) | Đặc điểm |
|---|---|
| **MongoDB Atlas Vector Search** | Vector nằm chung CSDL tài liệu MongoDB, chỉ mục ANN, lọc metadata |
| PostgreSQL + pgvector | Thêm vector vào CSDL quan hệ quen thuộc |
| Redis | Bộ nhớ trong, rất nhanh |
| Chroma, Qdrant, Milvus, Weaviate | Vector Database chuyên dụng |
| Pinecone | Dịch vụ cloud được quản lý |
| `SimpleVectorStore` | Lưu trong bộ nhớ ứng dụng, dùng để thử nghiệm |

**Ghi chú thuyết trình:** Nhóm chọn **MongoDB Atlas Vector Search** vì dự án đã dùng MongoDB Atlas: không cần thêm hệ CSDL mới.

---

### Slide 6. ETL pipeline và RAG trong Spring AI
**Ý chính:** RAG gồm 2 giai đoạn: nạp tri thức vào Vector DB (ETL) và tra cứu khi trả lời.

**Giai đoạn 1. Nạp dữ liệu (ETL):**
`DocumentReader` (đọc văn bản, Markdown, PDF, JSON...) → `DocumentTransformer` (chia đoạn bằng `TokenTextSplitter`, làm giàu metadata) → `DocumentWriter` (`VectorStore.add`).
- **Chia đoạn (chunking):** đoạn quá dài thì kết quả kém chính xác, đoạn quá ngắn thì thiếu ngữ cảnh. Nên chia theo ý / mục.

**Giai đoạn 2. Truy vấn (RAG):**
Câu hỏi → embedding → `similaritySearch` top-K → ghép các đoạn tìm được vào prompt → LLM trả lời dựa trên đó.

**Hai advisor RAG của Spring AI:**

| Advisor | Đặc điểm |
|---|---|
| `QuestionAnswerAdvisor` | Đơn giản: tìm top-K rồi gắn vào câu hỏi theo một mẫu prompt (có thể tự viết mẫu) |
| `RetrievalAugmentationAdvisor` | RAG nâng cao: viết lại / dịch / mở rộng câu hỏi trước khi tìm, tùy biến từng bước |

**Hình minh họa gợi ý:** 2 hàng quy trình có mũi tên, cùng trỏ vào khối "Vector Database".
**Ghi chú thuyết trình:** Spring AI có sẵn advisor nên không phải tự viết bước tìm kiếm và ghép prompt.

---

### Slide 7. RAG hay Tool calling? Những điểm cần lưu ý
**Ý chính:** Vector Database không thay thế database nghiệp vụ; chatbot tốt kết hợp **RAG** và **Tool calling**.

| Tiêu chí | Tool calling | RAG (Vector Database) |
|---|---|---|
| Dữ liệu phù hợp | Có cấu trúc, thay đổi liên tục, cần chính xác | Văn bản tự do, tìm theo ý nghĩa |
| Cách hoạt động | AI gọi method / API, nhận kết quả chính xác | Tìm đoạn văn gần nghĩa, đưa vào prompt |
| Ví dụ (shop thời trang) | Giá, tồn kho theo size, đơn hàng, mã giảm giá | Chính sách, FAQ, mô tả sản phẩm |

**Lưu ý khi dùng Vector Database:**
- **Đồng bộ dữ liệu:** dữ liệu gốc đổi thì phải cập nhật embedding.
- **Chi phí:** mỗi lần tạo embedding là một lần gọi API. Chỉ tạo lại khi nội dung đổi.
- **Không đưa dữ liệu hay đổi** (giá, tồn kho) vào embedding: đọc trực tiếp từ database.
- **Có đường lùi** khi Vector DB lỗi, để hệ thống vẫn trả lời được.

---

## PHẦN 1B. CƠ CHẾ USER TRACKING TRÊN UI (FRONTEND)

### Slide 8. User tracking: mục đích và chỉ số
**Ý chính:** User tracking ghi lại hành vi người dùng trên giao diện để hiểu khách và cải thiện bán hàng.

- **Ghi lại gì:** xem trang, xem sản phẩm, tìm kiếm, click, thêm vào giỏ, thanh toán, mở chat...
- **Dùng để làm gì:** tìm bước khách bỏ đi; biết sản phẩm / từ khóa được quan tâm; đo hiệu quả tính năng mới (ví dụ chatbot); cá nhân hóa, gợi ý sản phẩm.
- **Chỉ số trọng tâm:**

| Chỉ số | Ý nghĩa |
|---|---|
| Visitors / Sessions / Page views | Số khách, số phiên, số lượt xem trang |
| **Funnel (phễu chuyển đổi)** | Tỷ lệ đi tiếp qua từng bước: xem sản phẩm → thêm vào giỏ → thanh toán → đặt hàng |
| **Conversion rate** | Tỷ lệ phiên dẫn tới mua hàng |
| Bounce / Engagement rate | Tỷ lệ phiên rời đi ngay / có tương tác |
| Retention | Tỷ lệ khách quay lại |

**Hình minh họa gợi ý:** phễu 4 tầng thu hẹp dần (minh họa, không ghi số).

---

### Slide 9. Định danh người dùng
**Ý chính:** Tracking cần biết "ai làm gì, trong phiên nào" mà không cần khách đăng nhập.

- **3 cấp định danh:**
  - `anonymousId`: id ngẫu nhiên của trình duyệt, lưu lâu dài.
  - `sessionId`: id phiên. Thường hết hạn sau **30 phút không hoạt động** (cách tính của Google Analytics).
  - `userId`: khi khách đăng nhập. Bước **identify** gắn lịch sử ẩn danh với tài khoản.
- **Nơi lưu trên trình duyệt:**

| Nơi lưu | Đặc điểm |
|---|---|
| First-party cookie | Thuộc chính website, gửi kèm request, có hạn dùng |
| Third-party cookie | Của domain khác (quảng cáo), bị Safari / Firefox chặn mặc định |
| `localStorage` | Lưu lâu dài, chỉ JavaScript đọc được, không tự gửi kèm request |
| `sessionStorage` | Mất khi đóng tab |

- **Nên tránh fingerprinting** (nhận dạng qua đặc điểm thiết bị): khó kiểm soát và vi phạm quyền riêng tư.
- **Bảo mật:** `userId` nên do server xác định (từ phiên đăng nhập / JWT), không tin dữ liệu trình duyệt gửi lên.

---

### Slide 10. Thu thập sự kiện trên giao diện
**Ý chính:** Mỗi hành động là một **sự kiện có cấu trúc**, thu thập bằng một hàm dùng chung.

- **Client-side và server-side:**
  - **Client-side** (trình duyệt): bắt được thao tác giao diện như xem, click, cuộn, mở chat. Có thể bị chặn hoặc mất.
  - **Server-side** (backend): ghi các sự kiện quan trọng như đơn hàng tạo thành công. Chính xác nhưng không thấy thao tác giao diện.
  - Thực tế thường **kết hợp cả hai**.
- **Kỹ thuật thu thập:**
  - Hàm chung `track(event, properties)` gọi ở component.
  - **Page view trong ứng dụng một trang (SPA):** trang không tải lại, nên phải lắng nghe thay đổi route (Next.js: `usePathname`).
  - **Event delegation:** gắn 1 listener ở cấp cao để bắt click của nhiều phần tử.
  - Bổ sung: độ sâu cuộn trang, nguồn truy cập (`document.referrer`, tham số UTM: `utm_source`, `utm_medium`, `utm_campaign`).
- **Thiết kế sự kiện:** tên thống nhất (ví dụ `view_product`, `add_to_cart`), thuộc tính rõ ràng, danh sách sự kiện cho phép. Với Google Tag Manager, sự kiện được đẩy vào mảng `dataLayer`.

```json
{ "event": "add_to_cart", "anonymousId": "…", "sessionId": "…", "path": "/products/…",
  "properties": { "productId": "…", "size": "M", "source": "chatbot" }, "timestamp": "…" }
```

---

### Slide 11. Gửi và xử lý dữ liệu tracking
**Ý chính:** Gửi tiết kiệm, không mất dữ liệu khi khách rời trang, và kiểm tra kỹ ở server.

- **Gửi:**
  - **Gom lô (batch):** gửi nhiều sự kiện một lần, theo số lượng hoặc theo thời gian.
  - **`navigator.sendBeacon`** (hoặc `fetch` với `keepalive`): gửi được cả khi tab đang đóng (sự kiện `pagehide`, `visibilitychange`).
- **Pipeline xử lý:** Thu thập → API nhận sự kiện → **kiểm tra / làm sạch** (danh sách sự kiện cho phép, giới hạn kích thước, bỏ dữ liệu nhạy cảm) → lưu CSDL → tổng hợp (aggregation) → dashboard.
- **Heatmap và session replay hoạt động thế nào:**
  - Heatmap: tổng hợp tọa độ click / độ sâu cuộn của nhiều người, tô màu lên trang.
  - Session replay: **không quay video**, mà ghi ảnh chụp DOM cùng các thay đổi DOM (ví dụ thư viện `rrweb` dùng `MutationObserver`), rồi dựng lại khi xem.

**Hình minh họa gợi ý:** pipeline ngang 6 khối có mũi tên.

---

### Slide 12. Công cụ, quyền riêng tư và hạn chế
**Ý chính:** Có thể dùng công cụ có sẵn hoặc tự xây; dù cách nào cũng phải tôn trọng quyền riêng tư.

| Công cụ | Loại | Điểm mạnh |
|---|---|---|
| Google Analytics 4 | Phân tích web | Miễn phí; page view, sự kiện, nguồn truy cập |
| Microsoft Clarity | Heatmap, session replay | Miễn phí |
| Hotjar | Heatmap, khảo sát | Kết hợp hành vi và ý kiến |
| Mixpanel / PostHog | Product analytics | Phân tích sự kiện, phễu; PostHog có bản mã nguồn mở |
| Tự xây dựng | Theo nhu cầu | Toàn quyền dữ liệu, gắn trực tiếp với nghiệp vụ |

- **Quyền riêng tư:** xin **đồng ý (consent)** trước khi theo dõi; thu thập tối thiểu; không ghi mật khẩu, thanh toán, nội dung nhập liệu; giới hạn thời gian lưu; tuân thủ quy định bảo vệ dữ liệu cá nhân của Việt Nam (Nghị định 13/2023/NĐ-CP và Luật Bảo vệ dữ liệu cá nhân 2025; nhóm kiểm tra lại văn bản hiện hành trước khi trình bày).
- **Hạn chế:** trình chặn quảng cáo có thể chặn công cụ bên thứ ba; khách từ chối thì thiếu dữ liệu; số liệu phía trình duyệt không chính xác tuyệt đối.

---

## PHẦN 2. ÁP DỤNG VÀO MAMAIS01 (ĐÃ TRIỂN KHAI)

### Slide 13. Kiến trúc hệ thống MAMAIS01

```
Next.js 16 (giao diện)
 ├─ Chatbot ──────────── POST /api/chat (stream) ─────────┐
 ├─ tracker.js ───────── POST /api/events ─────────────┐  │
 └─ Admin / Analytics ── GET /api/admin/analytics       │  │
                                                        ▼  ▼
Spring Boot 3.5 + Spring AI 1.1.8
 ├─ chatbot/            ChatController → ChatbotService (ChatClient + QuestionAnswerAdvisor + ShopTools)
 ├─ chatbot/knowledge/  KnowledgeBaseService (MongoDBAtlasVectorStore)
 └─ tracking/           TrackingController → TrackingService, TrackingAnalyticsService
        │                          │                              │
 MongoDB Atlas: sản phẩm,   Atlas Vector Search:           Google Gemini:
 đơn hàng, tracking_events  chatbot_knowledge (768 chiều)  chat + embedding
```

**Ghi chú thuyết trình:** Toàn bộ xử lý AI, Vector DB và phân tích tracking nằm ở backend Spring Boot; frontend chỉ gửi dữ liệu và hiển thị.

---

### Slide 14. Luồng xử lý một câu hỏi của chatbot
1. Frontend gửi `POST /api/chat`: 20 tin gần nhất, tóm tắt giỏ hàng, JWT nếu đã đăng nhập.
2. `ChatController`: chống spam (10 tin/phút, 150 tin/ngày mỗi IP), kiểm tra dữ liệu, lấy người dùng từ JWT.
3. `ChatPromptBuilder`: system prompt (vai trò, quy tắc không bịa, trạng thái đăng nhập, giỏ hàng).
4. **RAG:** `QuestionAnswerAdvisor` tìm **4 mục chính sách liên quan nhất** trong Vector DB, gắn vào câu hỏi.
5. `ChatClient` gửi prompt + **7 tool** tới Gemini (stream). Gemini tự quyết định gọi tool; Spring AI chạy method `@Tool` lấy dữ liệu thật; có thể lặp nhiều vòng.
   - Tool: `searchProducts`, `findProductsByNeed` (Vector DB), `getProductDetails` (bảng size), `checkCoupon`, `getMyOrders`, `trackOrder`, `contactSupport`.
6. Stream câu trả lời về trình duyệt, sau đó gửi thẻ sản phẩm (có nút "Thêm vào giỏ"), thẻ đơn hàng, thẻ liên hệ.
7. Model chính lỗi (quá tải, hết quota, treo quá 30 giây) → tự chuyển model dự phòng.
8. Backend ghi sự kiện thống kê `chat_response` (tool đã dùng, model, thời gian, có dùng RAG), **không lưu nội dung tin nhắn**.

**Hình minh họa gợi ý:** sơ đồ tuần tự: Khách → Frontend → ChatController → ChatbotService → [QuestionAnswerAdvisor ⇄ Vector DB] → Gemini ⇄ ShopTools → MongoDB.
**Ghi chú thuyết trình:** AI không tự truy cập CSDL; AI chỉ đề nghị gọi tool, backend mới là nơi thực thi. AI chỉ đọc dữ liệu: thêm giỏ, đặt hàng, hủy đơn do khách tự bấm.

---

### Slide 15. Vector Database và RAG trong MAMAIS01
- **Kho tri thức:** MongoDB Atlas Vector Search, collection `chatbot_knowledge`, chỉ mục `chatbot_knowledge_vector_index` (768 chiều, cosine, lọc theo `metadata.type`).
  - **10 mục chính sách:** mỗi mục `##` trong `policies.md` là một document, tức chia đoạn theo ý.
  - **35 sản phẩm đang bán:** tên, danh mục, giới tính, tình trạng, mô tả. **Không** đưa giá và tồn kho vào embedding.
- **Đồng bộ (`KnowledgeBaseService`):** khi khởi động; khi admin thêm / sửa / xóa sản phẩm (`ProductChangedEvent`); định kỳ 6 giờ. So sánh hash: **chỉ tạo lại embedding khi nội dung đổi** (khởi động lại: `embedded=0`).
- **Dùng ở 2 chỗ:** `QuestionAnswerAdvisor` (chính sách, top 4) và tool `findProductsByNeed` (sản phẩm, top 5; giá / tồn kho đọc từ database).
- **Kết quả thật khi chạy thử:**

| Câu hỏi | Vector Database tìm ra |
|---|---|
| "Chính sách đổi trả thế nào?" | mục: Đổi trả, Hủy đơn, Thanh toán, Cửa hàng |
| "Shop mở cửa mấy giờ?" | mục: Cửa hàng, Thanh toán, Vận chuyển, Liên hệ |
| "Mình muốn tìm áo mặc đi biển cho mát" | SUMMER24 HEART T-SHIRT & PASTORAL T-SHIRT |
| "Shop có đồ gì bằng da không?" | SSMA LEATHER BELT, MAMAFIA EMBELLISHED LEATHER JACKET, SSMA COWHIDE LEATHER BAG |

- **Đường lùi (đã kiểm thử):** Vector DB lỗi hoặc tắt → đưa toàn bộ chính sách vào prompt; AI dùng `searchProducts` thay cho tìm theo ý nghĩa.

---

### Slide 16. User tracking trong MAMAIS01
- **Đồng ý trước:** banner "Đồng ý / Từ chối". Từ chối thì không tạo id, không gửi gì.
- **Định danh:** `anonymousId` (localStorage), `sessionId` (hết hạn sau 30 phút không hoạt động), `userId` do backend lấy từ JWT.
- **Thu thập (`lib/tracking/tracker.js`):** hàm `track()`, page view theo route, không ghi trên trang /admin. **9 sự kiện:** `page_view`, `view_product`, `search`, `add_to_cart` (kèm nguồn: trang sản phẩm / mua ngay / chatbot), `remove_from_cart`, `begin_checkout`, `purchase`, `chat_open`, `chat_message` (chỉ độ dài, không lưu nội dung). Backend ghi thêm `chat_response`.
- **Gửi:** lô 10 sự kiện hoặc sau 3 giây; `sendBeacon` khi rời trang.
- **Backend `POST /api/events`:** chỉ nhận sự kiện cho phép; tối đa 50 sự kiện/lần, 15 thuộc tính, chuỗi ≤ 200 ký tự; bỏ query string; 60 lần/phút mỗi IP. Lưu `tracking_events`, **tự xóa sau 180 ngày** (TTL index). Không lưu IP, nội dung chat, thông tin giao hàng.
- **Dashboard `/admin/analytics`:** khách, phiên, lượt xem, đơn thành công; phễu chuyển đổi; biểu đồ theo ngày; sản phẩm được quan tâm; từ khóa tìm kiếm; thống kê chatbot (dùng RAG, thêm vào giỏ từ chatbot, thời gian trả lời, model dự phòng, tool đã dùng); trạng thái Vector DB + "Đồng bộ lại".

**Hình minh họa gợi ý:** ảnh banner đồng ý + ảnh trang Admin / Analytics.

---

### Slide 17. Kết quả kiểm thử và khó khăn
**Kết quả (dữ liệu và giao diện thật):**
- 9 câu hỏi hồi quy của chatbot đều lấy đúng dữ liệu (tồn kho theo size, tư vấn size, mã giảm giá, tra đơn, chính sách không bịa, từ chối câu ngoài phạm vi, sản phẩm bán chạy). Có 1 lỗi diễn đạt nhỏ: AI ghi nhầm "Unisex" là tình trạng sản phẩm.
- Trình duyệt "Đồng ý": gửi đúng `page_view → view_product → chat_open → chat_message → add_to_cart(chatbot)`, server nhận (HTTP 202). "Từ chối": không gửi sự kiện nào.
- 6 unit test backend đạt.

| Khó khăn | Cách xử lý |
|---|---|
| Spring AI 1.1 yêu cầu Spring Boot 3.5 | Nâng 3.4.3 → 3.5.15 |
| Mẫu prompt mặc định của `QuestionAnswerAdvisor` bắt AI từ chối mọi câu ngoài tài liệu (kể cả hỏi sản phẩm) | Tự viết mẫu prompt: chính sách dùng tài liệu, sản phẩm / đơn hàng dùng tool |
| Model embedding mặc định 3072 chiều | Cấu hình 768 chiều, tự tạo chỉ mục vector đúng 768 chiều |
| Thiếu API key làm cả backend không khởi động | Tự tắt chatbot / embedding khi thiếu key; website vẫn chạy |
| Gemini quá tải (503), có lúc lỗi giữa chừng khi stream | Chuyển model dự phòng; giao diện xóa câu trả lời dở |

**Hướng phát triển:** `ChatMemory` lưu hội thoại ở backend; `RetrievalAugmentationAdvisor` (viết lại câu hỏi trước khi tìm); thêm FAQ vào kho tri thức; chống spam bằng Redis khi chạy nhiều server.

---

### Slide 18. Hỏi & đáp
Cảm ơn cô và các bạn đã lắng nghe.

---

## PHỤ LỤC A. CÂU HỎI CÓ THỂ GẶP VÀ GỢI Ý TRẢ LỜI

**1. Spring AI khác gì gọi thẳng API Gemini?** Spring AI cho interface chung (`ChatClient`, `EmbeddingModel`, `VectorStore`), có sẵn tool calling, stream, advisor RAG, auto-configuration; đổi nhà cung cấp AI hoặc Vector DB chủ yếu bằng cấu hình.

**2. Vector Database khác database thường thế nào?** Database thường tìm theo giá trị chính xác hoặc từ khóa; Vector Database tìm theo độ gần của vector (ý nghĩa), dùng chỉ mục ANN như HNSW.

**3. Vì sao chọn MongoDB Atlas Vector Search?** Dự án đã dùng MongoDB Atlas; vector nằm cùng hệ CSDL, không cần thêm hệ thống mới; Spring AI hỗ trợ sẵn `MongoDBAtlasVectorStore`.

**4. RAG và Tool calling khác nhau thế nào? Khi nào dùng cái nào?** Tool calling cho dữ liệu có cấu trúc, thay đổi liên tục, cần chính xác (giá, tồn kho, đơn hàng). RAG cho văn bản tự do và tìm theo ý nghĩa (chính sách, mô tả sản phẩm). Dự án kết hợp cả hai.

**5. Vì sao không đưa giá và tồn kho vào Vector Database?** Vì thay đổi liên tục; embedding chỉ dùng để tìm, giá / tồn kho luôn đọc trực tiếp từ database.

**6. Dữ liệu mới có tự vào Vector Database không?** Có: khi admin thêm / sửa / xóa sản phẩm, đồng bộ định kỳ 6 giờ, khi khởi động; chỉ tạo lại embedding khi nội dung đổi.

**7. Vector Database lỗi thì sao?** Chatbot tự đưa toàn bộ chính sách vào prompt và dùng `searchProducts` (đã kiểm thử bằng cách tắt RAG).

**8. Chatbot xử lý câu hỏi như thế nào?** 8 bước ở Slide 14.

**9. Tracking nhận biết người dùng thế nào khi chưa đăng nhập?** Bằng `anonymousId` lưu trong trình duyệt và `sessionId` theo phiên; khi đăng nhập, backend gắn `userId` từ JWT.

**10. Vì sao dùng `sendBeacon`?** Để gửi được dữ liệu khi khách đóng tab hoặc chuyển trang, lúc request bình thường có thể bị hủy.

**11. Client-side và server-side tracking khác nhau thế nào?** Client-side bắt thao tác giao diện nhưng có thể bị chặn / mất; server-side ghi sự kiện ở backend, chính xác nhưng không thấy thao tác giao diện. Dự án dùng cả hai (sự kiện trình duyệt + `chat_response` do backend ghi).

**12. Bảo vệ quyền riêng tư thế nào?** Xin đồng ý trước; không lưu IP, nội dung tin nhắn, thông tin giao hàng, thanh toán; bỏ query string; userId lấy từ JWT phía server; tự xóa sau 180 ngày; không ghi thao tác trong trang quản trị.

---

## PHỤ LỤC B. THÔNG SỐ ĐÃ KIỂM CHỨNG TRONG MÃ NGUỒN MAMAIS01

| Hạng mục | Giá trị |
|---|---|
| Spring AI | 1.1.8 (`spring-ai-bom`, `spring-ai-starter-model-google-genai`, `spring-ai-google-genai-embedding`, `spring-ai-mongodb-atlas-store`, `spring-ai-advisors-vector-store`) |
| API chatbot | `POST /api/chat`, stream NDJSON: `text`, `products`, `orders`, `contact`, `reset`, `error` |
| Lịch sử gửi cho AI | 20 tin, mỗi tin tối đa 2000 ký tự |
| Chống spam chatbot | 10 tin/phút, 150 tin/ngày mỗi IP |
| Số tool | 7 |
| Model embedding | `gemini-embedding-001`, 768 chiều |
| Vector Database | MongoDB Atlas Vector Search, `chatbot_knowledge`, `chatbot_knowledge_vector_index`, cosine, lọc `metadata.type` |
| Số document | 10 chính sách + 35 sản phẩm (tại thời điểm kiểm thử) |
| RAG chính sách / tìm sản phẩm | top 4 / top 5 |
| Đồng bộ kho tri thức | khi khởi động, khi sản phẩm thay đổi, định kỳ 6 giờ |
| API kho tri thức (admin) | `GET /api/admin/chatbot/knowledge`, `POST /api/admin/chatbot/knowledge/sync` |
| API tracking | `POST /api/events` (JSON hoặc text/plain), tối đa 50 sự kiện/lần, 60 lần/phút mỗi IP |
| Lưu tracking | `tracking_events`, tự xóa sau 180 ngày |
| Phiên / gửi theo lô | 30 phút không hoạt động / 10 sự kiện hoặc 3 giây |
| Thống kê (admin) | `GET /api/admin/analytics?days=7|14|30|90`, trang `/admin/analytics` |
| Mã nguồn | `backend/.../chatbot/`, `chatbot/knowledge/`, `tracking/`; `frontend/src/lib/tracking/`, `components/tracking/`, `components/chatbot/` |

---

## PHỤ LỤC C. THUẬT NGỮ

- **Embedding:** vector số biểu diễn ý nghĩa văn bản.
- **Cosine similarity:** độ đo tương đồng theo góc giữa 2 vector.
- **kNN / ANN / HNSW:** tìm k láng giềng gần nhất (chính xác / gần đúng); HNSW là một loại chỉ mục ANN.
- **Vector Database:** CSDL lưu và tìm kiếm vector theo độ tương đồng.
- **ETL:** Extract – Transform – Load: đọc, biến đổi (chia đoạn), lưu dữ liệu.
- **Chunking:** chia tài liệu thành đoạn nhỏ trước khi tạo embedding.
- **RAG:** tìm tài liệu liên quan rồi đưa vào prompt để AI trả lời theo dữ liệu thật.
- **Advisor (Spring AI):** thành phần xử lý trước/sau khi gọi AI.
- **Tool calling:** AI yêu cầu ứng dụng chạy một hàm để lấy dữ liệu.
- **Event tracking:** ghi hành động người dùng dưới dạng sự kiện.
- **anonymousId / sessionId / userId:** id trình duyệt / id phiên / id tài khoản.
- **Funnel / Conversion rate:** phễu các bước mua hàng / tỷ lệ chuyển đổi.
- **SPA:** ứng dụng một trang, chuyển trang không tải lại toàn bộ.
- **sendBeacon:** API trình duyệt gửi dữ liệu khi người dùng rời trang.
- **Session replay:** dựng lại thao tác người dùng từ ảnh chụp và thay đổi DOM.
- **TTL index:** chỉ mục MongoDB tự xóa dữ liệu sau một khoảng thời gian.
