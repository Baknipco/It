# به‌روزرسانی سامانه به نسخه جدید (بدون از دست رفتن داده‌ها)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "۱) پشتیبان‌گیری قبل از به‌روزرسانی ..." -ForegroundColor Cyan
& "$PSScriptRoot\backup.ps1"

Write-Host "۲) دریافت نسخه جدید ..." -ForegroundColor Cyan
if (Test-Path ".git") { git pull origin main } else { Write-Host "مخزن Git نیست — فایل‌های نسخه جدید را دستی جایگزین کنید." -ForegroundColor Yellow }

Write-Host "۳) ساخت مجدد تصویرها ..." -ForegroundColor Cyan
docker compose build

Write-Host "۴) اعمال Migration و راه‌اندازی مجدد ..." -ForegroundColor Cyan
docker compose up -d
Start-Sleep -Seconds 5
docker compose ps

$ok = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 3
    try { $h = Invoke-RestMethod "http://localhost:3000/api/health" -TimeoutSec 3; if ($h.backend -eq "ok") { $ok = $true; break } } catch { }
}
if ($ok) { Write-Host "=== به‌روزرسانی با موفقیت انجام شد ===" -ForegroundColor Green }
else { Write-Host "خطا — بازگردانی: restore.ps1 با آخرین پشتیبان" -ForegroundColor Red; exit 1 }
