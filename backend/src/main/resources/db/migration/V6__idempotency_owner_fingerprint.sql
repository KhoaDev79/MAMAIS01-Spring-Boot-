-- V6 (task 5.6): khóa chống tạo đơn trùng (A1) gắn với NGƯỜI đặt và NỘI DUNG đơn.
--   owner        : id tài khoản, hoặc "guest:<SĐT chuẩn hóa>" với khách vãng lai → khóa của người này không dùng được để
--                  xem / tái sử dụng đơn của người khác.
--   request_hash : SHA-256 nội dung đơn (món, size, số lượng, giá, mã giảm giá, phương thức thanh toán, SĐT nhận)
--                  → gửi lại cùng khóa nhưng nội dung khác = lỗi phía client, từ chối (không trả nhầm đơn cũ).
-- Bảng đang rỗng (chưa dùng trước 5.6) nên thêm cột NOT NULL trực tiếp.
ALTER TABLE idempotency_keys ADD COLUMN owner        varchar(64) NOT NULL;
ALTER TABLE idempotency_keys ADD COLUMN request_hash varchar(64) NOT NULL;
