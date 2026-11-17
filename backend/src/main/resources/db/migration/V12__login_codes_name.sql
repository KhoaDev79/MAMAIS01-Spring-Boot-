-- Lưu họ tên người mới đăng ký kèm mã đăng nhập (user chưa có tài khoản nhập họ tên trước khi gửi mã).
ALTER TABLE login_codes ADD COLUMN IF NOT EXISTS first_name varchar(50);
ALTER TABLE login_codes ADD COLUMN IF NOT EXISTS last_name  varchar(50);
