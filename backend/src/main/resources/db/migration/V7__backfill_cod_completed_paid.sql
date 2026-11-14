-- V7 (task 5.8): áp quy tắc C3 cho DỮ LIỆU CŨ — đơn COD đã giao thành công (completed) = đã thu tiền.
-- Các đơn này hoàn tất trước khi có C3 (task 5.4) nên vẫn ghi "chưa thu" → làm doanh thu thực thu (E5) thấp hơn thực tế.
-- Mỗi đơn được bổ sung: trạng thái thanh toán "paid", 1 dòng lịch sử (người thực hiện: system, kèm lý do) và
-- cập nhật lần thanh toán (paid_at = lúc giao hàng). Đơn đã hủy / chuyển khoản / đang xử lý KHÔNG bị đụng tới.
-- Chạy lại an toàn: chỉ chọn đơn còn đúng điều kiện.

CREATE TEMP TABLE c3_backfill ON COMMIT DROP AS
SELECT id, coalesce(delivered_at, updated_at) AS paid_at
FROM orders
WHERE order_status = 'completed' AND payment_method = 'cod' AND payment_status = 'pending';

UPDATE orders o
SET payment_status = 'paid', updated_at = now(), version = o.version + 1
FROM c3_backfill b
WHERE o.id = b.id;

INSERT INTO order_status_history (order_id, from_status, to_status, from_payment_status, to_payment_status, changed_by, note, changed_at)
SELECT id, 'completed', 'completed', 'pending', 'paid', 'system',
       'C3: đơn COD đã giao thành công → đã thu tiền (bổ sung cho dữ liệu trước khi có quy tắc)', now()
FROM c3_backfill;

UPDATE payments p
SET status = 'paid', paid_at = b.paid_at, updated_at = now()
FROM c3_backfill b
WHERE p.order_id = b.id AND p.status = 'pending';
