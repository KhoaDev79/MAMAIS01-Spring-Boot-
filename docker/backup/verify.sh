#!/bin/sh
# THỬ KHÔI PHỤC THẬT 1 bản sao lưu vào CSDL tạm rồi đối chiếu với CSDL đang chạy: số dòng mọi bảng + các tổng tiền /
# tồn kho. Xong thì xóa CSDL tạm. Thoát 1 nếu file hỏng / khôi phục lỗi / lệch số liệu.
# Dùng: verify.sh [file.dump]  (mặc định bản mới nhất)
set -eu
export PGUSER="$POSTGRES_USER" PGPASSWORD="$POSTGRES_PASSWORD"
DIR="${BACKUP_DIR:-/backups}"
FILE="${1:-$(ls -1t "$DIR"/"$POSTGRES_DB"-*.dump | head -n 1)}"
case "$FILE" in /*) ;; *) FILE="$DIR/$FILE" ;; esac
TMP="${POSTGRES_DB}_verify_$(date +%Y%m%d%H%M%S)"

echo "Kiểm tra bản sao lưu: $(basename "$FILE")"
if ! (cd "$(dirname "$FILE")" && sha256sum -c "$(basename "$FILE").sha256" > /dev/null 2>&1); then
  echo "KẾT QUẢ: LỖI — file sao lưu bị HỎNG hoặc bị sửa (mã SHA-256 không khớp). KHÔNG dùng bản này."; exit 1
fi
echo "  Mã SHA-256: khớp (file không hỏng)"
createdb "$TMP"
trap 'dropdb --if-exists "$TMP"' EXIT
pg_restore --no-password --exit-on-error -d "$TMP" "$FILE"
echo "  Khôi phục vào CSDL tạm: thành công"

QUERY="
SELECT string_agg(t, E'\n' ORDER BY t) FROM (
  SELECT format('%-28s %s', table_name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I', table_name), false, true, '')))[1]::text) AS t
  FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  UNION ALL SELECT format('%-28s %s', 'Σ orders.total_price', coalesce(sum(total_price), 0)) FROM orders
  UNION ALL SELECT format('%-28s %s', 'Σ payments.amount (paid)', coalesce(sum(amount), 0)) FROM payments WHERE status = 'paid'
  UNION ALL SELECT format('%-28s %s', 'Σ product_variants.stock', coalesce(sum(stock), 0)) FROM product_variants
  UNION ALL SELECT format('%-28s %s', 'coupons.used_count', coalesce(sum(used_count), 0)) FROM coupons
  UNION ALL SELECT format('%-28s %s', 'flyway phiên bản', max(version::int)) FROM flyway_schema_history WHERE version IS NOT NULL
) x;"
psql -qAt -d "$TMP" -c "$QUERY" > /tmp/restored.txt
psql -qAt -d "$POSTGRES_DB" -c "$QUERY" > /tmp/live.txt
echo "  Đối chiếu (bản khôi phục | CSDL đang chạy):"
paste -d'|' /tmp/restored.txt /tmp/live.txt | awk -F'|' '{ split($2, b, /  +/); mark = ($1 == $2) ? "khớp" : "KHÁC → " b[2]; printf "    %-40s %s\n", $1, mark }'
if cmp -s /tmp/restored.txt /tmp/live.txt; then
  echo "KẾT QUẢ: bản sao lưu khôi phục được, số liệu KHỚP CSDL đang chạy"
else
  echo "KẾT QUẢ: có khác biệt (bình thường nếu có dữ liệu mới SAU lúc sao lưu — so thời điểm sao lưu trong tên file)"
  exit 1
fi
