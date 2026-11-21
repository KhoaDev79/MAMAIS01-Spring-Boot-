-- V13: chuẩn hóa SĐT giao hàng của ĐƠN CŨ về dạng 0xxxxxxxxx (đơn mới đã được chuẩn hóa khi đặt).
-- Trước đây lưu nguyên cách khách gõ ("0912 345 678", "+84 912…") → khách tra cứu đơn bằng số viết liền không tìm thấy.
-- Chỉ đổi những số sau khi bỏ ký tự không phải số còn đúng 10 số dạng 0xxxxxxxxx; số lạ giữ nguyên. Chạy lại an toàn.

UPDATE orders
SET ship_phone = normalized
FROM (
    SELECT id AS oid,
           CASE
               WHEN regexp_replace(ship_phone, '\D', '', 'g') ~ '^84[0-9]{9}$'
                   THEN '0' || substr(regexp_replace(ship_phone, '\D', '', 'g'), 3)
               ELSE regexp_replace(ship_phone, '\D', '', 'g')
           END AS normalized
    FROM orders
    WHERE ship_phone IS NOT NULL
) n
WHERE orders.id = n.oid
  AND n.normalized ~ '^0[0-9]{9}$'
  AND orders.ship_phone <> n.normalized;
