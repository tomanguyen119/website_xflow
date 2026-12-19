#!/usr/bin/env bash
# xFlow AI website – production installer for Ubuntu 22.04 / 24.04.
#
# Run as root from the extracted package folder (e.g. /opt/xflow):
#   sudo bash deploy/install.sh
#
# Non-interactive use: set the variables below in the environment, e.g.
#   sudo DOMAIN=xflow.vn LE_EMAIL=it@xflow.vn ADMIN_EMAIL=admin@xflow.vn bash deploy/install.sh
#
# What it does (safe to run again; existing .env, database and certificates are kept):
#   1. installs Docker Engine + compose plugin, nginx and certbot
#   2. creates .env with generated SQL Server and first-admin passwords
#   3. builds and starts SQL Server + the website (docker compose)
#   4. obtains a Let's Encrypt certificate and configures nginx (HTTPS, www -> apex redirect)
#   5. installs a daily backup job (02:00, 14 days retention)
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DOMAIN="${DOMAIN:-xflow.vn}"
WITH_WWW="${WITH_WWW:-yes}"          # also serve/redirect www.<domain>
LE_EMAIL="${LE_EMAIL:-}"             # Let's Encrypt account e-mail (expiry notices)
ADMIN_EMAIL="${ADMIN_EMAIL:-}"       # first Super Admin login
SKIP_SSL="${SKIP_SSL:-no}"           # yes = HTTP only (testing before DNS points to this server)

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m[!] %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31m[x] %s\033[0m\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "Run as root: sudo bash deploy/install.sh"
[[ -f "$APP_DIR/docker-compose.yml" ]] || die "docker-compose.yml not found in $APP_DIR"
. /etc/os-release
[[ "${ID:-}" == "ubuntu" ]] || warn "Tested on Ubuntu 22.04/24.04; detected ${PRETTY_NAME:-unknown}."

ask() { # ask VAR "Question" [default]
  local var=$1 q=$2 def=${3:-} val
  [[ -n "${!var:-}" ]] && return
  if [[ -t 0 ]]; then read -rp "$q${def:+ [$def]}: " val; else val=""; fi
  printf -v "$var" '%s' "${val:-$def}"
}
ask DOMAIN "Domain" "xflow.vn"
ask ADMIN_EMAIL "Email đăng nhập admin đầu tiên"
[[ "$SKIP_SSL" == "yes" ]] || ask LE_EMAIL "Email nhận thông báo SSL Let's Encrypt" "$ADMIN_EMAIL"
[[ "$ADMIN_EMAIL" == *@* ]] || die "ADMIN_EMAIL is required"
[[ "$SKIP_SSL" == "yes" || "$LE_EMAIL" == *@* ]] || die "LE_EMAIL is required"
NAMES=("$DOMAIN"); [[ "$WITH_WWW" == "yes" ]] && NAMES+=("www.$DOMAIN")

mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
(( mem_mb >= 3500 )) || warn "RAM ${mem_mb} MB: SQL Server needs >= 2 GB for itself; 4 GB+ recommended for the whole server."

# ---------------------------------------------------------------- 1. packages
log "Cài gói hệ thống (Docker, nginx, certbot)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg openssl nginx certbot cron >/dev/null
if ! docker compose version >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi
systemctl enable --now docker >/dev/null
docker compose version

# ---------------------------------------------------------------- 2. .env
cd "$APP_DIR"
ADMIN_PASSWORD_NEW=""
if [[ ! -f .env ]]; then
  log "Tạo file cấu hình .env"
  rnd() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "$1"; }
  SA_PW="$(rnd 24)Aa1!"
  ADMIN_PASSWORD_NEW="$(rnd 14)Aa1"
  sed -e "s|^MSSQL_SA_PASSWORD=.*|MSSQL_SA_PASSWORD=${SA_PW}|" \
      -e "s|^SITE_BASE_URL=.*|SITE_BASE_URL=https://${DOMAIN}|" \
      -e "s|^ADMIN_EMAIL=.*|ADMIN_EMAIL=${ADMIN_EMAIL}|" \
      -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=${ADMIN_PASSWORD_NEW}|" \
      -e "s|^SMTP_FROM_EMAIL=.*|SMTP_FROM_EMAIL=no-reply@${DOMAIN}|" \
      .env.example > .env
  [[ "$SKIP_SSL" == "yes" ]] && sed -i "s|^SITE_BASE_URL=.*|SITE_BASE_URL=http://${DOMAIN}|" .env
  chmod 600 .env
else
  log "Giữ nguyên file .env hiện có"
fi
mkdir -p backups
chown 10001:0 backups   # SQL Server container runs as uid 10001 and writes .bak files here
chmod 750 backups

# ---------------------------------------------------------------- 3. containers
log "Build và khởi động website (lần đầu mất 5–15 phút)"
docker compose up -d --build
APP_PORT=$(grep -E '^APP_PORT=' .env | cut -d= -f2); APP_PORT=${APP_PORT:-8080}
printf 'Chờ website sẵn sàng'
for _ in $(seq 1 90); do
  if curl -fs "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null; then echo " OK"; break; fi
  printf '.'; sleep 5
done
curl -fs "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null || { docker compose logs --tail 80 app; die "Website chưa chạy được, xem log ở trên."; }

# ---------------------------------------------------------------- 4. nginx + TLS
log "Cấu hình nginx cho ${NAMES[*]}"
mkdir -p /var/www/certbot
rm -f /etc/nginx/sites-enabled/default
SITE=/etc/nginx/sites-available/xflow.conf
if [[ "$SKIP_SSL" == "yes" || ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
  # Temporary HTTP site: serves ACME challenges (and the website itself when SKIP_SSL=yes).
  cat > "$SITE" <<NGINX
server {
    listen 80;
    server_name ${NAMES[*]};
    client_max_body_size 40m;
    server_tokens off;
    location /.well-known/acme-challenge/ { root /var/www/certbot; }
    location / {
        proxy_pass http://127.0.0.1:${APP_PORT};
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX
  ln -sf "$SITE" /etc/nginx/sites-enabled/xflow.conf
  nginx -t && systemctl reload nginx
fi

if [[ "$SKIP_SSL" != "yes" ]]; then
  if [[ ! -f "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" ]]; then
    log "Xin chứng chỉ SSL Let's Encrypt"
    CERT_ARGS=(); for n in "${NAMES[@]}"; do CERT_ARGS+=(-d "$n"); done
    certbot certonly --webroot -w /var/www/certbot "${CERT_ARGS[@]}" --cert-name "$DOMAIN" \
      --email "$LE_EMAIL" --agree-tos --no-eff-email -n \
      || die "Không xin được chứng chỉ. Kiểm tra DNS: bản ghi A của ${NAMES[*]} phải trỏ về IP máy chủ này và cổng 80 phải mở."
  fi
  sed -e "s/xflow\.vn/${DOMAIN}/g" -e "s/127\.0\.0\.1:8080/127.0.0.1:${APP_PORT}/" deploy/nginx/xflow.conf > "$SITE"
  if [[ "$WITH_WWW" != "yes" ]]; then
    # drop the www server block and www names
    python3 - "$SITE" "$DOMAIN" <<'PY'
import re,sys
p,d=sys.argv[1],sys.argv[2]; s=open(p).read()
s=re.sub(r'server \{\s*listen 443 ssl http2;\s*server_name www\.[^;]+;.*?\n\}\n\n','',s,flags=re.S)
s=s.replace(' www.'+d,'')
open(p,'w').write(s)
PY
  fi
  ln -sf "$SITE" /etc/nginx/sites-enabled/xflow.conf
  nginx -t && systemctl reload nginx
  mkdir -p /etc/letsencrypt/renewal-hooks/deploy
  printf '#!/bin/sh\nsystemctl reload nginx\n' > /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
  chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
fi

# ---------------------------------------------------------------- 5. backups
log "Cài lịch sao lưu hằng ngày lúc 02:00"
chmod +x deploy/backup.sh deploy/update.sh
cat > /etc/cron.d/xflow-backup <<CRON
# xFlow website: database + uploaded files, keeps 14 days in ${APP_DIR}/backups
0 2 * * * root ${APP_DIR}/deploy/backup.sh >> /var/log/xflow-backup.log 2>&1
CRON
systemctl enable --now cron >/dev/null 2>&1 || true

# ---------------------------------------------------------------- done
SCHEME=https; [[ "$SKIP_SSL" == "yes" ]] && SCHEME=http
log "Hoàn tất"
echo "Website:  ${SCHEME}://${DOMAIN}"
echo "Quản trị: ${SCHEME}://${DOMAIN}/admin"
if [[ -n "$ADMIN_PASSWORD_NEW" ]]; then
  echo "Tài khoản admin: ${ADMIN_EMAIL}"
  echo "Mật khẩu tạm:    ${ADMIN_PASSWORD_NEW}"
  echo
  warn "Đăng nhập và ĐỔI MẬT KHẨU ngay, rồi xóa giá trị ADMIN_PASSWORD trong ${APP_DIR}/.env."
fi
warn "Cấu hình SMTP trong ${APP_DIR}/.env (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) rồi chạy: docker compose up -d app"
