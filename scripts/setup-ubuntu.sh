#!/usr/bin/env bash
#
# One-shot setup for the IT Procurement & Vendor Management System on
# Ubuntu 22.04 / 24.04 / 26.04 LTS. Installs Docker, clones the repo (if not
# already present), generates secrets, brings up Postgres + MinIO + the app
# via Docker Compose, and runs migrations + seed data.
#
# One-line install (fresh Ubuntu server, as a user with sudo):
#   curl -fsSL https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-ubuntu.sh | bash
#
# Or, if you've already cloned the repo:
#   cd Vendor-track && ./scripts/setup-ubuntu.sh
#
# Don't want Docker at all? Use scripts/setup-no-docker.sh instead — it
# installs Node.js + PostgreSQL + Tesseract natively and runs the app
# directly (systemd service), with documents stored on the local disk
# instead of MinIO.
#
# Verbose by default: every command is echoed as it runs (set -x). Tracing
# is turned off around secret generation so generated passwords/keys never
# land in your terminal scrollback or logs.
set -euxo pipefail

REPO_URL="git@github.com:sudheerlucky/Vendor-track.git"
REPO_HTTPS_URL="https://github.com/sudheerlucky/Vendor-track.git"
APP_DIR="Vendor-track"
APP_PORT="${APP_PORT:-6001}"

log()  { printf '\n\033[1;34m==>\033[0m %s\n' "$1"; }
warn() { printf '\033[1;33m! %s\033[0m\n' "$1"; }
die()  { printf '\033[1;31mError: %s\033[0m\n' "$1"; exit 1; }

# ---------------------------------------------------------------------------
# 1. Sanity checks
# ---------------------------------------------------------------------------
if [ "$(id -u)" -eq 0 ]; then
  warn "Running as root. This works, but a regular sudo user is recommended."
fi

if ! command -v sudo >/dev/null 2>&1 && [ "$(id -u)" -ne 0 ]; then
  die "sudo is required (or run this script as root)."
fi

SUDO=""
[ "$(id -u)" -ne 0 ] && SUDO="sudo"

# ---------------------------------------------------------------------------
# 2. Install Docker Engine + Compose plugin (official Docker apt repo)
# ---------------------------------------------------------------------------
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  log "Docker and Docker Compose already installed — skipping."
else
  log "Installing Docker Engine and Docker Compose plugin..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y ca-certificates curl gnupg git

  $SUDO install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | $SUDO gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  $SUDO chmod a+r /etc/apt/keyrings/docker.gpg

  . /etc/os-release
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    ${UBUNTU_CODENAME:-$VERSION_CODENAME} stable" | \
    $SUDO tee /etc/apt/sources.list.d/docker.list > /dev/null

  $SUDO apt-get update -y
  $SUDO apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  if [ "$(id -u)" -ne 0 ]; then
    $SUDO usermod -aG docker "$USER" || true
    warn "Added $USER to the docker group. Log out and back in (or run 'newgrp docker') for this to take effect without sudo."
  fi
fi

# ---------------------------------------------------------------------------
# 3. Clone the repository (skip if already inside it)
# ---------------------------------------------------------------------------
if [ -f "docker-compose.yml" ] && [ -f "prisma/schema.prisma" ]; then
  log "Already inside the project directory — skipping clone."
else
  if [ -d "$APP_DIR" ]; then
    log "Directory $APP_DIR already exists — using it."
  else
    log "Cloning the repository..."
    if ! git clone "$REPO_URL" "$APP_DIR" 2>/dev/null; then
      warn "SSH clone failed (no deploy key on this machine?). Falling back to HTTPS — this only works if the repo is public."
      git clone "$REPO_HTTPS_URL" "$APP_DIR"
    fi
  fi
  cd "$APP_DIR"
fi

# ---------------------------------------------------------------------------
# 4. Generate .env with real secrets if one doesn't already exist
# ---------------------------------------------------------------------------
if [ -f ".env" ]; then
  log ".env already exists — leaving it untouched."
else
  log "Generating .env with random secrets..."
  cp .env.example .env

  set +x  # secrets from here to "set -x" below never get echoed to the terminal
  AUTH_SECRET=$(openssl rand -hex 32)
  BANK_KEY=$(openssl rand -hex 32)
  PG_PASSWORD=$(openssl rand -hex 16)
  MINIO_PASSWORD=$(openssl rand -hex 16)

  sed -i "s|^AUTH_SECRET=.*|AUTH_SECRET=\"${AUTH_SECRET}\"|" .env
  sed -i "s|^BANK_DATA_ENCRYPTION_KEY=.*|BANK_DATA_ENCRYPTION_KEY=\"${BANK_KEY}\"|" .env
  sed -i "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${PG_PASSWORD}|" .env
  sed -i "s|^MINIO_ROOT_PASSWORD=.*|MINIO_ROOT_PASSWORD=${MINIO_PASSWORD}|" .env
  sed -i "s|:changeme@postgres|:${PG_PASSWORD}@postgres|" .env 2>/dev/null || true
  set -x

  # Match the DATABASE_URL / S3 creds actually used by docker-compose (which
  # reads POSTGRES_PASSWORD / MINIO_ROOT_PASSWORD directly), and mark this a
  # plain-HTTP deployment by default — see AUTH_COOKIE_SECURE note below.
  {
    echo ""
    echo "# --- set by setup-ubuntu.sh ---"
    echo "APP_PORT=${APP_PORT}"
    echo "AUTH_COOKIE_SECURE=false"
  } >> .env

  warn "Generated new random secrets in .env. Back this file up — losing AUTH_SECRET invalidates all sessions, and losing BANK_DATA_ENCRYPTION_KEY makes stored vendor bank details unreadable."
fi

# ---------------------------------------------------------------------------
# 5. Build and start the stack
# ---------------------------------------------------------------------------
log "Building and starting containers (this can take a few minutes on first run)..."
$SUDO docker compose up -d --build

log "Waiting for Postgres to become healthy..."
for i in $(seq 1 30); do
  if $SUDO docker compose exec -T postgres pg_isready -U vendortrack >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

# ---------------------------------------------------------------------------
# 6. Run database migrations and seed demo data
#    (via the "migrate" tooling profile — the production app image is a
#    slim standalone build with no Prisma CLI, so migrations run from the
#    full-tooling "builder" stage instead.)
# ---------------------------------------------------------------------------
log "Running database migrations..."
$SUDO docker compose run --rm migrate

read -rp $'\nSeed the database with demo vendors/invoices/users for a first look? [y/N] ' SEED_ANSWER < /dev/tty 2>/dev/null || SEED_ANSWER=n
if [[ "$SEED_ANSWER" =~ ^[Yy]$ ]]; then
  log "Seeding demo data..."
  $SUDO docker compose run --rm migrate npx tsx prisma/seed/seed.ts || \
    warn "Seed failed — you can retry later with: docker compose run --rm migrate npx tsx prisma/seed/seed.ts"
fi

# ---------------------------------------------------------------------------
# Done
# ---------------------------------------------------------------------------
IP=$(hostname -I 2>/dev/null | awk '{print $1}')
log "Setup complete!"
cat <<EOF

  App:        http://localhost:${APP_PORT}
  On the LAN: http://${IP:-<this-machine-ip>}:${APP_PORT}
  MinIO admin: http://localhost:9001

  If you seeded demo data, log in with any of:
    superadmin@vendortrack.local / Passw0rd!23
    itadmin@vendortrack.local    / Passw0rd!23

  IMPORTANT — change these passwords immediately for a real deployment.

  Useful commands (run from ${PWD}):
    docker compose logs -f app       # tail app logs
    docker compose ps                # container status
    docker compose down              # stop everything
    docker compose up -d             # start again (no rebuild)
    docker compose exec app npx prisma studio   # inspect the database

  This deployment is plain HTTP. If you put a reverse proxy with HTTPS in
  front of it later, set AUTH_COOKIE_SECURE=true in .env and restart:
    docker compose up -d --force-recreate app

EOF
