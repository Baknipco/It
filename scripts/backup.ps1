# پشتیبان‌گیری واقعی PostgreSQL (pg_dump) + فایل‌های پیوست
# خروجی: backups\nipco-YYYYMMDD-HHMM.sql  و  nipco-uploads-....tar
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$ts = Get-Date -Format "yyyyMMdd-HHmm"
New-Item -ItemType Directory -Force -Path "backups" | Out-Null

$envContent = Get-Content ".env" | Where-Object { $_ -match "^(POSTGRES_DB|POSTGRES_USER)=" }
$db = ($envContent | Where-Object { $_ -like "POSTGRES_DB*" }) -replace "POSTGRES_DB=", ""
$user = ($envContent | Where-Object { $_ -like "POSTGRES_USER*" }) -replace "POSTGRES_USER=", ""
if (-not $db) { $db = "nipco_cmms" }
if (-not $user) { $user = "nipco" }

Write-Host "در حال پشتیبان‌گیری از دیتابیس $db ..." -ForegroundColor Cyan
docker exec nipco-db pg_dump -U $user -d $db --format=plain --no-owner > "backups\nipco-$ts.sql"
if ($LASTEXITCODE -ne 0) { Write-Host "خطا در pg_dump!" -ForegroundColor Red; exit 1 }

Write-Host "در حال پشتیبان‌گیری از فایل‌های پیوست ..." -ForegroundColor Cyan
docker exec nipco-backend tar -czf - -C /data uploads > "backups\nipco-uploads-$ts.tar.gz" 2>$null

$size = (Get-Item "backups\nipco-$ts.sql").Length / 1KB
Write-Host "=== پشتیبان‌گیری کامل شد: backups\nipco-$ts.sql ($([math]::Round($size,1)) KB) ===" -ForegroundColor Green
