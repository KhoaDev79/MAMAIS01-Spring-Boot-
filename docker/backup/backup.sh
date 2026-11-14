#!/bin/sh
# Sao lưu PostgreSQL (chạy TRONG container db-backup). Định dạng custom của pg_dump (-Fc): nén, khôi phục chọn lọc được.
# Ghi ra file .part rồi mới đổi tên → không bao giờ có file sao lưu dở dang mang tên hợp lệ.
# Kiểm tra file đọc được (pg_restore --list) + ghi mã SHA-256 để phát hiện file hỏng; giữ BACKUP_KEEP bản mới nhất.
set -eu
export PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD" PGDATABASE="$POSTGRES_DB"
DIR="${BACKUP_DIR:-/backups}"
KEEP="${BACKUP_KEEP:-7}"
NAME="${POSTGRES_DB}-$(date +%Y%m%d-%H%M%S).dump"

pg_dump --format=custom --compress=6 --no-password --file="$DIR/$NAME.part"
pg_restore --list "$DIR/$NAME.part" > /dev/null
mv "$DIR/$NAME.part" "$DIR/$NAME"
(cd "$DIR" && sha256sum "$NAME" > "$NAME.sha256")

ls -1t "$DIR"/"$POSTGRES_DB"-*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do
  rm -f "$old" "$old.sha256"
done
echo "Sao lưu xong: $NAME ($(du -h "$DIR/$NAME" | cut -f1)), giữ $KEEP bản gần nhất"
