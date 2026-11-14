-- V5 (task 5.3): đơn hàng đã chuyển hẳn sang PostgreSQL → gắn lại khóa ngoại coupon_usages.order_id → orders
-- (đã gỡ tạm ở V4 khi đơn còn ở MongoDB).
--
-- DEFERRABLE INITIALLY DEFERRED: khi đặt hàng, lượt mã được giành TRƯỚC rồi mới lưu đơn, trong CÙNG 1 giao dịch
-- → khóa ngoại kiểm tra lúc COMMIT (đơn lúc đó đã có). Giao dịch rollback thì cả lượt mã lẫn đơn cùng biến mất.
-- ON DELETE SET NULL như thiết kế gốc (V1): xóa đơn không xóa lịch sử dùng mã.

DO $$
DECLARE
    orphans bigint;
BEGIN
    SELECT count(*) INTO orphans
    FROM coupon_usages cu
    WHERE cu.order_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = cu.order_id);
    IF orphans > 0 THEN
        RAISE EXCEPTION 'V5: % lượt dùng mã trỏ tới đơn chưa có trong PostgreSQL. Chạy bước "orders" của công cụ chuyển dữ liệu (task 5.2) trước khi nâng cấp.', orphans;
    END IF;
END $$;

ALTER TABLE coupon_usages
    ADD CONSTRAINT fk_coupon_usages_order FOREIGN KEY (order_id) REFERENCES orders (id)
        ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED;
