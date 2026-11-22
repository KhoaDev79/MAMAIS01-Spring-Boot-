# Chạy backend trên VM Google Cloud (Docker)

Caddy (HTTPS, cổng 80/443) → backend:8080 → PostgreSQL + Redis (trong Docker), MongoDB Atlas (ngoài).
Cần HTTPS vì frontend trên Vercel không gọi được API `http://`.

## 1. Mở cổng 80/443 (một lần)

Trên trang VM → **Edit** → Networking → tick **Allow HTTP traffic** và **Allow HTTPS traffic** → Save.

Ghi lại **External IP** của VM, vd. `34.87.10.20`. Tên miền sẽ là `34-87-10-20.sslip.io` (không cần mua domain).

MongoDB Atlas → Network Access → thêm IP của VM (hoặc `0.0.0.0/0`).

## 2. Cài trên VM (một lần)

Bấm **SSH** trên trang VM, rồi:

```bash
git clone https://github.com/KhoaDev79/MAMAIS01-Spring-Boot-.git mamais01
cd mamais01
bash deploy/setup-vm.sh
exit   # rồi SSH vào lại
```

Tạo `backend/.env` trên VM: `nano ~/mamais01/backend/.env` rồi dán nội dung `backend/.env` ở máy mình vào.
Sửa `CORS_ALLOWED_ORIGINS` thêm domain Vercel, vd. `https://mamais-01.vercel.app`.

Tạo `deploy/.env`:

```bash
cd ~/mamais01
echo "API_DOMAIN=34-87-10-20.sslip.io" > deploy/.env   # thay bằng IP của VM
```

## 3. Chạy

```bash
bash deploy/deploy.sh
```

Kiểm tra: mở `https://34-87-10-20.sslip.io/actuator/health` → `{"status":"UP"}`.

Trên Vercel: đặt `NEXT_PUBLIC_API_URL=https://34-87-10-20.sslip.io/api` → Redeploy.

## Lệnh hay dùng

```bash
bash deploy/deploy.sh                                          # cập nhật code mới
docker compose -f deploy/docker-compose.prod.yml logs -f backend
docker compose -f deploy/docker-compose.prod.yml down          # tắt
```

Lưu ý: IP ngoài của VM có thể đổi khi Stop/Start VM → phải sửa `deploy/.env` và Vercel theo IP mới.
