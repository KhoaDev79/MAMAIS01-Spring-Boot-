#!/bin/sh
# Thử khôi phục THẬT 1 bản sao lưu vào CSDL tạm, đối chiếu số dòng mọi bảng + tổng tiền / tồn kho với CSDL đang chạy,
# rồi xóa CSDL tạm. Không đụng tới dữ liệu thật. Dùng: sh scripts/db-verify-backup.sh [tên-file.dump]  (mặc định bản mới nhất)
set -eu
cd "$(dirname "$0")/.."
docker compose up -d db-backup > /dev/null 2>&1
docker compose exec -T db-backup sh /backup/verify.sh "$@"
