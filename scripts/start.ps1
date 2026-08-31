# اجرای سامانه: powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
docker compose up -d
docker compose ps
Write-Host "سامانه در http://localhost:8080 در دسترس است." -ForegroundColor Green
