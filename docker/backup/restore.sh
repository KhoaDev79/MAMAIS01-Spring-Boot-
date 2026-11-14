#!/bin/sh
# Khôi phục 1 bản sao lưu thành database TARGET mà KHÔNG xóa gì:
#   1) khôi phục vào database mới (TARGET_restore_<thời gian>), cấp quyền kết nối cho tài khoản ứng dụng;
#   2) đổi tên: TARGET hiện tại → TARGET_before_restore_<thời gian> (giữ làm phương án quay lui), database mới → TARGET.
# Khôi phục lỗi ở bước 1 → TARGET không bị đụng tới. Dùng: restore.sh file.dump TARGET
set -eu
export PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD"
DIR="${BACKUP_DIR:-/backups}"
FILE="$1"; TARGET="$2"
case "$FILE" in /*) ;; *) FILE="$DIR/$FILE" ;; esac
TS=$(date +%Y%m%d%H%M%S)
NEW="${TARGET}_restore_$TS"
OLD="${TARGET}_before_restore_$TS"

if ! (cd "$(dirname "$FILE")" && sha256sum -c "$(basename "$FILE").sha256" > /dev/null 2>&1); then
  echo "LỖI: file sao lưu bị HỎNG hoặc bị sửa (mã SHA-256 không khớp) — không khôi phục, database $TARGET KHÔNG bị thay đổi"; exit 1
fi
createdb "$NEW"
if ! pg_restore --no-password --exit-on-error -d "$NEW" "$FILE"; then
  dropdb --if-exists "$NEW"
  echo "LỖI: khôi phục thất bại — database $TARGET KHÔNG bị thay đổi"; exit 1
fi
[ -n "${APP_DB_USER:-}" ] && psql -qAt -d "$NEW" -c "GRANT CONNECT ON DATABASE \"$NEW\" TO \"$APP_DB_USER\""

HAD_OLD=$(psql -qAt -d postgres -c "SELECT count(*) FROM pg_database WHERE datname = '$TARGET'")
psql -qAt -d postgres -v ON_ERROR_STOP=1 > /dev/null <<SQL
SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE datname IN ('$TARGET', '$NEW') AND pid <> pg_backend_pid();
SELECT format('ALTER DATABASE %I RENAME TO %I', '$TARGET', '$OLD') WHERE EXISTS (SELECT 1 FROM pg_database WHERE datname = '$TARGET') \gexec
ALTER DATABASE "$NEW" RENAME TO "$TARGET";
SQL
if [ "$HAD_OLD" = "1" ]; then
  echo "Khôi phục xong: $TARGET ← $(basename "$FILE"). Bản trước khi khôi phục giữ ở database $OLD (xóa khi chắc chắn không cần)."
else
  echo "Khôi phục xong: $TARGET ← $(basename "$FILE") (database mới)."
fi
