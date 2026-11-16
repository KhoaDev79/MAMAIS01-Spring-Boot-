-- Đăng nhập không mật khẩu: nhập email → nhận mã 6 số → đăng nhập (email chưa có tài khoản thì tạo luôn).

-- Tài khoản tạo bằng mã email: auth_provider = 'email' (chưa đặt mật khẩu; password_hash là chuỗi ngẫu nhiên đã băm)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_auth_provider_check;
ALTER TABLE users ADD CONSTRAINT users_auth_provider_check CHECK (auth_provider IN ('local', 'google', 'email'));

-- Đồng ý nhận email ưu đãi (ô "Nhận tin ưu đãi qua email" lúc đăng nhập); mặc định KHÔNG đồng ý
ALTER TABLE users ADD COLUMN marketing_opt_in boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN marketing_opt_in_at timestamptz;

-- Mã đăng nhập đang chờ: mỗi email tối đa 1 mã (gửi mã mới thì mã cũ mất hiệu lực).
-- Lưu mã DẠNG BĂM (BCrypt), không lưu số thật. Email chưa có tài khoản vẫn có dòng ở đây cho tới khi nhập đúng mã.
CREATE TABLE login_codes (
    email       varchar(254) PRIMARY KEY,
    code_hash   varchar(100) NOT NULL,
    expires_at  timestamptz  NOT NULL,
    attempts    integer      NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    created_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_login_codes_expires_at ON login_codes (expires_at);
