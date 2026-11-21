#!/bin/bash
# Stack E2E CÔ LẬP (không đụng MongoDB Atlas / dữ liệu thật, không gửi email thật):
#   PostgreSQL :55432, Redis :56379, MongoDB :57017 (container e2e-*), backend :8090, frontend :3001.
# Dùng:  frontend/e2e/local-stack.sh up   |   frontend/e2e/local-stack.sh down
# Backend + frontend chạy từ BẢN SAO mã nguồn trong $WORK (không ghi vào backend/target hay frontend/.next).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="${E2E_WORK:-${TMPDIR:-/tmp}/mamais01-e2e}"
mkdir -p "$WORK"

up() {
  docker network create e2e-net >/dev/null 2>&1 || true
  docker run -d --name e2e-postgres --network e2e-net --env-file "$ROOT/backend/.env" -e TZ=UTC \
    -p 127.0.0.1:55432:5432 -v "$ROOT/docker/postgres/initdb:/docker-entrypoint-initdb.d:ro" postgres:16.8-alpine
  docker run -d --name e2e-redis --network e2e-net -p 127.0.0.1:56379:6379 redis:7.4.2-alpine redis-server --requirepass e2epass
  docker run -d --name e2e-mongo --network e2e-net -p 127.0.0.1:57017:27017 mongo:7.0.14 --replSet rs0 --bind_ip_all
  sleep 6
  docker exec e2e-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})' || true

  rsync -a --delete --exclude target --exclude .env "$ROOT/backend/" "$WORK/be/"
  (cd "$WORK/be" && ./mvnw -q -B package -DskipTests)
  (
    set -a; source "$ROOT/backend/.env"; set +a
    export PORT=8090 POSTGRES_HOST=localhost POSTGRES_PORT=55432 REDIS_HOST=localhost REDIS_PORT=56379 REDIS_PASSWORD=e2epass
    export MONGODB_URI="mongodb://localhost:57017/e2e_shop?directConnection=true"
    export EMAIL_USER=e2e@example.test EMAIL_PASS=x SPRING_MAIL_HOST=127.0.0.1 SPRING_MAIL_PORT=2   # email không gửi được ra ngoài
    export GEMINI_API_KEY=dummy-e2e CHATBOT_KNOWLEDGE_ENABLED=false CLOUDINARY_CLOUD_NAME= CLOUDINARY_API_KEY= CLOUDINARY_API_SECRET=
    export CORS_ALLOWED_ORIGINS=http://localhost:3001 INVENTORY_RECONCILIATION_ENABLED=false
    export LOGIN_MAX_PER_IP=1000 RL_ORDER_PER_10MIN=1000 RL_ORDER_PER_DAY=10000 RL_TRACK_PER_10MIN=1000 RL_COUPON_PER_10MIN=1000
    cd "$WORK/be" && nohup java -jar target/backend-0.0.1-SNAPSHOT.jar > "$WORK/be.log" 2>&1 &
  )

  mkdir -p "$WORK/fe"
  rsync -a --delete --exclude .next --exclude .env.local --exclude e2e "$ROOT/frontend/" "$WORK/fe/"
  (cd "$WORK/fe" && NEXT_PUBLIC_API_URL=http://localhost:8090/api NEXT_PUBLIC_SITE_URL=http://localhost:3001 \
    nohup npx next dev -p 3001 > "$WORK/fe.log" 2>&1 &)

  until curl -sf http://localhost:8090/actuator/health >/dev/null; do sleep 2; done
  # Admin TEST (mật khẩu E2eAdmin#2026, hash bcrypt bên dưới) tạo thẳng trong PostgreSQL TEST
  docker exec -i e2e-postgres sh -c 'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
INSERT INTO users (id, name, email, password_hash, role, auth_provider)
SELECT substr(md5(random()::text), 1, 24), 'E2E Admin', 'e2e-admin@example.test',
       '$2a$12$BKeaDJ1zPNgb6rQJh22eYuscn8a5fJUcFRIUdGKs0eEYrOJekBuW2', 'admin', 'local'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'e2e-admin@example.test');
UPDATE users SET role = 'admin' WHERE email = 'e2e-admin@example.test';
SQL
  until curl -sf http://localhost:3001/help >/dev/null; do sleep 2; done
  echo "Stack E2E sẵn sàng: http://localhost:3001 (API http://localhost:8090/api)"
}

down() {
  pkill -f "$WORK/be" 2>/dev/null || true; pkill -f "backend-0.0.1-SNAPSHOT.jar" 2>/dev/null || true
  pkill -f "next dev -p 3001" 2>/dev/null || true
  docker rm -f e2e-postgres e2e-redis e2e-mongo >/dev/null 2>&1 || true
  docker network rm e2e-net >/dev/null 2>&1 || true
}

"${1:-up}"
