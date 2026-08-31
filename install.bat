@echo off
chcp 65001 >nul
title NIPCO CMMS - نصب خودکار ویندوز
color 0A
echo.
echo ============================================================
echo     سامانه جامع نگهداری و تعمیرات نیپکو (CMMS/EAM)
echo     نصب خودکار روی ویندوز — نسخه سرور (PostgreSQL + Docker)
echo ============================================================
echo.
echo  این اسکریپت به‌صورت خودکار موارد زیر را انجام می‌دهد:
echo    1. بررسی نصب بودن Docker
echo    2. ساخت فایل تنظیمات .env
echo    3. ساخت تصویرهای Backend و Frontend
echo    4. راه‌اندازی PostgreSQL + Migration + Seed
echo    5. بررسی سلامت سامانه
echo.
echo  پیش‌نیاز: Docker Desktop نصب و در حال اجرا باشد.
echo  راهنمای کامل و گام‌به‌گام: فایل WINDOWS-INSTALL-GUIDE.md
echo.
echo ============================================================
pause
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1"
echo.
echo ============================================================
echo  پایان عملیات نصب.
echo  اگر پیام سبز «نصب کامل شد» دیدید، مرورگر را باز کنید:
echo      http://localhost:8080
echo  ورود اولیه:  admin / admin123  (رمز را فورا تغییر دهید)
echo ============================================================
pause
