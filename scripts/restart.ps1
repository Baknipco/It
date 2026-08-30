# راه‌اندازی مجدد سامانه
Set-Location (Split-Path -Parent $PSScriptRoot)
docker compose restart
docker compose ps
Write-Host "سامانه مجدداً راه‌اندازی شد." -ForegroundColor Green
