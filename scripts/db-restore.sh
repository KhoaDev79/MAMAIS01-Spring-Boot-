#!/bin/sh
# Khôi phục CSDL từ 1 bản sao lưu. Dùng: sh scripts/db-restore.sh <tên-file.dump> [database]
#   - Mặc định khôi phục vào database ĐANG CHẠY của website: tạm dừng backend, hỏi xác nhận,
#     database hiện tại được ĐỔI TÊN (không xóa) để quay lui được, rồi bật lại backend.
#   - Truyền tên database khác để khôi phục thử mà không ảnh hưởng website.
set -eu
cd "$(dirname "$0")/.."
FILE="${1:?Thiếu tên file sao lưu (xem thư mục backups/postgres)}"
docker compose up -d db-backup > /dev/null 2>&1
LIVE=$(docker compose exec -T db-backup sh -c 'printf %s "$POSTGRES_DB"')
TARGET="${2:-$LIVE}"
if [ "$TARGET" = "$LIVE" ]; then
  echo "SẮP KHÔI PHỤC database ĐANG CHẠY '$LIVE' từ $FILE."
  echo "Website sẽ tạm dừng trong lúc khôi phục; dữ liệu phát sinh SAU lúc sao lưu sẽ không có trong database mới"
  echo "(database hiện tại được giữ lại dưới tên ${LIVE}_before_restore_<thời gian>)."
  printf "Gõ KHOI PHUC để tiếp tục: "; read -r ok
  [ "$ok" = "KHOI PHUC" ] || { echo "Đã hủy."; exit 1; }
  docker compose stop backend
  trap 'docker compose start backend > /dev/null' EXIT
fi
docker compose exec -T db-backup sh /backup/restore.sh "$FILE" "$TARGET"
