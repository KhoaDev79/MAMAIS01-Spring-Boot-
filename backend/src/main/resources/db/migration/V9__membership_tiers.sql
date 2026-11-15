-- V9 (task 9.2): hạng thành viên theo TỔNG CHI TIÊU (chủ shop chốt 15/11).
--   Tổng chi tiêu = tiền hàng sau giảm giá (không tính ship) của các đơn ĐÃ GIAO THÀNH CÔNG + ĐÃ THU TIỀN.
--   Ưu đãi: giảm % trên tiền hàng cho mọi đơn từ khi đạt mốc. KHÔNG cộng dồn với mã giảm giá: chỉ áp khoản giảm
--   nhiều tiền hơn (bằng nhau → ưu tiên thành viên, giữ lượt mã cho khách).
--   Mốc và % admin chỉnh được (bảng này), không ghi cứng trong code.
CREATE TABLE membership_tiers (
    code              varchar(20)   PRIMARY KEY,
    name              varchar(50)   NOT NULL,
    min_spend         numeric(12,2) NOT NULL CHECK (min_spend > 0),
    discount_percent  numeric(5,2)  NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 50),
    updated_at        timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT ux_membership_tiers_min_spend UNIQUE (min_spend)
);
INSERT INTO membership_tiers (code, name, min_spend, discount_percent) VALUES
    ('BRONZE',   'ĐỒNG',     5000000,  5),
    ('SILVER',   'BẠC',      10000000, 7),
    ('GOLD',     'VÀNG',     20000000, 10),
    ('MAMAIS01', 'MAMAIS01', 50000000, 15);

-- Đơn lưu lại ưu đãi thành viên ĐÃ ÁP (ảnh chụp lúc mua): hạng + số tiền. discount_amount vẫn là TỔNG tiền giảm của đơn.
ALTER TABLE orders ADD COLUMN member_tier varchar(20);
ALTER TABLE orders ADD COLUMN member_discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (member_discount >= 0);
-- Tính tổng chi tiêu của 1 khách nhanh
CREATE INDEX ix_orders_user_spend ON orders (user_id) WHERE order_status = 'completed' AND payment_status = 'paid';
