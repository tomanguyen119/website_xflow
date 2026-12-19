#!/usr/bin/env bash
# Restore the website from a backup made by deploy/backup.sh.
#   sudo bash deploy/restore.sh 2026-12-19_0200        # stamp of xflow_<stamp>.bak / appdata_<stamp>.tgz in ./backups
# The current database and uploaded files are REPLACED.
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STAMP="${1:-}"
cd "$APP_DIR"
[[ -n "$STAMP" && -f "backups/xflow_${STAMP}.bak" ]] || { echo "Usage: sudo bash deploy/restore.sh <stamp>. Available:"; ls backups | sed -n 's/^xflow_\(.*\)\.bak$/  \1/p'; exit 1; }
SA_PW=$(grep -E '^MSSQL_SA_PASSWORD=' .env | cut -d= -f2-)

read -rp "Ghi đè dữ liệu hiện tại bằng bản sao lưu ${STAMP}? Gõ YES để tiếp tục: " ok
[[ "$ok" == "YES" ]] || exit 1

docker compose stop app
docker compose exec -T -e SQLCMDPASSWORD="$SA_PW" db /opt/mssql-tools18/bin/sqlcmd -C -b -S localhost -U sa \
  -Q "RESTORE DATABASE XFlowWebsite FROM DISK='/var/opt/mssql/backup/xflow_${STAMP}.bak' WITH REPLACE"
if [[ -f "backups/appdata_${STAMP}.tgz" ]]; then
  docker run --rm -v xflow_appdata:/data -v "$APP_DIR/backups":/in:ro alpine \
    sh -c "find /data -mindepth 1 -delete && tar xzf /in/appdata_${STAMP}.tgz -C /data"
fi
docker compose start app
echo "Đã khôi phục bản ${STAMP}."
