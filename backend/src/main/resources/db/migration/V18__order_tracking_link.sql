-- V18: link tra cứu vận chuyển do admin dán vào sau khi tạo vận đơn trên SPX (không gọi API hãng).
--   tracking_url    : link trang tra cứu của SPX (https, tên miền SPX) — khách bấm ở trang Tra cứu đơn / email.
--   tracking_number : mã vận đơn SPX (tùy chọn) để khách đối chiếu.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_url varchar(500);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number varchar(40);
