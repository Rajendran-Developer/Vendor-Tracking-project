# IT Procurement & Vendor Management System — native Windows setup.
# No Docker, no WSL — installs Node.js, PostgreSQL and Tesseract OCR
# directly on Windows via winget, clones the repo, builds the app, and
# runs it with Node. Documents are stored on the local disk.
#
# Requires: Windows 10/11 with winget (comes preinstalled on current
# Windows; if missing, install "App Installer" from the Microsoft Store).
#
# Run from an elevated (Administrator) PowerShell:
#   irm https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-windows.ps1 | iex
#
# Or download first and run it (recommended if you want to read it first):
#   iwr https://raw.githubusercontent.com/sudheerlucky/Vendor-track/main/scripts/setup-windows.ps1 -OutFile setup-windows.ps1
#   .\setup-windows.ps1
#
# NOTE: silent/unattended installers vary by vendor. This script uses each
# package's documented silent-install flags, but if winget still shows an
# installer window for something on your machine, complete that install
# manually and re-run this script — it skips steps that are already done.

#Requires -RunAsAdministrator
$ErrorActionPreference = "Stop"

function Log($msg)  { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Warn($msg) { Write-Host "! $msg" -ForegroundColor Yellow }
function Die($msg)  { Write-Host "Error: $msg" -ForegroundColor Red; exit 1 }

# The #Requires directive above only takes effect when this runs as an
# actual .ps1 file. The documented `irm ... | iex` one-liner pipes the
# script text into Invoke-Expression instead, which #Requires does NOT
# enforce — so check elevation explicitly here too, or winget/Scheduled
# Task steps below fail with confusing permission errors instead of a
# clear message up front.
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Die "This must run as Administrator. Right-click PowerShell -> 'Run as administrator', then re-run this command."
}

$RepoUrlHttps = "https://github.com/sudheerlucky/Vendor-track.git"
$AppDir       = "Vendor-track"
$AppPort      = if ($env:APP_PORT) { $env:APP_PORT } else { "6001" }
$DbName       = "vendortrack"
$DbUser       = "vendortrack"

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  Die "winget not found. Install 'App Installer' from the Microsoft Store, then re-run this script."
}

# ---------------------------------------------------------------------------
# 1. Git
# ---------------------------------------------------------------------------
if (Get-Command git -ErrorAction SilentlyContinue) {
  Log "Git already installed — skipping."
} else {
  Log "Installing Git..."
  winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
}

# ---------------------------------------------------------------------------
# 2. Node.js 20 LTS
# ---------------------------------------------------------------------------
$nodeOk = $false
if (Get-Command node -ErrorAction SilentlyContinue) {
  $nodeVersion = [int]((node -v) -replace '^v(\d+).*', '$1')
  if ($nodeVersion -ge 20) { $nodeOk = $true }
}
if ($nodeOk) {
  Log "Node.js $(node -v) already installed — skipping."
} else {
  Log "Installing Node.js 20 LTS..."
  winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
}

# ---------------------------------------------------------------------------
# 3. PostgreSQL 16
# ---------------------------------------------------------------------------
# $DbPassword is for the NEW "vendortrack" app role this script creates —
# always freshly generated. $PgSuperuserPassword is whatever the "postgres"
# superuser account actually needs, which differs depending on whether we
# just installed Postgres ourselves (so we know it — we set it) or it was
# already there (so we don't, and have to ask).
$DbPassword = -join ((48..57) + (97..102) | Get-Random -Count 32 | ForEach-Object { [char]$_ })

if (Get-Command psql -ErrorAction SilentlyContinue) {
  Log "PostgreSQL already installed."
  $securePw = Read-Host "Enter the existing 'postgres' superuser password (needed to create the vendortrack role/database)" -AsSecureString
  $PgSuperuserPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePw))
} else {
  Log "Installing PostgreSQL 16 (this installer window may briefly appear even with --silent)..."
  $PgSuperuserPassword = $DbPassword
  winget install --id PostgreSQL.PostgreSQL.16 -e --silent --accept-package-agreements --accept-source-agreements `
    --override "--mode unattended --unattendedmodeui minimal --superpassword `"$PgSuperuserPassword`" --servicename postgresql-x64-16 --serverport 5432"
  Warn "If a PostgreSQL installer window appeared, complete it manually, then re-run this script."
}

# Refresh PATH in this session so freshly-installed tools (node, psql,
# tesseract) are found without opening a new terminal.
$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + `
            [System.Environment]::GetEnvironmentVariable("Path", "User")

if (-not (Get-Command psql -ErrorAction SilentlyContinue)) {
  Die "psql still not found on PATH after install. Open a new PowerShell window and re-run this script."
}

Log "Ensuring the '$DbUser' role and '$DbName' database exist..."
$env:PGPASSWORD = $PgSuperuserPassword

# A failed connection and a successful "no matching row" query both print
# nothing to stdout — only $LASTEXITCODE tells them apart (psql exits
# non-zero on auth/connection failure, zero either way otherwise).
$roleExists = & psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DbUser'" 2>$null
if ($LASTEXITCODE -ne 0) {
  Die "Could not connect to PostgreSQL as 'postgres' — check the superuser password and re-run."
}
if ($roleExists -ne "1") {
  & psql -U postgres -h localhost -c "CREATE ROLE $DbUser WITH LOGIN PASSWORD '$DbPassword';" | Out-Null
}
$dbExists = & psql -U postgres -h localhost -tAc "SELECT 1 FROM pg_database WHERE datname='$DbName'" 2>$null
if ($dbExists -ne "1") {
  & psql -U postgres -h localhost -c "CREATE DATABASE $DbName OWNER $DbUser;" | Out-Null
}
Remove-Item Env:\PGPASSWORD

# ---------------------------------------------------------------------------
# 4. Tesseract OCR (for invoice photo/scan capture)
# ---------------------------------------------------------------------------
if (Get-Command tesseract -ErrorAction SilentlyContinue) {
  Log "Tesseract already installed — skipping."
} else {
  Log "Installing Tesseract OCR..."
  winget install --id UB-Mannheim.TesseractOCR -e --silent --accept-package-agreements --accept-source-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + `
              [System.Environment]::GetEnvironmentVariable("Path", "User")
  if (-not (Get-Command tesseract -ErrorAction SilentlyContinue)) {
    Warn "tesseract not found on PATH yet — OCR invoice capture won't work until you open a new terminal (or add C:\Program Files\Tesseract-OCR to PATH manually) and re-run this script."
  }
}

# ---------------------------------------------------------------------------
# 5. Clone the repository (skip if already inside it)
# ---------------------------------------------------------------------------
if ((Test-Path "package.json") -and (Test-Path "prisma\schema.prisma")) {
  Log "Already inside the project directory — skipping clone."
} else {
  if (Test-Path $AppDir) {
    Log "Directory $AppDir already exists — using it."
  } else {
    Log "Cloning the repository..."
    git clone $RepoUrlHttps $AppDir
  }
  Set-Location $AppDir
}

# ---------------------------------------------------------------------------
# 6. Configure .env
# ---------------------------------------------------------------------------
if (Test-Path ".env") {
  Log ".env already exists — leaving it untouched."
} else {
  Log "Generating .env..."
  Copy-Item ".env.example" ".env"

  function New-RandomHex($bytes) {
    $buffer = New-Object byte[] $bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($buffer)
    -join ($buffer | ForEach-Object { $_.ToString("x2") })
  }
  $AuthSecret = New-RandomHex 32
  $BankKey    = New-RandomHex 32

  (Get-Content .env) |
    ForEach-Object {
      $_ -replace '^DATABASE_URL=.*', "DATABASE_URL=`"postgresql://${DbUser}:${DbPassword}@localhost:5432/${DbName}`"" `
         -replace '^AUTH_SECRET=.*', "AUTH_SECRET=`"$AuthSecret`"" `
         -replace '^BANK_DATA_ENCRYPTION_KEY=.*', "BANK_DATA_ENCRYPTION_KEY=`"$BankKey`"" `
         -replace '^STORAGE_PROVIDER=.*', 'STORAGE_PROVIDER="local"' `
         -replace '^AUTH_COOKIE_SECURE=.*', 'AUTH_COOKIE_SECURE="false"'
    } | Set-Content .env

  Warn "Generated new random secrets in .env. Back this file up."
}

New-Item -ItemType Directory -Force -Path "data\documents" | Out-Null

# ---------------------------------------------------------------------------
# 7. Install dependencies, migrate, build
# ---------------------------------------------------------------------------
Log "Installing dependencies (this takes a few minutes on first run)..."
npm ci

Log "Running database migrations..."
npx prisma generate
npx prisma migrate deploy

$seedAnswer = Read-Host "`nSeed the database with demo vendors/invoices/users for a first look? [y/N]"
if ($seedAnswer -match '^[Yy]') {
  Log "Seeding demo data..."
  npx tsx prisma/seed/seed.ts
}

Log "Building the app..."
npm run build

# ---------------------------------------------------------------------------
# 8. Start it — as a Scheduled Task (runs at startup, no console window)
# ---------------------------------------------------------------------------
$AppRoot = (Get-Location).Path
Copy-Item -Recurse -Force "public" ".next\standalone\public"
New-Item -ItemType Directory -Force -Path ".next\standalone\.next" | Out-Null
Copy-Item -Recurse -Force ".next\static" ".next\standalone\.next\static"
Copy-Item -Force ".env" ".next\standalone\.env"

$TaskName    = "VendorTrack"
$StandaloneDir = Join-Path $AppRoot ".next\standalone"

# Scheduled Tasks don't inherit this session's environment, and the
# standalone server reads PORT from the OS environment before Next's own
# .env loading kicks in — so a tiny launcher script sets it explicitly.
$LauncherPath = Join-Path $StandaloneDir "start-vendor-track.cmd"
@"
@echo off
set PORT=$AppPort
node server.js
"@ | Set-Content -Encoding ASCII $LauncherPath

Log "Registering a Scheduled Task ('$TaskName') so the app starts automatically..."
$existingTask = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
if ($existingTask) { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false }

$action    = New-ScheduledTaskAction -Execute "$env:WINDIR\System32\cmd.exe" -Argument "/c `"$LauncherPath`"" -WorkingDirectory $StandaloneDir
$trigger   = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings  = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -Restart -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings | Out-Null
Start-ScheduledTask -TaskName $TaskName

Log "Setup complete!"
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback' } | Select-Object -First 1).IPAddress
if (-not $ip) { $ip = "<this-machine-ip>" }
Write-Host @"

  App:        http://localhost:$AppPort
  On the LAN: http://${ip}:$AppPort

  Database:   postgresql://${DbUser}:***@localhost:5432/$DbName
  Documents:  stored locally in $AppRoot\data\documents

  If you seeded demo data, log in with:
    superadmin@vendortrack.local / Passw0rd!23

  IMPORTANT — change this password immediately for a real deployment.

  Manage the app:
    Get-ScheduledTask -TaskName VendorTrack | Get-ScheduledTaskInfo
    Stop-ScheduledTask -TaskName VendorTrack
    Start-ScheduledTask -TaskName VendorTrack

"@
