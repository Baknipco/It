# بازیابی دیتابیس از فایل پشتیبان
# استفاده: .\scripts\restore.ps1 -File .\backups\nipco-20250101-1200.sql
param([Parameter(Mandatory=$true)][string]$File)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path $File)) { Write-Host "فایل $File یافت نشد." -ForegroundColor Red; exit 1 }

Write-Host "هشدار: دیتابیس فعلی با محتوای $File جایگزین می‌شود." -ForegroundColor Yellow
$confirm = Read-Host "قبل از Restore، پشتیبان خودکار گرفته شود و ادامه یابد؟ (yes/no)"
if ($confirm -ne "yes") { Write-Host "لغو شد."; exit 0 }

# ۱) پشتیبان قبل از Restore
& "$PSScriptRoot\backup.ps1"

# ۲) بازیابی
$envContent = Get-Content ".env" | Where-Object { $_ -match "^(POSTGRES_DB|POSTGRES_USER)=" }
$db = ($envContent | Where-Object { $_ -like "POSTGRES_DB*" }) -replace "POSTGRES_DB=", ""
$user = ($envContent | Where-Object { $_ -like "POSTGRES_USER*" }) -replace "POSTGRES_USER=", ""
if (-not $db) { $db = "nipco_cmms" }
if (-not $user) { $user = "nipco" }

Write-Host "در حال بازیابی ..." -ForegroundColor Cyan
Get-Content $File -Raw | docker exec -i nipco-db psql -U $user -d $db
if ($LASTEXITCODE -ne 0) { Write-Host "خطا در بازیابی!" -ForegroundColor Red; exit 1 }

docker exec nipco-backend wget -qO- http://localhost:3000/api/health | Out-Null
Write-Host "=== بازیابی کامل شد — سامانه آماده است ===" -ForegroundColor Green
