-- Khi khách cập nhật danh sách địa chỉ, ứng dụng thay toàn bộ danh sách trong 1 giao dịch.
-- Hibernate có thể INSERT dòng mới trước khi DELETE dòng cũ, làm ràng buộc UNIQUE (user_id, position)
-- báo trùng tạm thời. Kiểm tra ràng buộc ở thời điểm COMMIT (DEFERRABLE INITIALLY DEFERRED) vẫn đảm bảo
-- dữ liệu cuối cùng không trùng, nhưng không lỗi giả trong lúc thay danh sách.
ALTER TABLE user_addresses DROP CONSTRAINT ux_user_addresses_position;
ALTER TABLE user_addresses
    ADD CONSTRAINT ux_user_addresses_position UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED;
