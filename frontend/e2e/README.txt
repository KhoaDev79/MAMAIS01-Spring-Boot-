E2E (Playwright) — chạy trên stack LOCAL cô lập, không đụng MongoDB Atlas / dữ liệu thật, không gửi email thật.

1) Dựng stack cô lập (Postgres/Redis/Mongo trong Docker + backend :8090 + Next dev :3001):
     frontend/e2e/local-stack.sh up
2) Cài trình duyệt (1 lần):  cd frontend && npx playwright install chromium
   (hoặc dùng Chrome đã cài trên máy: thêm E2E_CHANNEL=chrome)
3) Chạy:
     cd frontend
     E2E_BASE_URL=http://localhost:3001 E2E_API_URL=http://localhost:8090/api npm run e2e
   Báo cáo HTML: npx playwright show-report e2e/.report
4) Dọn:  frontend/e2e/local-stack.sh down

Biến môi trường: E2E_BASE_URL, E2E_API_URL, E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD (mặc định e2e-admin@example.test /
E2eAdmin#2026), E2E_PG_CONTAINER (mặc định e2e-postgres — tài khoản khách test được tạo thẳng trong DB TEST vì đăng ký
cần mã email), E2E_CHANNEL.
Mỗi spec tự tạo sản phẩm / mã giảm giá / tài khoản riêng (tên "E2E ...", email *@example.test).
Cần Playwright >= 1.65 với Node 26 (bản 1.52 treo khi nạp file .mjs).
