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

# Dọn trước khi build: image/build cache cũ của các lần deploy trước tích lại làm đầy đĩa VM
# ("no space left on device"). Chỉ xóa image không dùng + build cache không dùng > 3 ngày
# (cache thư viện Maven dùng mỗi lần build nên vẫn được giữ). KHÔNG đụng tới volume (dữ liệu DB).
echo "==> Dọn image / build cache cũ"
docker image prune -f >/dev/null || true
docker builder prune -af --filter until=72h >/dev/null || true
df -h / | tail -1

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

docker image prune -f >/dev/null
"${COMPOSE[@]}" ps
