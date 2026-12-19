#!/usr/bin/env bash
# Build the Windows/IIS release package (prebuilt, the server needs no Node/.NET SDK):
#   bash deploy/windows/package.sh   -> release/xflow-website-windows-YYYYMMDD-<commit>.zip (+ .sha256)
# Contents: app\ (dotnet publish output + web.config), install/update/backup/restore scripts, guide.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || echo "Warning: building from a working tree with uncommitted changes." >&2
NAME="xflow-website-windows-$(date +%Y%m%d)-$(git rev-parse --short HEAD)"
OUT="$ROOT/release/$NAME"
rm -rf "$OUT" && mkdir -p "$OUT"

(cd frontend && npm ci --no-audit --no-fund >/dev/null && npm run build >/dev/null)
DOTNET_CLI_TELEMETRY_OPTOUT=1 dotnet publish backend/src/XFlow.Api/XFlow.Api.csproj -c Release -r win-x64 --self-contained false -o "$OUT/app" /p:UseAppHost=false >/dev/null
rm -f "$OUT/app/appsettings.Development.json" "$OUT/app/appsettings.Production.json" "$OUT"/app/*.pdb
rm -rf "$OUT/app/App_Data"
cp deploy/windows/web.config "$OUT/app/web.config"
cp deploy/windows/*.ps1 "$OUT/"
cp docs/INSTALL-WINDOWS.md "$OUT/HUONG-DAN-CAI-DAT.md"

(cd "$ROOT/release" && rm -f "$NAME.zip" && python3 - "$NAME" <<'PY'
import os, sys, zipfile
name = sys.argv[1]
with zipfile.ZipFile(name + '.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for base, _, files in os.walk(name):
        for f in files:
            p = os.path.join(base, f)
            z.write(p, p)
PY
sha256sum "$NAME.zip" > "$NAME.zip.sha256")
rm -rf "$OUT"
ls -lh "release/$NAME.zip"; cat "release/$NAME.zip.sha256"
