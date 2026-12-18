#!/usr/bin/env bash
#
# Updates a no-Docker deployment (installed via scripts/setup-no-docker.sh)
# to the latest code from GitHub: pulls, reinstalls dependencies, applies
# any new database migrations, rebuilds, and restarts the app.
#
# Run this from inside the cloned repo directory on the server:
#   cd Vendor-track && ./scripts/update-no-docker.sh
#
set -euxo pipefail

log()  { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$1"; }
die()  { printf '\033[1;31mError: %s\033[0m\n' "$1"; exit 1; }

[ -f "package.json" ] && [ -f "prisma/schema.prisma" ] || die "Run this from inside the Vendor-track directory."
[ -f ".env" ] || die "No .env found — this doesn't look like a setup-no-docker.sh deployment."

SUDO=""
[ "$(id -u)" -ne 0 ] && SUDO="sudo"

# ---------------------------------------------------------------------------
# 1. Refuse to run with uncommitted local changes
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
# 3. Reinstall dependencies (in case package.json changed) and migrate
# ---------------------------------------------------------------------------
log "Installing dependencies..."
npm ci

log "Applying database migrations (if any)..."
npx prisma generate
npx prisma migrate deploy

# ---------------------------------------------------------------------------
# 4. Rebuild
# ---------------------------------------------------------------------------
log "Rebuilding the app..."
npm run build

APP_ROOT="$(pwd)"
cp -r public .next/standalone/public
mkdir -p .next/standalone/.next
cp -r .next/static .next/standalone/.next/static
cp .env .next/standalone/.env

# ---------------------------------------------------------------------------
# 5. Restart — systemd if that's how it's running, otherwise nohup
# ---------------------------------------------------------------------------
if $SUDO systemctl is-enabled vendor-track >/dev/null 2>&1; then
  log "Restarting the systemd service..."
  $SUDO systemctl restart vendor-track
  log "Update complete. Tailing logs (Ctrl+C to stop watching, the app keeps running):"
  $SUDO journalctl -u vendor-track -f --since "10 seconds ago"
else
  warn "Not running as a systemd service — restarting the background process instead."
  PORT="${PORT:-6001}"
  EXISTING_PID=$(pgrep -f "${APP_ROOT}/.next/standalone/server.js" || true)
  [ -n "$EXISTING_PID" ] && kill "$EXISTING_PID" && sleep 1
  (cd .next/standalone && PORT="$PORT" nohup node server.js > "$APP_ROOT/app.log" 2>&1 &)
  log "Update complete. Logs: tail -f ${APP_ROOT}/app.log"
fi
