-- V15: vận đơn của đơn hàng. Sinh khi đơn chuyển sang "đang giao" (qua ShippingProvider — hiện là SPX mô phỏng).
--   carrier: mã hãng ("spx"); tracking_number: mã vận đơn in trên tem; shipped_at: lúc tạo vận đơn / giao cho hãng.
--   Đơn cũ (chưa có vận đơn) để trống.
ALTER TABLE orders ADD COLUMN carrier varchar(20);
ALTER TABLE orders ADD COLUMN tracking_number varchar(40);
ALTER TABLE orders ADD COLUMN shipped_at timestamptz;
-- 1 mã vận đơn chỉ thuộc 1 đơn (chốt cuối, phòng trùng khi sinh ngẫu nhiên)
CREATE UNIQUE INDEX ux_orders_tracking_number ON orders (tracking_number) WHERE tracking_number IS NOT NULL;
