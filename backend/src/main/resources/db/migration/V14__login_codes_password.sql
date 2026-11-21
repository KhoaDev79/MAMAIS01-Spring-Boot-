-- Đăng ký bằng mật khẩu phải xác minh email (chống dò email đã đăng ký + chống chiếm trước tài khoản):
-- /api/auth/register chỉ lưu đăng ký TẠM (họ tên + mật khẩu ĐÃ BĂM) kèm mã gửi về email; nhập đúng mã thì tài khoản mới
-- được tạo với mật khẩu đó. Gửi mã đăng nhập thường cho cùng email sẽ xóa mật khẩu tạm (kẻ gian không cài được mật khẩu).
ALTER TABLE login_codes ADD COLUMN IF NOT EXISTS password_hash varchar(100);

-- Email đã được chủ sở hữu xác minh chưa (nhập đúng mã email / đăng nhập Google).
-- Tài khoản mật khẩu cũ (đăng ký không xác minh) = false: lần đầu chủ email chứng minh sở hữu, mật khẩu cũ (có thể do
-- kẻ gian đặt trước) bị thu hồi. Tài khoản Google / mã email đã xác minh sẵn.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
UPDATE users SET email_verified = true WHERE auth_provider IN ('google', 'email') AND NOT email_verified;
