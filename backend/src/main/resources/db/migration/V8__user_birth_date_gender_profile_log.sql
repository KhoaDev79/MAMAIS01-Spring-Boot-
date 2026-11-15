-- V8 (task 9.1): hồ sơ khách — ngày sinh, giới tính + nhật ký đổi thông tin.
--   birth_date : khách tự đặt ĐƯỢC 1 LẦN (dùng cho voucher sinh nhật — chống đổi liên tục để nhận quà nhiều lần);
--                muốn đổi thì liên hệ shop (admin sửa). Không ở tương lai, không trước 1900.
--   gender     : male | female | other | undisclosed (không muốn tiết lộ); NULL = chưa cập nhật.
ALTER TABLE users ADD COLUMN birth_date date;
ALTER TABLE users ADD COLUMN gender varchar(20);
ALTER TABLE users ADD CONSTRAINT ck_users_gender CHECK (gender IS NULL OR gender IN ('male', 'female', 'other', 'undisclosed'));
ALTER TABLE users ADD CONSTRAINT ck_users_birth_date CHECK (birth_date IS NULL OR birth_date >= DATE '1900-01-01');

-- Nhật ký đổi thông tin quan trọng (họ tên, ngày sinh, giới tính, SĐT, email): ai đổi, từ → tới, lúc nào.
-- Chỉ thêm, không sửa / xóa — để chăm sóc khách hàng tra cứu, giải quyết khiếu nại. Xóa tài khoản → xóa theo.
CREATE TABLE user_profile_changes (
    id          bigint       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     varchar(24)  NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    field       varchar(30)  NOT NULL,
    old_value   text,
    new_value   text,
    changed_by  varchar(64)  NOT NULL,        -- id tài khoản thực hiện (chính khách hoặc admin)
    changed_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_user_profile_changes_user ON user_profile_changes (user_id, changed_at);
