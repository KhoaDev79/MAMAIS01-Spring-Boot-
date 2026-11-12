# Kịch bản demo: Spring AI, Vector Database và User Tracking

> Dùng khi thuyết trình trước cô. Mỗi bước gồm: **làm gì → chỉ vào đâu → nói gì**.
> Tổng thời gian demo khoảng **12–15 phút** (Phần 1: 2 phút, Phần 2: 6 phút, Phần 3: 4 phút, Phần 4: 3 phút).
> Muốn ôn kỹ luồng code, xem thêm [huong-dan-chatbot-ai.md](huong-dan-chatbot-ai.md).

---

## PHẦN 0. CHUẨN BỊ (làm trước giờ thuyết trình 30 phút)

### 0.1. Bật hệ thống
1. Mở **Docker Desktop**, chờ tới khi báo "running".
2. Terminal 1, ở thư mục gốc dự án:
   ```bash
   docker compose up -d
   ```
3. Terminal 2:
   ```bash
   cd frontend && npm run dev
   ```
4. Terminal 3 (**để cho cô xem AI đang làm gì**):
   ```bash
   docker compose logs -f backend | grep -E "\[chatbot\]|\[knowledge\]"
   ```
   Chờ thấy dòng: `[knowledge] Sẵn sàng: {policyDocuments=10, productDocuments=35, ...}` là Vector Database đã chạy.

### 0.2. Mở sẵn các cửa sổ
| Cửa sổ | Mở gì |
|---|---|
| **Trình duyệt A, cửa sổ ẩn danh** | `http://localhost:3000`, dùng cho phần User tracking (để banner đồng ý hiện ra) |
| **Trình duyệt B** | `http://localhost:3000/admin/analytics`, **đã đăng nhập admin** |
| **Terminal 3** | Log chatbot (bước 0.1) |
| **VS Code** | Các tab: `ChatbotService.java`, `ShopTools.java`, `KnowledgeBaseService.java`, `policies.md`, `application.yml`, `tracker.js` |
| (Tùy chọn) **MongoDB Atlas** | Trang Browse Collections, để cho cô xem dữ liệu vector và tracking đã lưu |

### 0.3. Chuẩn bị dữ liệu thật
- [ ] Một **mã giảm giá còn hiệu lực** (xem trong Admin → Coupons).
- [ ] Một **tài khoản khách đã có đơn hàng**, hoặc **mã đơn 8 ký tự kèm số điện thoại** đặt hàng.
- [ ] Chạy thử toàn bộ kịch bản 1 lần, rồi bấm nút 🔄 trên khung chat để xóa lịch sử.

### 0.4. Phương án dự phòng
- **Quay video màn hình** một lượt demo trơn tru từ tối hôm trước. Gemini gói miễn phí đôi khi quá tải hoặc mạng yếu, khi đó mở video thay thế.
- Mang theo **điện thoại phát wifi** phòng khi mạng phòng học chập chờn.

### 0.5. Lưu ý khi demo
- **Hỏi chatbot từ từ.** Chatbot giới hạn **10 tin/phút mỗi máy**, hỏi dồn sẽ bị chặn tạm thời.
- Nếu chatbot báo "AI đang quá tải", bình tĩnh hỏi lại và nói: *"Hệ thống có cơ chế tự chuyển sang model dự phòng khi model chính quá tải."*
- **Không bấm F5 ở trang thanh toán**: tải lại ở trang này có thể bị đẩy về trang Shop (lỗi có sẵn từ trước).

---

## PHẦN 1. GIỚI THIỆU KIẾN TRÚC (khoảng 2 phút)

**Làm:** Mở `application.yml` và `pom.xml` trong VS Code.

**Nói:**
> "Nhóm em tích hợp **Spring AI 1.1.8** vào backend Spring Boot. Trong `pom.xml` có các thư viện Spring AI cho Gemini, cho embedding, cho MongoDB Atlas Vector Store và cho advisor RAG. Trong `application.yml` chỉ cần khai báo API key, model chat và model embedding 768 chiều; Spring Boot tự tạo các bean `ChatClient`, `EmbeddingModel`."

**Làm:** Mở `ChatbotService.java`, hàm `streamWithFallback()`, chỉ vào đoạn:
```java
chatClient.prompt().messages(messages)   // system prompt + lịch sử
    .advisors(ragAdvisor)                 // RAG: tra Vector Database
    .tools(shopTools)                     // 7 tool lấy dữ liệu thật
    .stream().chatResponse();             // trả lời dạng stream
```

**Nói:**
> "Đây là trái tim của chatbot. Mỗi câu hỏi đều đi qua 3 thứ: advisor RAG để tra chính sách trong Vector Database, 7 tool để AI lấy dữ liệu thật từ MongoDB, và stream để trả lời từng đoạn."

---

## PHẦN 2. DEMO CHATBOT AI (khoảng 6 phút)

Dùng **trình duyệt A** (bấm "Đồng ý" ở banner trước, để phần 3 có dữ liệu). Mở khung chat ở góc dưới bên phải.

### Bước 2.1. Tool calling: AI lấy dữ liệu thật
- **Gõ:** `Áo thun size S còn hàng không? Còn mấy cái?`
- **Chỉ vào màn hình:** câu trả lời liệt kê từng mẫu kèm **số lượng còn**, bên dưới có **thẻ sản phẩm**.
- **Chỉ vào log:** `[chatbot] searchProducts search=null category=TEES sizes=S ...`
- **Mở `ShopTools.java`**, chỉ vào `@Tool(description = "Tìm sản phẩm ...")`.
- **Nói:**
  > "AI không tự biết tồn kho. Spring AI gửi mô tả các tool cho Gemini; Gemini quyết định gọi `searchProducts` với `category=TEES`, `sizes=S`; backend chạy method Java này, đọc MongoDB rồi trả số liệu thật cho AI viết câu trả lời. AI chỉ đề nghị gọi tool, còn backend mới là nơi thực thi."

### Bước 2.2. AI tự gọi nhiều tool liên tiếp
- **Gõ:** `Mình cao 1m70 nặng 65kg, mặc áo SUMMER26 BASIC T-SHIRT size nào vừa?`
- **Chỉ vào log:** 2 dòng liên tiếp `searchProducts` → `getProductDetails`.
- **Nói:**
  > "AI tự lên kế hoạch: tìm sản phẩm trước, sau đó gọi tiếp `getProductDetails` để lấy **bảng size theo cm** rồi mới tư vấn. Spring AI tự lo vòng lặp gọi tool."

### Bước 2.3. Tích hợp vào nghiệp vụ: mua hàng ngay trong chat
- **Làm:** trên thẻ sản phẩm, chọn size, bấm **"Thêm vào giỏ"**. Giỏ hàng mở ra.
- **Nói:**
  > "Thẻ sản phẩm do backend tạo từ dữ liệu thật, không phải do AI viết, nên giá và size luôn đúng. Khách mua được ngay trong chat. AI chỉ đọc dữ liệu: thêm giỏ, đặt hàng đều do khách tự bấm."

### Bước 2.4. Chatbot hiểu bối cảnh khách
- **Làm:** đóng giỏ hàng, mở lại chat.
- **Gõ:** `Kiểm tra giúp mình mã [MÃ GIẢM GIÁ THẬT]`
- **Chỉ vào log:** `[chatbot] checkCoupon code=...`
- **Nói:**
  > "Frontend gửi kèm tóm tắt giỏ hàng, nên AI tính được số tiền giảm theo đúng giỏ vừa thêm, và nhắc khách còn thiếu bao nhiêu để được miễn phí vận chuyển."

### Bước 2.5. Tra cứu đơn hàng có bảo mật
- **Cách 1, đã đăng nhập tài khoản có đơn:** gõ `Đơn hàng của mình tới đâu rồi?` → log `getMyOrders` → hiện thẻ đơn hàng.
- **Cách 2, chưa đăng nhập:** gõ `Tra đơn [MÃ 8 KÝ TỰ], số điện thoại [SĐT]` → log `trackOrder`.
- **Nói:**
  > "Người dùng được lấy từ JWT phía server, không lấy từ nội dung chat, nên AI không thể xem đơn của người khác. Khách chưa đăng nhập phải có đúng cả mã đơn và số điện thoại; kết quả không trả địa chỉ hay email."

### Bước 2.6. AI biết giới hạn của mình
- **Gõ:** `Viết giúp mình bài thơ về mùa thu`
- **Nói:**
  > "System prompt giới hạn phạm vi: câu không liên quan mua sắm thì từ chối lịch sự và quay lại tư vấn."

### Bước 2.7. Stream và nút dừng
- **Gõ** một câu dài, ví dụ `Giới thiệu các mẫu hoodie và áo khoác của shop`, rồi bấm **nút ⏹** khi chữ đang hiện.
- **Nói:**
  > "Backend dùng `.stream()` của Spring AI, trả về từng đoạn chữ dạng NDJSON nên khách thấy câu trả lời ngay, và có thể bấm dừng."

---

## PHẦN 3. DEMO VECTOR DATABASE VÀ RAG (khoảng 4 phút)

### Bước 3.1. Tìm sản phẩm theo ý nghĩa (Vector Database)
- **Gõ:** `Mình muốn tìm áo mặc đi biển cho mát`
- **Chỉ vào log:** `[chatbot] findProductsByNeed need=áo mặc đi biển cho mát`
- **Kết quả mong đợi:** gợi ý áo thun mùa hè, ví dụ SUMMER24 HEART T-SHIRT & PASTORAL T-SHIRT.
- **Nói:**
  > "Tên sản phẩm không hề có chữ 'đi biển'. Tìm theo từ khóa sẽ không ra, nhưng Vector Database tìm theo **ý nghĩa**: câu hỏi được biến thành vector 768 chiều bằng `gemini-embedding-001`, Atlas Vector Search so sánh bằng **cosine similarity** với vector của 35 sản phẩm, dùng chỉ mục **HNSW**, lấy top 5. Sau đó giá và tồn kho vẫn đọc trực tiếp từ database nên luôn đúng."
- **Ví dụ thứ 2:** `Shop có đồ gì bằng da không?` → ra thắt lưng da, áo khoác da, túi da.

### Bước 3.2. RAG: trả lời chính sách từ tài liệu
- **Gõ:** `Phí ship bao nhiêu vậy?`
- **Chỉ vào log:** `[knowledge] RAG chọn mục chính sách: [Vận chuyển, ...]`
- **Mở `policies.md`**, chỉ vào mục **Vận chuyển**.
- **Nói:**
  > "Đây là RAG. Trước khi gọi AI, `QuestionAnswerAdvisor` của Spring AI biến câu hỏi thành vector, tìm **4 mục chính sách gần nghĩa nhất** trong 10 mục đã lưu, rồi gắn vào câu hỏi. AI trả lời dựa trên đúng tài liệu này."

### Bước 3.3. RAG giúp AI không bịa
- **Gõ:** `Chính sách đổi trả của shop thế nào?`
- **Chỉ vào log:** `[knowledge] RAG chọn mục chính sách: [Đổi trả, Hủy đơn, ...]`
- **Chỉ vào màn hình:** AI nói **chưa có thông tin** và hiện **thẻ liên hệ nhân viên**.
- **Chỉ vào `policies.md`:** mục Đổi trả ghi "CHƯA CÓ THÔNG TIN".
- **Nói:**
  > "Tài liệu ghi chưa có thông tin, nên AI nói thật và chuyển sang nhân viên thay vì tự bịa chính sách."

### Bước 3.4. Cho cô xem Vector Database thật (nếu có thời gian)
- **Mở MongoDB Atlas** → Browse Collections → collection **`chatbot_knowledge`** → mở 1 bản ghi.
- **Chỉ vào:** `content` (văn bản gốc), `metadata.type` (`policy` hoặc `product`), `embedding` (**mảng 768 số**).
- **Nói:**
  > "Mỗi chính sách, mỗi sản phẩm là một bản ghi gồm văn bản, metadata và vector 768 chiều. Chỉ mục `chatbot_knowledge_vector_index` dùng độ đo cosine. Khi admin sửa sản phẩm, hệ thống tự tạo lại vector cho đúng sản phẩm đó; nội dung không đổi thì không tạo lại để tiết kiệm."

---

## PHẦN 4. DEMO USER TRACKING (khoảng 3 phút)

### Bước 4.1. Xin đồng ý trước khi theo dõi
- **Làm:** mở **cửa sổ ẩn danh mới** → vào `http://localhost:3000` → chờ popup chào mừng tự tắt (khoảng 2 giây).
- **Chỉ vào:** banner ở **góc dưới bên trái**: "Đồng ý / Từ chối".
- **Nói:**
  > "Tracking chỉ chạy khi khách bấm Đồng ý. Từ chối thì không tạo id, không gửi gì. Đây là yêu cầu về quyền riêng tư."
- **Nếu banner không hiện** (đã chọn từ trước): nhấn `F12` → tab Console → dán lệnh sau rồi Enter:
  ```js
  localStorage.removeItem('mm_tracking_consent'); location.reload();
  ```

### Bước 4.2. Xem sự kiện được gửi đi
- **Làm:** nhấn `F12` → tab **Network** → ô lọc gõ `events`.
- **Làm:** bấm **"Đồng ý"** → vào trang Shop → mở 1 sản phẩm → thêm vào giỏ → mở chatbot.
- **Chỉ vào:** request `events` (trạng thái **202**) → tab **Payload**: thấy các sự kiện `page_view`, `view_product`, `add_to_cart`, `chat_open`...
- **Nói (theo 4 bước của cơ chế tracking):**
  > "Một: **định danh** bằng `anonymousId` lưu trong trình duyệt và `sessionId` hết hạn sau 30 phút không hoạt động. Hai: **thu thập** bằng hàm `track()` dùng chung. Ba: **gửi theo lô** 10 sự kiện hoặc sau 3 giây, khi đóng tab thì dùng `sendBeacon` để không mất dữ liệu. Bốn: backend **kiểm tra và lưu** vào MongoDB."
- **Mở `tracker.js`**, chỉ vào dòng đầu hàm `track()`: `if (!hasConsent()) return;`

### Bước 4.3. Từ chối thì không theo dõi (nếu có thời gian)
- **Làm:** mở thêm một cửa sổ ẩn danh khác → bấm **"Từ chối"** → bấm vài trang.
- **Chỉ vào:** tab Network **không có** request `events` nào.

### Bước 4.4. Dashboard phân tích cho chủ shop
- **Chuyển sang trình duyệt B:** `/admin/analytics`, chọn **7 ngày**.
- **Chỉ lần lượt:**
  1. Khách truy cập, phiên, lượt xem trang, đơn thành công.
  2. **Phễu chuyển đổi**: xem sản phẩm → thêm giỏ → thanh toán → đặt hàng.
  3. Sản phẩm được quan tâm, từ khóa tìm kiếm.
  4. **Thống kê chatbot**: số câu trả lời, số lần dùng RAG, thêm vào giỏ từ chatbot, thời gian trả lời trung bình, biểu đồ **tool đã được gọi**.
  5. **Kho tri thức (Vector Database)**: trạng thái "Sẵn sàng", 10 mục chính sách, 35 sản phẩm, 768 chiều. Bấm **"Đồng bộ lại"** để cho thấy hệ thống chỉ tạo lại vector cho nội dung đã đổi.
- **Nói:**
  > "Tracking chủ yếu phục vụ chủ shop: biết khách bỏ đi ở bước nào, sản phẩm nào được quan tâm, và đo được chatbot AI có giúp bán hàng hay không. Hệ thống không lưu IP, không lưu nội dung tin nhắn, và dữ liệu tự xóa sau 180 ngày."
- **(Tùy chọn) MongoDB Atlas** → collection **`tracking_events`**: cho cô thấy dữ liệu sự kiện thật đã lưu.

---

## PHẦN 5. KẾT THÚC (khoảng 30 giây)

**Nói:**
> "Tóm lại, nhóm em đã tích hợp Spring AI vào backend Spring Boot với 3 khả năng chính: **Tool calling** để AI lấy dữ liệu thật từ database, **RAG với Vector Database** để trả lời chính sách và tìm sản phẩm theo ý nghĩa, và **User tracking** có xin đồng ý để đo hiệu quả bán hàng và hiệu quả chatbot. Hệ thống có cơ chế dự phòng: model AI lỗi thì chuyển model khác, Vector Database lỗi thì vẫn trả lời bằng toàn bộ chính sách."

---

## BẢNG XỬ LÝ SỰ CỐ KHI ĐANG DEMO

| Sự cố | Cách xử lý ngay |
|---|---|
| Chatbot báo "AI đang quá tải" | Hỏi lại sau vài giây; giải thích cơ chế model dự phòng |
| Chatbot báo "nhắn hơi nhanh" | Đã vượt 10 tin/phút; đợi 1 phút, trong lúc đó chuyển sang demo code hoặc trang Analytics |
| Chatbot báo "chưa được cấu hình" | Backend thiếu `GEMINI_API_KEY`; kiểm tra `backend/.env` rồi `docker compose up -d` |
| Không thấy log `[knowledge] Sẵn sàng` | Đợi thêm; nếu báo lỗi thì chatbot vẫn chạy bằng toàn bộ chính sách (đường lùi), demo tiếp phần tool |
| Banner đồng ý không hiện | Dùng cửa sổ ẩn danh mới, hoặc lệnh `localStorage.removeItem(...)` ở bước 4.1 |
| Trang Analytics trống | Chưa có ai bấm Đồng ý; làm lại bước 4.2 vài lần rồi tải lại trang |
| Mất mạng / Gemini không phản hồi | Mở video demo đã quay sẵn |
| Trang web không mở được | Kiểm tra Docker Desktop đang chạy, `docker compose up -d`, `npm run dev` |

---

## CÂU HỎI CÔ CÓ THỂ HỎI NGAY SAU DEMO

| Câu hỏi | Trả lời ngắn |
|---|---|
| AI có được huấn luyện bằng dữ liệu shop không? | Không. Dữ liệu được đưa vào lúc hỏi qua system prompt, RAG và tool |
| AI có truy cập trực tiếp database không? | Không. AI chỉ đề nghị gọi tool; backend chạy method Java và chỉ đọc dữ liệu |
| Vector so sánh bằng cách nào? | Cosine similarity trên vector dense 768 chiều (`gemini-embedding-001`), chỉ mục HNSW của Atlas Vector Search |
| Vector lưu ở đâu? | MongoDB Atlas, collection `chatbot_knowledge` (văn bản + metadata + mảng 768 số) |
| RAG khác Tool calling thế nào? | Tool cho dữ liệu chính xác, thay đổi liên tục (giá, tồn kho, đơn); RAG cho văn bản tìm theo ý nghĩa (chính sách, mô tả) |
| Sản phẩm mới có tự vào Vector DB không? | Có: admin thêm / sửa / xóa → `ProductChangedEvent` → cập nhật; thêm đồng bộ định kỳ 6 giờ |
| Tracking khi nào mới chạy? | Chỉ khi khách bấm Đồng ý; trang admin không bao giờ bị ghi |
| Tracking phục vụ ai? | Chủ yếu chủ shop (phễu, sản phẩm quan tâm, hiệu quả chatbot); khách hưởng lợi gián tiếp |
