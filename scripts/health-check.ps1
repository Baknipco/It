# بررسی سلامت سامانه: کانتینرها + Backend + Database
Set-Location (Split-Path -Parent $PSScriptRoot)
Write-Host "=== وضعیت کانتینرها ===" -ForegroundColor Cyan
docker compose ps

Write-Host "`n=== سلامت Backend و Database ===" -ForegroundColor Cyan
try {
    $h = Invoke-RestMethod "http://localhost:3000/api/health" -TimeoutSec 5
    Write-Host "Backend :  $($h.backend)" -ForegroundColor $(if ($h.backend -eq "ok") { "Green" } else { "Red" })
    Write-Host "Database:  $($h.database)" -ForegroundColor $(if ($h.database -eq "ok") { "Green" } else { "Red" })
    Write-Host "Version :  $($h.version)  —  $($h.time)"
} catch {
    Write-Host "Backend پاسخ نداد! لاگ‌ها: docker compose logs backend --tail 50" -ForegroundColor Red
    exit 1
}
