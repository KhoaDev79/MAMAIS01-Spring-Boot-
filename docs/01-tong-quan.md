# Chương 1: Tổng quan dự án

## 1.1. Giới thiệu

MAMAIS01 là một hệ thống website thương mại điện tử chuyên về lĩnh vực thời trang, được xây dựng nhằm phục vụ nhu cầu mua sắm trực tuyến các sản phẩm quần áo, phụ kiện cho cả nam và nữ. Hệ thống được thiết kế theo kiến trúc phân tách rõ ràng giữa giao diện người dùng (frontend) và máy chủ xử lý nghiệp vụ (backend), qua đó đảm bảo khả năng mở rộng, bảo trì và triển khai độc lập giữa hai phần.

Dự án hướng đến việc cung cấp một trải nghiệm mua sắm hiện đại, mượt mà trên cả thiết bị máy tính lẫn di động, với giao diện tối giản theo phong cách high-fashion, hỗ trợ đầy đủ các chức năng cốt lõi của một sàn thương mại điện tử: duyệt sản phẩm, tìm kiếm và lọc nâng cao, quản lý giỏ hàng, đặt hàng (bao gồm cả khách vãng lai), xác thực người dùng (đăng nhập thường và Google OAuth), quản lý đơn hàng, mã giảm giá, và một bảng quản trị toàn diện dành cho quản trị viên.

## 1.2. Mục tiêu

Hệ thống MAMAIS01 được xây dựng với các mục tiêu chính như sau:

- **Cung cấp nền tảng mua sắm trực tuyến hoàn chỉnh** cho lĩnh vực thời trang, bao gồm đầy đủ các luồng nghiệp vụ từ duyệt sản phẩm, đặt hàng, đến quản lý đơn hàng và khách hàng.
- **Xây dựng giao diện người dùng hiện đại**, responsive, với trải nghiệm người dùng (UX) được ưu tiên thông qua các hiệu ứng chuyển động mượt mà, thiết kế tối giản và chuyên nghiệp.
- **Đảm bảo bảo mật** thông qua cơ chế xác thực JWT (JSON Web Token) kết hợp Spring Security, phân quyền rõ ràng giữa người dùng thường và quản trị viên.
- **Hỗ trợ quản trị viên** với bảng điều khiển (dashboard) cung cấp thống kê doanh thu, quản lý sản phẩm, đơn hàng, khách hàng, bộ sưu tập và mã giảm giá.
- **Tích hợp các dịch vụ bên thứ ba** bao gồm Cloudinary (lưu trữ và phân phối hình ảnh), Google OAuth (đăng nhập nhanh), VietQR (thanh toán chuyển khoản), và API tỉnh/thành Việt Nam (chọn địa chỉ giao hàng).

## 1.3. Phạm vi

Hệ thống bao gồm hai phần chính:

- **Frontend** (thư mục gốc): giao diện người dùng và trang quản trị, xây dựng bằng Next.js (App Router), giao tiếp với backend qua REST API.
- **Backend** (thư mục `backend/`): máy chủ xử lý nghiệp vụ, cung cấp REST API, xây dựng bằng Spring Boot, sử dụng MongoDB làm hệ quản trị cơ sở dữ liệu.

Phạm vi chức năng cụ thể sẽ được trình bày chi tiết trong Chương 2 (Đặc tả yêu cầu).

## 1.4. Công nghệ sử dụng

### 1.4.1. Frontend

Phần giao diện người dùng được xây dựng dựa trên các công nghệ và thư viện sau, căn cứ theo tệp `package.json` thực tế của dự án:

| Công nghệ / Thư viện | Phiên bản | Mục đích sử dụng |
|---|---|---|
| **Next.js** | 16.2.10 | Framework React hỗ trợ Server-Side Rendering (SSR), App Router, tối ưu SEO và hiệu suất |
| **React** | 19.2.4 | Thư viện xây dựng giao diện người dùng theo mô hình component |
| **TailwindCSS** | 4.x | Framework CSS utility-first, hỗ trợ thiết kế responsive nhanh chóng |
| **Zustand** | 5.0.14 | Thư viện quản lý trạng thái (state management) nhẹ, thay thế Redux |
| **Axios** | 1.18.1 | HTTP client để gọi REST API từ backend |
| **Framer Motion** | 12.42.2 | Thư viện tạo hiệu ứng chuyển động (animation) cho React |
| **Embla Carousel** | 8.6.0 | Component carousel/slider cho hiển thị bộ sưu tập |
| **Lucide React** | 1.23.0 | Bộ icon SVG hiện đại |
| **Recharts** | 3.9.1 | Thư viện biểu đồ dùng cho trang báo cáo quản trị |
| **React Hot Toast** | 2.6.0 | Hệ thống thông báo (notification/toast) |
| **@react-oauth/google** | 0.13.5 | Tích hợp đăng nhập Google OAuth 2.0 |
| **Vercel AI SDK** | 7.0.29 | SDK hỗ trợ tích hợp chatbot AI (Gemini) |

### 1.4.2. Backend

Phần máy chủ nghiệp vụ được xây dựng dựa trên các công nghệ sau, căn cứ theo tệp `pom.xml` thực tế:

| Công nghệ / Thư viện | Phiên bản | Mục đích sử dụng |
|---|---|---|
| **Spring Boot** | 3.4.3 | Framework Java cho phát triển ứng dụng web, cung cấp auto-configuration và embedded server |
| **Java** | 21 (LTS) | Ngôn ngữ lập trình chính cho backend |
| **Spring Data MongoDB** | (theo Spring Boot BOM) | Tầng truy xuất dữ liệu MongoDB với MongoRepository, hỗ trợ `@EnableMongoAuditing` |
| **Spring Security** | (theo Spring Boot BOM) | Framework bảo mật, cấu hình stateless JWT authentication và phân quyền RBAC |
| **Spring Boot Starter Mail** | (theo Spring Boot BOM) | Gửi email xác nhận đơn hàng và thông báo cập nhật trạng thái |
| **Spring Boot Starter Validation** | (theo Spring Boot BOM) | Xác thực (validation) dữ liệu đầu vào bằng Jakarta Validation annotations |
| **JJWT (Java JWT)** | 0.12.6 | Thư viện tạo và xác thực JSON Web Token (JWT) |
| **Cloudinary SDK** | 2.0.0 | SDK tích hợp dịch vụ lưu trữ và tối ưu hình ảnh Cloudinary |
| **Lombok** | (theo Spring Boot BOM) | Giảm mã boilerplate (getter, setter, constructor) bằng annotation |
| **Maven** | — | Công cụ quản lý dependency và build |

### 1.4.3. Cơ sở dữ liệu

Hệ thống sử dụng **MongoDB** — một hệ quản trị cơ sở dữ liệu NoSQL hướng tài liệu (document-oriented). MongoDB được lựa chọn vì sự linh hoạt trong việc lưu trữ dữ liệu có cấu trúc không đồng nhất (như danh sách variants, reviews, addresses), khả năng mở rộng theo chiều ngang, và sự tương thích tốt với mô hình dữ liệu embedded document phù hợp cho ứng dụng thương mại điện tử.

Cơ sở dữ liệu bao gồm 5 collection chính: `users`, `products`, `orders`, `collections`, và `coupons`.

### 1.4.4. Dịch vụ bên thứ ba

| Dịch vụ | Mục đích |
|---|---|
| **Cloudinary** | Lưu trữ, tối ưu và phân phối hình ảnh sản phẩm qua CDN |
| **Google OAuth 2.0** | Cung cấp chức năng đăng nhập nhanh bằng tài khoản Google |
| **VietQR API** | Tạo mã QR thanh toán chuyển khoản ngân hàng tự động |
| **Open API Provinces VN** | Cung cấp danh sách tỉnh/thành, quận/huyện, phường/xã cho form địa chỉ giao hàng |
| **Google Gemini AI** | Tích hợp chatbot hỗ trợ khách hàng trên giao diện frontend |

## 1.5. Kiến trúc tổng thể

Hệ thống MAMAIS01 tuân theo kiến trúc **Client-Server** với mô hình **RESTful API**:

```
┌─────────────────────────────────┐
│       Trình duyệt (Browser)     │
│   Next.js Frontend (port 3000)  │
│  ┌───────────┐  ┌────────────┐  │
│  │  Zustand   │  │   Axios    │  │
│  │  (State)   │  │ (HTTP)     │──┼──── REST API ────┐
│  └───────────┘  └────────────┘  │                   │
└─────────────────────────────────┘                   ▼
                                    ┌──────────────────────────┐
                                    │  Spring Boot Backend     │
                                    │  (port 8080)             │
                                    │  ┌────────────────────┐  │
                                    │  │ Spring Security     │  │
                                    │  │ + JwtAuthFilter     │  │
                                    │  ├────────────────────┤  │
                                    │  │ REST Controllers    │  │
                                    │  ├────────────────────┤  │
                                    │  │ Service Layer       │  │
                                    │  ├────────────────────┤  │
                                    │  │ Spring Data MongoDB │  │
                                    │  └────────┬───────────┘  │
                                    └───────────┼──────────────┘
                                                │
                                                ▼
                                    ┌──────────────────────────┐
                                    │      MongoDB Database    │
                                    │  (5 collections chính)   │
                                    └──────────────────────────┘
```

Giao tiếp giữa frontend và backend diễn ra hoàn toàn qua các REST API endpoint sử dụng định dạng JSON. Cơ chế xác thực được thực hiện bằng JWT token gửi trong header `Authorization: Bearer <token>` của mỗi request. Frontend lưu trữ token và thông tin người dùng trong Zustand store (persist vào localStorage), trong khi backend xác thực token qua `JwtAuthFilter` và thiết lập SecurityContext cho mỗi request.
