-- Nghiệp vụ: mỗi khách có ĐÚNG 1 địa chỉ mặc định khi có ít nhất 1 địa chỉ (dùng để điền sẵn khi thanh toán).
--
-- 1) Sửa dữ liệu cũ bị lỗi 2.3a (cờ mặc định từng bị mất khi lưu):
--    - khách có địa chỉ nhưng không có địa chỉ mặc định → địa chỉ đầu tiên (position nhỏ nhất) thành mặc định;
--    - khách có nhiều địa chỉ mặc định → chỉ giữ địa chỉ đầu tiên.
WITH ranked AS (
    SELECT id,
           row_number() OVER (PARTITION BY user_id ORDER BY is_default DESC, position ASC) AS rn
    FROM user_addresses
)
UPDATE user_addresses a
SET is_default = (r.rn = 1)
FROM ranked r
WHERE a.id = r.id
  AND a.is_default IS DISTINCT FROM (r.rn = 1);

-- 2) Ràng buộc ở mức cơ sở dữ liệu: tối đa 1 địa chỉ mặc định / khách.
--    Dùng EXCLUDE ... DEFERRABLE (chỉ mục unique có điều kiện không hoãn được) vì khi khách lưu lại danh sách,
--    Hibernate thêm dòng mới trước khi xóa dòng cũ; kiểm tra lúc COMMIT nên không báo trùng giả.
ALTER TABLE user_addresses
    ADD CONSTRAINT ex_user_addresses_one_default
        EXCLUDE USING btree (user_id WITH =) WHERE (is_default)
        DEFERRABLE INITIALLY DEFERRED;
