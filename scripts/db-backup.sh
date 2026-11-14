#!/bin/sh
# Sao lưu PostgreSQL NGAY (ngoài lịch tự động 03:00) — ví dụ trước khi nâng cấp / chạy migration.
# File lưu ở backups/postgres/ (không commit lên git). Chạy từ thư mục gốc dự án: sh scripts/db-backup.sh
set -eu
cd "$(dirname "$0")/.."
docker compose up -d db-backup > /dev/null 2>&1
docker compose exec -T db-backup sh /backup/backup.sh
