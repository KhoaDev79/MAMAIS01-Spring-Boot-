#!/usr/bin/env bash
# Chuẩn bị VM Debian mới (chạy MỘT lần, bằng user thường có sudo):
#   bash deploy/setup-vm.sh
# Cài Docker + Compose, tạo swap 2 GB (build Maven tốn RAM).
set -euo pipefail

echo "==> Cập nhật hệ thống"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y ca-certificates curl git

echo "==> Cài Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"

echo "==> Tạo swap 2 GB"
if ! sudo swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
  echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf >/dev/null
  sudo sysctl -p /etc/sysctl.d/99-swappiness.conf
fi

echo
echo "Xong. Đăng xuất SSH rồi vào lại để dùng lệnh docker không cần sudo."
docker --version || true
