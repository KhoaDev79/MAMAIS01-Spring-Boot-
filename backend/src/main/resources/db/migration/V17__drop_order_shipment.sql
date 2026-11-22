-- V17: bỏ tính năng vận đơn mô phỏng (SPX) — mã vận đơn không còn hiển thị / gửi khách ở đâu nữa.
--   Xóa 3 cột thêm ở V15 (dữ liệu trong đó chỉ là mã giả lập, không có giá trị thật).
DROP INDEX IF EXISTS ux_orders_tracking_number;
ALTER TABLE orders DROP COLUMN IF EXISTS carrier;
ALTER TABLE orders DROP COLUMN IF EXISTS tracking_number;
ALTER TABLE orders DROP COLUMN IF EXISTS shipped_at;
