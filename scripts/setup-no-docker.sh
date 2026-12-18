#!/usr/bin/env bash
#
# One-shot setup for the IT Procurement & Vendor Management System WITHOUT
# Docker — installs Node.js, PostgreSQL and Tesseract OCR natively, builds
# the app, and runs it directly with Node (kept alive via systemd if
# available, or a background process otherwise). Documents are stored on
# the local filesystem instead of MinIO — no S3-compatible server needed.
#
# Tested on Ubuntu 22.04 / 24.04 / 26.04 LTS.
#
# One-line install:
#   curl -fsSL https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-no-docker.sh | bash
#
# Verbose by default: every command is echoed as it runs (set -x), so you
# can see exactly what's happening at each step. Tracing is deliberately
# turned off around secret generation — those lines never get echoed, so
# generated passwords/keys never land in your terminal scrollback or logs.
set -euxo pipefail

REPO_URL="git@github.com:sudheerlucky/Vendor-track.git"
REPO_HTTPS_URL="https://github.com/sudheerlucky/Vendor-track.git"
APP_DIR="Vendor-track"
APP_PORT="${APP_PORT:-6001}"
DB_NAME="vendortrack"
DB_USER="vendortrack"

log()  { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$1"; }
die()  { printf '\033[1;31mError: %s\033[0m\n' "$1"; exit 1; }

SUDO=""
[ "$(id -u)" -ne 0 ] && SUDO="sudo"
command -v sudo >/dev/null 2>&1 || [ "$(id -u)" -eq 0 ] || die "sudo is required (or run as root)."

# ---------------------------------------------------------------------------
# 1. Node.js 20 LTS (NodeSource)
# ---------------------------------------------------------------------------
if command -v node >/dev/null 2>&1 && [ "$(node -v | grep -oE '^v[0-9]+' | tr -d v)" -ge 20 ]; then
  log "Node.js $(node -v) already installed — skipping."
else
  log "Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | $SUDO bash -
  $SUDO apt-get install -y nodejs
fi

# ---------------------------------------------------------------------------
# 2. PostgreSQL 16
# ---------------------------------------------------------------------------
if command -v psql >/dev/null 2>&1 && $SUDO -n true 2>/dev/null; then
  log "PostgreSQL already installed — skipping."
else
  log "Installing PostgreSQL..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y postgresql postgresql-contrib
fi
$SUDO systemctl enable --now postgresql

set +x  # don't echo the generated DB password or the psql commands that carry it
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -hex 16)}"
log "Ensuring database role and database exist..."
$SUDO -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname = '${DB_USER}'" | grep -q 1 || \
  $SUDO -u postgres psql -c "CREATE ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASSWORD}';"
$SUDO -u postgres psql -c "ALTER ROLE ${DB_USER} WITH PASSWORD '${DB_PASSWORD}';"
$SUDO -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}'" | grep -q 1 || \
  $SUDO -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"
set -x

# ---------------------------------------------------------------------------
# 3. Tesseract OCR (for invoice photo/scan capture)
# ---------------------------------------------------------------------------
if command -v tesseract >/dev/null 2>&1; then
  log "Tesseract already installed — skipping."
else
  log "Installing Tesseract OCR..."
  $SUDO apt-get install -y tesseract-ocr
fi

# ---------------------------------------------------------------------------
# 4. Clone the repository (skip if already inside it)
# ---------------------------------------------------------------------------
if [ -f "package.json" ] && [ -f "prisma/schema.prisma" ]; then
  log "Already inside the project directory — skipping clone."
else
  if [ -d "$APP_DIR" ]; then
    log "Directory $APP_DIR already exists — using it."
  else
    log "Cloning the repository..."
    if ! git clone "$REPO_URL" "$APP_DIR" 2>/dev/null; then
      warn "SSH clone failed. Falling back to HTTPS — only works if the repo is public."
      git clone "$REPO_HTTPS_URL" "$APP_DIR"
    fi
  fi
  cd "$APP_DIR"
fi

# ---------------------------------------------------------------------------
# 5. Configure .env for a Docker-free, local-storage deployment
# ---------------------------------------------------------------------------
if [ -f ".env" ]; then
  log ".env already exists — leaving it untouched."
else
  log "Generating .env..."
  cp .env.example .env

  set +x  # secrets from here to "set -x" below never get echoed to the terminal
  AUTH_SECRET=$(openssl rand -hex 32)
  BANK_KEY=$(openssl rand -hex 32)

  sed -i "s|^DATABASE_URL=.*|DATABASE_URL=\"postgresql://${DB_USER}:${DB_PASSWORD}@localhost:5432/${DB_NAME}\"|" .env
  sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=\"${AUTH_SECRET}\"|" .env
  sed -i "s|^BANK_DATA_ENCRYPTION_KEY=.*|BANK_DATA_ENCRYPTION_KEY=\"${BANK_KEY}\"|" .env
  set -x
  sed -i "s|^STORAGE_PROVIDER=.*|STORAGE_PROVIDER=\"local\"|" .env
  sed -i "s|^AUTH_COOKIE_SECURE=.*|AUTH_COOKIE_SECURE=\"false\"|" .env

  warn "Generated new random secrets in .env. Back this file up."
fi

mkdir -p data/documents

# ---------------------------------------------------------------------------
# 6. Install dependencies, migrate, build
# ---------------------------------------------------------------------------
log "Installing dependencies (this takes a few minutes on first run)..."
npm ci

log "Running database migrations..."
npx prisma generate
npx prisma migrate deploy

read -rp $'\nSeed the database with demo vendors/invoices/users for a first look? [y/N] ' SEED_ANSWER < /dev/tty 2>/dev/null || SEED_ANSWER=n
if [[ "$SEED_ANSWER" =~ ^[Yy]$ ]]; then
  log "Seeding demo data..."
  npx tsx prisma/seed/seed.ts || warn "Seed failed — retry later with: npx tsx prisma/seed/seed.ts"
fi

log "Building the app..."
npm run build

# ---------------------------------------------------------------------------
# 7. Start it — as a systemd service if possible, otherwise nohup
# ---------------------------------------------------------------------------
APP_ROOT="$(pwd)"
NODE_BIN="$(command -v node)"

if command -v systemctl >/dev/null 2>&1 && [ -d /etc/systemd/system ]; then
  log "Installing a systemd service (vendor-track.service)..."
  $SUDO tee /etc/systemd/system/vendor-track.service > /dev/null <<EOF
[Unit]
Description=IT Procurement & Vendor Management System
After=network.target postgresql.service

[Service]
Type=simple
WorkingDirectory=${APP_ROOT}
EnvironmentFile=${APP_ROOT}/.env
Environment=PORT=${APP_PORT}
ExecStart=${NODE_BIN} ${APP_ROOT}/.next/standalone/server.js
Restart=on-failure
User=${SUDO_USER:-$USER}

[Install]
WantedBy=multi-user.target
EOF
  # The standalone server needs its static assets and public folder
  # alongside server.js, same as the Docker image copies them.
  cp -r public .next/standalone/public
  mkdir -p .next/standalone/.next
  cp -r .next/static .next/standalone/.next/static
  cp .env .next/standalone/.env

  $SUDO systemctl daemon-reload
  $SUDO systemctl enable --now vendor-track
  log "Started as a systemd service. Manage it with:"
  echo "    sudo systemctl status vendor-track"
  echo "    sudo systemctl restart vendor-track"
  echo "    sudo journalctl -u vendor-track -f"
else
  warn "systemd not found — starting with nohup instead (won't survive a reboot)."
  cp -r public .next/standalone/public
  mkdir -p .next/standalone/.next
  cp -r .next/static .next/standalone/.next/static
  cp .env .next/standalone/.env
  (cd .next/standalone && PORT="$APP_PORT" nohup "$NODE_BIN" server.js > "$APP_ROOT/app.log" 2>&1 &)
  log "Started. Logs: tail -f ${APP_ROOT}/app.log"
fi

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
IP=$(hostname -I 2>/dev/null | awk '{print $1}')
log "Setup complete!"
cat <<EOF

  App:        http://localhost:${APP_PORT}
  On the LAN: http://${IP:-<this-machine-ip>}:${APP_PORT}

  Database:   postgresql://${DB_USER}:***@localhost:5432/${DB_NAME}
  Documents:  stored locally in ${APP_ROOT}/data/documents

  If you seeded demo data, log in with:
    superadmin@vendortrack.local / Passw0rd!23

  IMPORTANT — change this password immediately for a real deployment.

EOF
