# NIPCO CMMS — نصب کامل روی Windows Server با یک دستور: powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
Write-Host "=== نصب NIPCO CMMS/EAM ===" -ForegroundColor Cyan

# 1) بررسی Docker
$docker = Get-Command docker -ErrorAction SilentlyContinue
if (-not $docker) {
    Write-Host "Docker نصب نیست. ابتدا Docker Desktop یا Docker Engine را نصب کنید (مستندات: INSTALL.md)." -ForegroundColor Red
    exit 1
}
docker info | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host "سرویس Docker در حال اجرا نیست — آن را Start کنید." -ForegroundColor Red; exit 1 }

# 2) ساخت .env از نمونه
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "فایل .env ساخته شد — رمزها و JWT_SECRET را حتماً تغییر دهید!" -ForegroundColor Yellow
} else {
    Write-Host "فایل .env موجود است — حفظ شد." -ForegroundColor Green
}

# 3) ساخت تصویرها
Write-Host "ساخت تصویرهای Docker (ممکن است چند دقیقه طول بکشد) ..." -ForegroundColor Cyan
docker compose build
if ($LASTEXITCODE -ne 0) { Write-Host "خطا در build." -ForegroundColor Red; exit 1 }

# 4) اجرا (Migration و Seed به‌صورت خودکار داخل Backend انجام می‌شود)
Write-Host "راه‌اندازی سرویس‌ها ..." -ForegroundColor Cyan
docker compose up -d

# 5) انتظار برای سلامت Backend
Write-Host "انتظار برای آماده‌شدن Backend ..." -ForegroundColor Cyan
$ok = $false
for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 3
    try {
        $h = Invoke-RestMethod "http://localhost:3000/api/health" -TimeoutSec 3
        if ($h.backend -eq "ok") { $ok = $true; break }
    } catch { }
    Write-Host "." -NoNewline
}
Write-Host ""
if ($ok) {
    Write-Host "=== نصب کامل شد ===" -ForegroundColor Green
    Write-Host "آدرس سامانه:  http://localhost:8080" -ForegroundColor Green
    Write-Host "ورود اولیه:   admin / admin123  (فورا تغییر دهید!)" -ForegroundColor Yellow
    Write-Host "مستندات API:  http://localhost:3000/api/docs" -ForegroundColor Green
} else {
    Write-Host "Backend آماده نشد — لاگ‌ها را ببینید: docker compose logs backend" -ForegroundColor Red
    exit 1
}
