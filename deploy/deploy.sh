#!/usr/bin/env bash
# Deploy / cập nhật backend trên VM (chạy từ bất kỳ đâu trong repo).
#
# Cách CI dùng (image build sẵn trên GitHub Actions, VM KHÔNG build — VM nhỏ, đĩa 10 GB không đủ chỗ build Java):
#   bash deploy/deploy.sh --prepare             # 1. dọn đĩa để có chỗ nhận image mới
#   (CI: docker save | ssh | docker load)       # 2. chuyển image mamais01-backend:latest lên VM
#   bash deploy/deploy.sh --no-pull --no-build  # 3. chạy lại bằng image vừa nhận
#
# Chạy tay trên VM (build ngay trên VM, cần ~2 GB trống):
#   bash deploy/deploy.sh            # kéo code mới nhất của nhánh hiện tại rồi build + chạy lại
#   bash deploy/deploy.sh --no-pull  # chỉ build + chạy lại với code đang có
#
# KHÔNG BAO GIỜ đụng tới volume (dữ liệu PostgreSQL, Redis, chứng chỉ HTTPS).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
COMPOSE=(docker compose -f deploy/docker-compose.prod.yml)
IMAGE="mamais01-backend:latest"

PULL=1 BUILD=1 PREPARE=0
for arg in "$@"; do
  case "$arg" in
    --no-pull) PULL=0 ;;
    --no-build) BUILD=0 ;;
    --prepare) PREPARE=1 ;;
    *) echo "Tham số không hợp lệ: $arg"; exit 2 ;;
  esac
done

free_mb() { df -Pk / | awk 'NR==2 {printf "%d", $4 / 1024}'; }
disk() { df -h / | awk 'NR==2 {print $4 " trống / " $2}'; }

# Dừng với thông tin rõ ràng khi đĩa không đủ (thay vì build / nạp image vài phút rồi hỏng ở bước cuối)
need_space() {
  local need_mb="$1" what="$2"
  [ "$(free_mb)" -ge "$need_mb" ] && return 0
  echo "LỖI: đĩa VM chỉ còn $(free_mb) MB trống — không đủ để $what (cần ~${need_mb} MB)."
  echo "Dung lượng Docker:"; docker system df || true
  echo "Xem thư mục lớn ngoài Docker: sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail"
  echo "Gợi ý: sudo journalctl --vacuum-size=100M ; sudo apt-get clean ; hoặc tăng dung lượng đĩa VM (GCE: Disks → Edit → Size)."
  exit 1
}

# Dọn image / build cache của các lần deploy trước. Image đang có container dùng (backend đang chạy, postgres,
# redis, caddy) được giữ → website không bị ảnh hưởng nếu bước sau lỗi.
cleanup() {
  echo "==> Đĩa trước khi dọn: $(disk)"
  docker system df || true
  echo "==> Dọn image không dùng + build cache"
  docker container prune -f >/dev/null || true
  docker image prune -af >/dev/null || true
  if [ "$BUILD" = 1 ] && [ "$PREPARE" = 0 ]; then
    # build trên VM: giữ ~1,5 GB cache (thư viện Maven) cho build nhanh; đĩa < 3 GB thì xóa sạch
    docker builder prune -af --reserved-space 1.5gb >/dev/null 2>&1 \
      || docker builder prune -af --keep-storage 1.5gb >/dev/null 2>&1 \
      || docker builder prune -af --filter until=24h >/dev/null 2>&1 || true
    if [ "$(free_mb)" -lt 3072 ]; then docker builder prune -af >/dev/null 2>&1 || true; fi
  else
    docker builder prune -af >/dev/null 2>&1 || true # image build ở GitHub → VM không cần build cache
  fi
  echo "==> Đĩa sau khi dọn: $(disk)"
}

# ---- Chuẩn bị (CI gọi trước khi chuyển image lên) ----
if [ "$PREPARE" = 1 ]; then
  cleanup
  need_space 700 "nhận image backend mới (~250 MB nén, ~450 MB khi giải nén)"
  exit 0
fi

[ -f backend/.env ] || { echo "Thiếu backend/.env (copy từ backend/.env.example và điền giá trị thật)"; exit 1; }
[ -f deploy/.env ]  || { echo "Thiếu deploy/.env (copy từ deploy/.env.example)"; exit 1; }

if [ "$PULL" = 1 ]; then
  echo "==> git pull"
  git pull --ff-only
fi

if [ "$BUILD" = 1 ]; then
  cleanup
  need_space 2048 "build image backend trên VM"
  echo "==> Build image backend"
  "${COMPOSE[@]}" build backend
  UP_ARGS=(up -d --remove-orphans)
else
  # image đã được CI nạp sẵn — KHÔNG prune -a ở đây (image mới chưa có container nào dùng → sẽ bị xóa mất)
  docker image inspect "$IMAGE" >/dev/null 2>&1 || { echo "Không có image $IMAGE trên VM (bước chuyển image lỗi?)"; exit 1; }
  echo "==> Dùng image build sẵn: $(docker image inspect -f '{{.Id}} · tạo lúc {{.Created}}' "$IMAGE")"
  UP_ARGS=(up -d --no-build --remove-orphans)
fi

echo "==> Khởi động / cập nhật các service"
"${COMPOSE[@]}" "${UP_ARGS[@]}"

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

# Chạy ổn rồi: image backend cũ vừa được thay không còn container dùng → xóa để lần sau đủ chỗ
docker image prune -af >/dev/null || true
echo "==> Đĩa sau deploy: $(disk)"
"${COMPOSE[@]}" ps
