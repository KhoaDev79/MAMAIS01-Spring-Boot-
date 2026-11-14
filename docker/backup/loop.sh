#!/bin/sh
# Dịch vụ sao lưu tự động: mỗi ngày lúc BACKUP_AT (giờ theo TZ của container, mặc định Asia/Ho_Chi_Minh).
# Lỗi 1 lần sao lưu không làm dừng dịch vụ; lần sau vẫn chạy.
set -u
AT="${BACKUP_AT:-03:00}"
echo "Sao lưu tự động PostgreSQL: mỗi ngày lúc $AT ($TZ), giữ ${BACKUP_KEEP:-7} bản trong /backups"
while true; do
  now=$(date +%s)
  next=$(date -d "$(date +%Y-%m-%d) $AT" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  sleep $((next - now))
  sh /backup/backup.sh || echo "LỖI: sao lưu lúc $(date) thất bại — kiểm tra log"
done
