#!/usr/bin/env bash
#
# Updates an existing deployment to the latest code from GitHub: pulls,
# rebuilds the app image, applies any new database migrations, and restarts
# just the app container (Postgres/MinIO keep running, no data loss).
#
# Run this from inside the cloned repo directory on the remote server:
#   cd Vendor-track && ./scripts/update.sh
#
set -euxo pipefail

log()  { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$1"; }
die()  { printf '\033[1;31mError: %s\033[0m\n' "$1"; exit 1; }

[ -f "docker-compose.yml" ] || die "Run this from inside the Vendor-track directory."

SUDO=""
[ "$(id -u)" -ne 0 ] && SUDO="sudo"

# ---------------------------------------------------------------------------
# 1. Refuse to run with uncommitted local changes (e.g. hand-edited files on
#    the server) — better to fail loudly than silently discard someone's fix.
# ---------------------------------------------------------------------------
if ! git diff --quiet || ! git diff --cached --quiet; then
  die "You have uncommitted local changes. Commit, stash, or discard them first (git status)."
fi

# ---------------------------------------------------------------------------
# 2. Pull latest code
# ---------------------------------------------------------------------------
log "Pulling latest changes..."
BRANCH=$(git rev-parse --abbrev-ref HEAD)
git fetch origin
git pull origin "$BRANCH"

# ---------------------------------------------------------------------------
# 3. Rebuild the app image with the new code
# ---------------------------------------------------------------------------
log "Rebuilding the app image..."
$SUDO docker compose build app migrate

# ---------------------------------------------------------------------------
# 4. Apply any new database migrations before switching traffic over
# ---------------------------------------------------------------------------
log "Applying database migrations (if any)..."
$SUDO docker compose run --rm migrate

# ---------------------------------------------------------------------------
# 5. Restart just the app container — Postgres and MinIO keep running
# ---------------------------------------------------------------------------
log "Restarting the app..."
$SUDO docker compose up -d --no-deps app

log "Update complete. Tailing logs (Ctrl+C to stop watching, the app keeps running):"
$SUDO docker compose logs -f --tail=30 app
