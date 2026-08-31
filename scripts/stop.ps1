# توقف سامانه (داده‌ها در Volumeها حفظ می‌شوند)
Set-Location (Split-Path -Parent $PSScriptRoot)
docker compose down
Write-Host "سامانه متوقف شد — دیتابیس و فایل‌ها امن هستند." -ForegroundColor Yellow
