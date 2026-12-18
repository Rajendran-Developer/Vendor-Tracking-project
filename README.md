# IT Procurement & Vendor Management System

A self-hosted vendor, purchase order, invoice, payment and asset/project
tracking system for an IT department — built with Next.js 16, PostgreSQL,
and Prisma. Runs either in Docker (with MinIO for document storage) or
natively with no Docker at all (documents stored on the local disk) — pick
whichever you prefer, see below.

## What's included

- **Vendors** — directory, contacts, documents, performance
- **Purchase Requests → Quotations → Purchase Orders → GRN** (each can be
  turned off independently in Settings if you only need a lighter workflow)
- **Invoices** — manual entry, Excel bulk upload, or OCR photo/scan capture
  (local Tesseract OCR, no cloud API), with 3-way matching against POs
- **Payments** — record and allocate against one or more invoices
- **Projects** — track Drawings, Port Matrix, BOQ / Modified BOQ / Approved
  BOQ, and WO/PO documents per project, each dated, with file upload
- **Assets, Contracts & AMC** — warranty and renewal tracking
- **Reports** — Monthly Vendor Expenditure matrix (vendor × month spend)
- **Admin** — user accounts with RBAC roles, module on/off toggles, and a
  "require approval" toggle for purchase requests
- Full audit log on every create/update/approve/reject/payment action

No approval workflow is required by default — invoices and purchase
requests go straight through. Turn approvals back on in
**Admin → Settings** if your organization needs a formal sign-off chain.

---

## Quick start

Pick one. All are one-line installs; all ask if you want demo data seeded
(10 vendors, sample invoices, one user per role) — say yes for a first
look, no for a clean production start. All finish with the app at
`http://<this-machine-ip>:6001`.

Linux (Ubuntu 22.04 / 24.04 / 26.04 LTS):

### Option A — with Docker (Postgres + MinIO run in containers)

```bash
curl -fsSL https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-ubuntu.sh | bash
```

Installs Docker Engine + Compose, clones the repo, generates secrets, and
brings up the full stack.

### Option B — no Docker at all

```bash
curl -fsSL https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-no-docker.sh | bash
```

Installs Node.js 20, PostgreSQL and Tesseract OCR directly on the machine
via `apt`, clones the repo, builds the app, and runs it as a systemd
service (`vendor-track.service`) so it survives reboots. Documents
(invoice scans, project drawings, etc.) are stored under
`Vendor-track/data/documents` on the local disk instead of MinIO/S3 — no
object storage server needed.

```bash
sudo systemctl status vendor-track    # check it's running
sudo systemctl restart vendor-track   # restart after a config change
sudo journalctl -u vendor-track -f    # tail logs
```

### Option C — native Windows (no Docker, no WSL)

From an **elevated** PowerShell (right-click → Run as administrator):

```powershell
irm https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-windows.ps1 | iex
```

Installs Node.js 20, PostgreSQL 16 and Tesseract OCR via `winget`, clones
the repo, builds the app, and registers a Scheduled Task (`VendorTrack`)
that starts it at boot and restarts it if it crashes. Same local-disk
document storage as Option B — no S3/MinIO needed.

```powershell
Get-ScheduledTask -TaskName VendorTrack | Get-ScheduledTaskInfo   # check it's running
Stop-ScheduledTask -TaskName VendorTrack
Start-ScheduledTask -TaskName VendorTrack
```

> **Honesty note:** this script was written carefully (avoiding
> PowerShell-7-only syntax so it works on the Windows-10/11 default of
> PowerShell 5.1, checking elevation explicitly since `irm | iex` doesn't
> honor `#Requires`, and wrapping the app launch so it picks up `PORT`
> correctly under Task Scheduler) but hasn't been run on a real Windows
> machine — I don't have one available to test against. If a step fails,
> tell me exactly what it printed and I'll fix it.

All three options ask before running privileged steps — read a script
first if you'd rather not pipe straight into your shell:
```bash
curl -fsSL .../setup-no-docker.sh -o setup.sh && less setup.sh && bash setup.sh
```

**If the repo is private**, the script tries an SSH clone first. Either:
- run it from a machine that already has a deploy key for this repo, or
- clone manually first (`git clone git@github.com:sudheerlucky/Vendor-track.git`)
  and then run `./scripts/setup-ubuntu.sh` from inside that directory.

### What the Docker script does, step by step

1. Installs Docker Engine + the Compose plugin from Docker's official apt repo
2. Clones this repository (skipped if you're already inside it)
3. Copies `.env.example` → `.env` and fills in random secrets
   (`AUTH_SECRET`, database password, MinIO password, bank-data encryption key)
4. Builds and starts Postgres, MinIO, and the app via `docker compose up -d --build`
5. Runs `prisma migrate deploy` to create the database schema
6. Optionally seeds demo data
7. Prints the URL and (if seeded) login credentials

---

## Updating a running deployment

All three update scripts refuse to run if there are uncommitted local
changes on the server (`git status` would show them) — commit or discard
those first so the pull doesn't get blocked or silently overwritten.

### If you set up with Docker (Option A)

```bash
cd Vendor-track
./scripts/update.sh
```

Pulls the latest commit, rebuilds the app image, applies any new database
migrations, and restarts just the app container — Postgres and MinIO keep
running the whole time, so no data is touched.

Manually, the same four steps:
```bash
git pull origin main
docker compose build app migrate
docker compose run --rm migrate      # applies any new migrations
docker compose up -d --no-deps app   # restarts only the app container
```

### If you set up without Docker (Option B)

```bash
cd Vendor-track
./scripts/update-no-docker.sh
```

Pulls the latest commit, reinstalls dependencies, applies any new database
migrations, rebuilds, and restarts — via `systemctl restart vendor-track`
if it's running as the systemd service the setup script installed, or by
killing and relaunching the background `node` process otherwise. Postgres
itself is untouched, so your data is safe either way.

Manually, the same steps:
```bash
git pull origin main
npm ci
npx prisma migrate deploy
npm run build
sudo systemctl restart vendor-track   # or however you're running it
```

### If you set up on native Windows (Option C)

From an elevated PowerShell, inside the cloned repo directory:
```powershell
.\scripts\update-windows.ps1
```

Same steps as Option B, then restarts the `VendorTrack` Scheduled Task.

---

## Manual setup (any Linux with Docker)

If you'd rather do it by hand or aren't on Ubuntu:

```bash
git clone git@github.com:sudheerlucky/Vendor-track.git
cd Vendor-track

cp .env.example .env
# Edit .env: set AUTH_SECRET, BANK_DATA_ENCRYPTION_KEY, POSTGRES_PASSWORD,
# MINIO_ROOT_PASSWORD to real random values. Generate one with:
openssl rand -hex 32

docker compose up -d --build

# Wait for Postgres to be healthy, then:
docker compose run --rm migrate
docker compose run --rm migrate npx tsx prisma/seed/seed.ts   # optional demo data
```

The app listens on port `6001` by default (`APP_PORT` in `.env` to change it).

### Why a separate `migrate` service?

The production app image (`docker compose up` target) is a slim Next.js
"standalone" build with no Prisma CLI or `tsx` — intentionally, to keep the
runtime image small. Migrations and seeding run from a different build
stage (`builder`) that has the full toolchain:

```bash
docker compose run --rm migrate                          # runs prisma migrate deploy
docker compose run --rm migrate npx tsx prisma/seed/seed.ts
docker compose run --rm migrate npx prisma studio         # inspect the DB
```

### HTTPS

This deploys as plain HTTP by default (`AUTH_COOKIE_SECURE=false`), which
is correct for LAN-only access over `http://<ip>:6001`. If you put a
reverse proxy (nginx, Caddy, Traefik) with a real TLS certificate in front
of it later, set `AUTH_COOKIE_SECURE=true` in `.env` and recreate the app
container:

```bash
docker compose up -d --force-recreate app
```

Leaving `AUTH_COOKIE_SECURE=true` while still on plain HTTP will make
login appear broken — the browser silently refuses to store a `Secure`
cookie on a non-HTTPS origin.

---

## Local development (without Docker)

Requires Node.js 20+ and a reachable PostgreSQL. Two ways to get Postgres:
a native install (see `scripts/setup-no-docker.sh` for the exact `apt`
commands), or just the Postgres container alone (`docker compose up -d
postgres`) while running the app itself with `npm run dev`.

```bash
npm install
cp .env.example .env
# Set DATABASE_URL to your local Postgres.
# Set STORAGE_PROVIDER="local" to skip MinIO entirely (documents land in
# ./data/documents), or leave it "s3" and run `docker compose up -d minio`.
npx prisma migrate dev
npx tsx prisma/seed/seed.ts   # optional
npm run dev                # http://localhost:6001
```

## Useful commands

```bash
docker compose ps                     # container status
docker compose logs -f app            # tail app logs
docker compose down                   # stop everything (keeps data)
docker compose down -v                # stop and DELETE all data
docker compose up -d                  # start again without rebuilding
docker compose run --rm migrate       # run pending migrations
```

## Architecture

- **Next.js 16** (App Router, Turbopack) — server components for data
  fetching, API routes for mutations
- **PostgreSQL 16** via Prisma 7
- **MinIO** (S3-compatible) for document storage — invoice PDFs, project
  drawings, vendor certificates, etc.
- **Session auth** — JWT in an httpOnly cookie, bcrypt password hashing
- **RBAC** enforced server-side on every API route and page, not just hidden
  in the UI
- **Native Tesseract OCR** (shelled out via the `tesseract` CLI, installed
  in the Docker image) for invoice photo/scan capture — no cloud AI API
  required
