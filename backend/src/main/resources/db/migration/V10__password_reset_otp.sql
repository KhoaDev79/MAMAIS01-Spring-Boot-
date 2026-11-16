-- Quên mật khẩu bằng mã 6 số (OTP) + đăng xuất mọi thiết bị sau khi đổi mật khẩu.
-- reset_password_token / reset_password_expire đã có từ V1: token lưu mã DẠNG BĂM (BCrypt), không lưu số thật.

-- Số lần nhập sai mã hiện tại (tối đa 5 thì mã bị hủy)
ALTER TABLE users ADD COLUMN reset_password_attempts integer NOT NULL DEFAULT 0;

-- Lần đổi mật khẩu gần nhất: mọi JWT cấp TRƯỚC thời điểm này bị từ chối (đăng xuất các thiết bị khác)
ALTER TABLE users ADD COLUMN password_changed_at timestamptz;
