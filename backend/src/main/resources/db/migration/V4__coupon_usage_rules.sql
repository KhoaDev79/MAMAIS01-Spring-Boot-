-- Giai đoạn 3: quy tắc lượt dùng mã giảm giá.

-- 1) Đơn hàng vẫn ở MongoDB tới giai đoạn 5 → order_id chứa id đơn MongoDB, chưa có dòng tương ứng trong bảng orders.
--    Tạm bỏ khóa ngoại; giai đoạn 5 (chuyển đơn hàng) sẽ gắn lại sau khi orders có đủ dữ liệu.
ALTER TABLE coupon_usages DROP CONSTRAINT coupon_usages_order_id_fkey;

-- 2) C1 — giới hạn lượt / khách: khách vãng lai không có tài khoản → tính theo số điện thoại (chuẩn hóa 0xxxxxxxxx).
ALTER TABLE coupon_usages ADD COLUMN guest_phone varchar(20);
ALTER TABLE coupon_usages ADD CONSTRAINT ck_coupon_usages_owner
    CHECK (user_id IS NOT NULL OR guest_phone IS NOT NULL OR order_id IS NULL);
    -- lượt gắn với đơn phải biết của ai (tài khoản hoặc SĐT); lượt cũ chuyển từ MongoDB có thể thiếu cả hai

-- Đếm nhanh lượt còn hiệu lực (chưa hoàn) theo (mã, khách)
CREATE INDEX ix_coupon_usages_active_user  ON coupon_usages (coupon_id, user_id)     WHERE released_at IS NULL AND user_id IS NOT NULL;
CREATE INDEX ix_coupon_usages_active_phone ON coupon_usages (coupon_id, guest_phone) WHERE released_at IS NULL AND guest_phone IS NOT NULL;
-- E3 — hoàn lượt khi hủy đơn: tìm lượt theo mã đơn
CREATE INDEX ix_coupon_usages_order ON coupon_usages (order_id) WHERE order_id IS NOT NULL;
-- Một đơn chỉ dùng tối đa 1 lượt của 1 mã (chống ghi trùng khi thử lại)
CREATE UNIQUE INDEX ux_coupon_usages_order_coupon ON coupon_usages (order_id, coupon_id) WHERE order_id IS NOT NULL;

-- 3) Không bao giờ dùng quá số lượt cho phép (lớp bảo vệ cuối cùng ở cơ sở dữ liệu)
ALTER TABLE coupons ADD CONSTRAINT ck_coupons_used_within_max
    CHECK (max_uses IS NULL OR used_count <= max_uses);
-- Phần trăm giảm hợp lệ 0–100
ALTER TABLE coupons ADD CONSTRAINT ck_coupons_percent_range
    CHECK (discount_type <> 'percent' OR discount_value <= 100);
