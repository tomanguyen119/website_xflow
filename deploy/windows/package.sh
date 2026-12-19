#!/usr/bin/env bash
# Builds the ready-to-copy Windows/IIS package (Windows Server 2016+, SQL Server 2014 SP3+). Runs on Linux, macOS or CI;
# the server itself needs no Node.js, .NET SDK or Git.
#   bash deploy/windows/package.sh   -> release/xflow-website-windows-<yyyymmdd>-<commit>.zip (+ .sha256)
# Layout (same as the ConBase website package):
#   DOC-TRUOC.txt   read first (Vietnamese, opens in Notepad)
#   cai-dat.ps1     install AND update (run again with a newer package)
#   version.txt
#   app\            dotnet publish output (win-x64, framework-dependent: needs the ASP.NET Core 8 Hosting Bundle) + web.config
#   tools\          common.ps1, backup.ps1, restore.ps1 (copied to C:\xflow\tools)
#   prereqs\        empty; for offline servers put dotnet-hosting-8.x.x-win.exe (and optionally win-acme x64 zip) here
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || echo "Warning: building from a working tree with uncommitted changes." >&2
DATE=$(TZ=Asia/Ho_Chi_Minh date +%Y%m%d)
COMMIT=$(git rev-parse --short HEAD)
NAME="xflow-website-windows-$DATE-$COMMIT"
OUT="$ROOT/release/$NAME"
rm -rf "$OUT" "$ROOT/release/$NAME.zip" && mkdir -p "$OUT/tools" "$OUT/prereqs"

(cd frontend && npm ci --no-audit --no-fund >/dev/null && npm run build >/dev/null)
DOTNET_CLI_TELEMETRY_OPTOUT=1 dotnet publish backend/src/XFlow.Api/XFlow.Api.csproj -c Release -r win-x64 --self-contained false \
  -o "$OUT/app" /p:UseAppHost=false --nologo -v quiet >/dev/null
rm -f "$OUT/app/appsettings.Development.json" "$OUT"/app/*.pdb
rm -rf "$OUT/app/App_Data"
if [ -e "$OUT/app/appsettings.Production.json" ]; then echo "refusing to package appsettings.Production.json (secrets)" >&2; exit 1; fi
cp deploy/windows/web.config "$OUT/app/web.config"
test -f "$OUT/app/XFlow.Api.dll" && test -f "$OUT/app/wwwroot/index.html"

# Scripts must stay ASCII (Windows PowerShell 5.1 reads BOM-less files as ANSI); CRLF so Notepad on Server 2016 shows lines.
for f in deploy/windows/*.ps1; do
  if LC_ALL=C grep -qP '[^\x00-\x7F]' "$f"; then echo "non-ASCII character in $f" >&2; exit 1; fi
done
crlf() { sed 's/\r$//; s/$/\r/' "$1" > "$2"; }
crlf deploy/windows/cai-dat.ps1 "$OUT/cai-dat.ps1"
for f in common backup restore; do crlf "deploy/windows/$f.ps1" "$OUT/tools/$f.ps1"; done
{ printf '\xEF\xBB\xBF'; sed 's/\r$//; s/$/\r/' deploy/windows/DOC-TRUOC.txt; } > "$OUT/DOC-TRUOC.txt"   # UTF-8 BOM: Notepad shows Vietnamese
printf '%s-%s\r\n' "$DATE" "$COMMIT" > "$OUT/version.txt"
printf 'Offline server: put dotnet-hosting-8.x.x-win.exe here (and optionally the win-acme x64 zip).\r\n' > "$OUT/prereqs/README.txt"

# No secrets in the package
if grep -rIl -E 'Password=[^;"<]{3,}|"Password"\s*:\s*"[^"]' "$OUT/app" --include='*.json' --include='*.config'; then
  echo "possible secret in the package" >&2; exit 1
fi

(cd "$ROOT/release" && python3 - "$NAME" <<'PY'
import os, sys, zipfile
name = sys.argv[1]
with zipfile.ZipFile(name + '.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for base, dirs, files in os.walk(name):
        if not files and not dirs:
            z.write(base, base)
        for f in files:
            p = os.path.join(base, f)
            z.write(p, p)
PY
sha256sum "$NAME.zip" > "$NAME.zip.sha256")
echo "$(find "$OUT/app" -type f | wc -l) files in app\\"
rm -rf "$OUT"
ls -lh "release/$NAME.zip"; cat "release/$NAME.zip.sha256"
