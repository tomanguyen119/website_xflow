#!/usr/bin/env bash
# Daily backup of the xFlow website: SQL Server database + uploaded files / data-protection keys.
# Output: <app>/backups/xflow_YYYY-MM-DD_HHMM.bak and appdata_YYYY-MM-DD_HHMM.tgz, older than KEEP_DAYS are deleted.
# Installed into /etc/cron.d/xflow-backup by deploy/install.sh. Copy the backups folder off the server too.
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEEP_DAYS="${KEEP_DAYS:-14}"
cd "$APP_DIR"
SA_PW=$(grep -E '^MSSQL_SA_PASSWORD=' .env | cut -d= -f2-)
STAMP=$(date +%F_%H%M)
mkdir -p backups && chown 10001:0 backups

docker compose exec -T -e SQLCMDPASSWORD="$SA_PW" db /opt/mssql-tools18/bin/sqlcmd -C -b -S localhost -U sa \
  -Q "BACKUP DATABASE XFlowWebsite TO DISK='/var/opt/mssql/backup/xflow_${STAMP}.bak' WITH INIT, CHECKSUM"

docker run --rm -v xflow_appdata:/data:ro -v "$APP_DIR/backups":/out alpine \
  tar czf "/out/appdata_${STAMP}.tgz" -C /data .

find backups -maxdepth 1 \( -name 'xflow_*.bak' -o -name 'appdata_*.tgz' \) -mtime +"$KEEP_DAYS" -delete
chmod 600 backups/* 2>/dev/null || true
echo "$(date '+%F %T') backup OK: xflow_${STAMP}.bak appdata_${STAMP}.tgz"
