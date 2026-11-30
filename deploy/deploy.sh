#!/usr/bin/env bash
# Deploy / cập nhật backend trên VM (chạy từ bất kỳ đâu trong repo):
#   bash deploy/deploy.sh            # kéo code mới nhất của nhánh hiện tại rồi build + chạy lại
#   bash deploy/deploy.sh --no-pull  # chỉ build + chạy lại với code đang có
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
COMPOSE=(docker compose -f deploy/docker-compose.prod.yml)

[ -f backend/.env ] || { echo "Thiếu backend/.env (copy từ backend/.env.example và điền giá trị thật)"; exit 1; }
[ -f deploy/.env ]  || { echo "Thiếu deploy/.env (copy từ deploy/.env.example)"; exit 1; }

if [ "${1:-}" != "--no-pull" ]; then
  echo "==> git pull"
  git pull --ff-only
fi

# Dọn trước khi build: image / build cache của các lần deploy trước tích lại làm đầy đĩa VM
# ("no space left on device" ở bước "exporting to image"). KHÔNG BAO GIỜ đụng tới volume (dữ liệu DB, Redis, chứng chỉ).
#  1. Xóa mọi image KHÔNG có container nào dùng (image backend cũ, image build-stage JDK…). Image đang chạy
#     (backend hiện tại, postgres, redis, caddy) được giữ → site không bị ảnh hưởng nếu build lỗi.
#  2. Build cache giữ tối đa ~1,5 GB (đủ cho thư viện Maven → build vẫn nhanh), phần còn lại xóa.
#  3. Đĩa vẫn còn < MIN_FREE_GB → xóa SẠCH build cache (lần build này tải lại thư viện Maven, chậm hơn nhưng chạy được).
#  4. Vẫn thiếu → dừng sớm với thông tin rõ ràng (thay vì build 2 phút rồi hỏng ở bước cuối).
MIN_FREE_GB="${MIN_FREE_GB:-3}"
free_gb() { df -Pk / | awk 'NR==2 {printf "%d", $4 / 1024 / 1024}'; }

echo "==> Đĩa trước khi dọn: $(df -h / | awk 'NR==2 {print $4 " trống / " $2}')"
docker system df || true

echo "==> Dọn image không dùng + build cache cũ"
docker image prune -af >/dev/null || true
docker container prune -f >/dev/null || true
# Docker mới đặt tên cờ là --reserved-space, bản cũ là --keep-storage; không có cờ nào → xóa cache > 24 giờ
docker builder prune -af --reserved-space 1.5gb >/dev/null 2>&1 \
  || docker builder prune -af --keep-storage 1.5gb >/dev/null 2>&1 \
  || docker builder prune -af --filter until=24h >/dev/null 2>&1 || true

if [ "$(free_gb)" -lt "$MIN_FREE_GB" ]; then
  echo "==> Đĩa còn $(free_gb) GB (< ${MIN_FREE_GB} GB): xóa toàn bộ build cache"
  docker builder prune -af >/dev/null 2>&1 || true
fi

echo "==> Đĩa sau khi dọn: $(df -h / | awk 'NR==2 {print $4 " trống / " $2}')"
if [ "$(free_gb)" -lt 2 ]; then
  echo "LỖI: đĩa VM chỉ còn $(free_gb) GB trống — không đủ để build image backend (cần ~2 GB)."
  echo "Dung lượng Docker:"; docker system df -v 2>/dev/null | head -40 || true
  echo "Thư mục lớn ngoài Docker (cần sudo để dọn): sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail"
  echo "Gợi ý: sudo journalctl --vacuum-size=200M ; hoặc tăng dung lượng đĩa VM (GCE: Edit boot disk → Size)."
  exit 1
fi

echo "==> Build image backend"
"${COMPOSE[@]}" build backend

echo "==> Khởi động / cập nhật các service"
"${COMPOSE[@]}" up -d --remove-orphans

echo "==> Chờ backend sẵn sàng"
for i in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' mamais01-backend 2>/dev/null || echo unknown)"
  if [ "$status" = "healthy" ]; then
    echo "Backend healthy."
    break
  fi
  if [ "$i" = 40 ]; then
    echo "Backend chưa healthy sau ~5 phút. Xem log: ${COMPOSE[*]} logs --tail=200 backend"
    exit 1
  fi
  sleep 8
done

# Sau khi chạy ổn: xóa image backend cũ vừa được thay (không còn container nào dùng) để lần deploy sau đủ chỗ
docker image prune -af >/dev/null || true
echo "==> Đĩa sau deploy: $(df -h / | awk 'NR==2 {print $4 " trống / " $2}')"
"${COMPOSE[@]}" ps
