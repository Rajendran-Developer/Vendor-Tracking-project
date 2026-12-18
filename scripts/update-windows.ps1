# Updates a native-Windows deployment (installed via setup-windows.ps1) to
# the latest code from GitHub: pulls, reinstalls dependencies, applies any
# new database migrations, rebuilds, and restarts the Scheduled Task.
#
# Run from an elevated PowerShell, inside the cloned repo directory:
#   cd Vendor-track
#   .\scripts\update-windows.ps1

$ErrorActionPreference = "Stop"
function Log($msg)  { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Die($msg)  { Write-Host "Error: $msg" -ForegroundColor Red; exit 1 }

if (-not ((Test-Path "package.json") -and (Test-Path "prisma\schema.prisma"))) {
  Die "Run this from inside the Vendor-track directory."
}
if (-not (Test-Path ".env")) {
  Die "No .env found — this doesn't look like a setup-windows.ps1 deployment."
}

# ---------------------------------------------------------------------------
# 1. Refuse to run with uncommitted local changes
# ---------------------------------------------------------------------------
$status = git status --porcelain
if ($status) {
  Die "You have uncommitted local changes. Commit, stash, or discard them first (git status)."
}

# ---------------------------------------------------------------------------
# 2. Pull latest code
# ---------------------------------------------------------------------------
Log "Pulling latest changes..."
$branch = git rev-parse --abbrev-ref HEAD
git fetch origin
git pull origin $branch

# ---------------------------------------------------------------------------
# 3. Reinstall dependencies and migrate
# ---------------------------------------------------------------------------
Log "Installing dependencies..."
npm ci

Log "Applying database migrations (if any)..."
npx prisma generate
npx prisma migrate deploy

# ---------------------------------------------------------------------------
# 4. Rebuild
# ---------------------------------------------------------------------------
Log "Rebuilding the app..."
npm run build

$AppRoot = (Get-Location).Path
Copy-Item -Recurse -Force "public" ".next\standalone\public"
New-Item -ItemType Directory -Force -Path ".next\standalone\.next" | Out-Null
Copy-Item -Recurse -Force ".next\static" ".next\standalone\.next\static"
Copy-Item -Force ".env" ".next\standalone\.env"

# ---------------------------------------------------------------------------
# 5. Restart the Scheduled Task
# ---------------------------------------------------------------------------
$TaskName = "VendorTrack"
if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Log "Restarting the '$TaskName' Scheduled Task..."
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  Start-ScheduledTask -TaskName $TaskName
  Log "Update complete."
} else {
  Write-Host "! No '$TaskName' Scheduled Task found — restart the app however you're currently running it." -ForegroundColor Yellow
}
