#!/usr/bin/env bash
# Build the release package from the committed source (HEAD):
#   bash deploy/package.sh          -> release/xflow-website-YYYYMMDD-<commit>.tar.gz (+ .sha256)
# The package contains the source; the server builds the Docker image itself (deploy/install.sh).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[[ -z "$(git status --porcelain --untracked-files=no)" ]] || echo "Warning: uncommitted changes are NOT included (package = HEAD)." >&2
NAME="xflow-website-$(date +%Y%m%d)-$(git rev-parse --short HEAD)"
mkdir -p release
git archive --format=tar.gz --prefix="${NAME}/" -o "release/${NAME}.tar.gz" HEAD
(cd release && sha256sum "${NAME}.tar.gz" > "${NAME}.tar.gz.sha256")
ls -lh "release/${NAME}.tar.gz"
cat "release/${NAME}.tar.gz.sha256"
