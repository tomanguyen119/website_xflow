#!/usr/bin/env bash
# Update the website to a new release package, keeping .env, database, uploads and backups.
#   sudo bash deploy/update.sh /root/xflow-website-YYYYMMDD.tar.gz
# Takes a backup first. Database migrations run automatically when the app starts.
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PKG="${1:-}"
[[ $EUID -eq 0 ]] || { echo "Run as root" >&2; exit 1; }
[[ -f "$PKG" ]] || { echo "Usage: sudo bash deploy/update.sh <xflow-website-*.tar.gz>" >&2; exit 1; }
cd "$APP_DIR"

echo "==> Sao lưu trước khi cập nhật"
bash deploy/backup.sh

echo "==> Giải nén bản mới vào $APP_DIR (giữ .env và backups)"
tar xzf "$PKG" --strip-components=1 -C "$APP_DIR" --exclude='*/.env' --exclude='*/backups'

echo "==> Build lại và khởi động"
docker compose up -d --build app
APP_PORT=$(grep -E '^APP_PORT=' .env | cut -d= -f2); APP_PORT=${APP_PORT:-8080}
for _ in $(seq 1 60); do
  curl -fs "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null && { echo "==> Cập nhật xong"; docker image prune -f >/dev/null; exit 0; }
  sleep 5
done
docker compose logs --tail 80 app
echo "Website chưa khởi động lại được. Khôi phục: xem docs/INSTALL-XFLOW-VN.md, mục Khôi phục." >&2
exit 1
