#!/bin/sh
# Tạo (hoặc cập nhật mật khẩu) tài khoản PostgreSQL dành cho ỨNG DỤNG.
#
# Phân quyền:
#   - POSTGRES_USER (mamais01_owner): chủ sở hữu database, CHỈ Flyway dùng để tạo / sửa bảng.
#   - APP_DB_USER   (mamais01_app):   ứng dụng dùng; chỉ đọc / thêm / sửa / xóa DỮ LIỆU
#                                      (quyền trên bảng được cấp trong Flyway callback afterMigrate.sql).
#
# Tự chạy khi container PostgreSQL khởi tạo lần đầu (thư mục /docker-entrypoint-initdb.d).
# Với database đã có sẵn, chạy tay (an toàn khi chạy lại nhiều lần):
#   docker compose exec postgres sh /docker-entrypoint-initdb.d/10-create-app-role.sh
set -eu

: "${APP_DB_USER:?Chưa đặt APP_DB_USER trong backend/.env}"
: "${APP_DB_PASSWORD:?Chưa đặt APP_DB_PASSWORD trong backend/.env}"

psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
     -v app_user="$APP_DB_USER" -v app_password="$APP_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN', :'app_user')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L',
              :'app_user', :'app_password') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), :'app_user') \gexec
SQL

echo "Tài khoản ứng dụng '$APP_DB_USER' đã sẵn sàng."
