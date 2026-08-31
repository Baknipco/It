# راهنمای نصب روی Windows Server (گام‌به‌گام برای کاربر غیرمتخصص)

## پیش‌نیازها
- Windows Server 2019/2022 (یا Windows 10/11 برای آزمایش) — حداقل ۴ گیگ RAM و ۴۰ گیگ دیسک
- دسترسی Administrator

## مراحل

### ۱) نصب Docker Desktop
از https://www.docker.com/products/docker-desktop/ نسخه Windows را دانلود و نصب کنید. بعد از نصب، سیستم را Restart کنید و مطمئن شوید Docker Desktop اجرا شده (آیکون نهنگ در Tray).

### ۲) نصب Git
از https://git-scm.com/download/win دانلود و با تنظیمات پیش‌فرض نصب کنید.

### ۳) دریافت Source
```powershell
git clone <آدرس-مخزن> C:\nipco-cmms
cd C:\nipco-cmms
```

### ۴) ساخت `.env`
```powershell
copy .env.example .env
notepad .env
```
موارد زیر را حتماً تغییر دهید:
- `POSTGRES_PASSWORD` — رمز قوی
- `JWT_SECRET` — حداقل ۳۲ کاراکتر تصادفی (تولید سریع در PowerShell):
```powershell
-join ((65..90)+(97..122)+(48..57) | Get-Random -Count 48 | ForEach-Object {[char]$_})
```
- `ADMIN_PASSWORD` — رمز ورود اولیه مدیر
- `FRONTEND_PORT` — پورت دسترسی کاربران (پیش‌فرض 8080)

### ۵ تا ۹) نصب خودکار
به‌جای مراحل دستی Database/Migration/Seed، یک دستور همه را انجام می‌دهد:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```
این اسکریپت: Docker را بررسی می‌کند → تصویرها را می‌سازد → کانتینر PostgreSQL را بالا می‌آورد → Backend به‌صورت خودکار **Migration** (`prisma migrate deploy`) و **Seed** (ساخت Admin و نقش‌ها با رمز هش‌شده) را اجرا می‌کند.

### ۱۰) بررسی کانتینرها
```powershell
docker compose ps
```
هر سه سرویس `nipco-db`، `nipco-backend` و `nipco-nginx` باید Up باشند.

### ۱۱) تست Backend
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1
```
باید بنویسد: `Backend: ok` و `Database: ok`.

### ۱۲) تست Frontend
مرورگر را باز کنید: **http://localhost:8080**

### ۱۳) ورود به سیستم
با `admin` و رمزی که در `.env` گذاشتید (پیش‌فرض `admin123`) وارد شوید و **فوراً رمز را تغییر دهید**.

### ۱۴ و ۱۵) دسترسی از شبکه داخلی
آی‌پی سرور را پیدا کنید:
```powershell
ipconfig
```
سپس از هر کامپیوتر شبکه: **http://SERVER-IP:8080** (مثلاً `http://192.168.1.10:8080`)

### ۱۶) دسترسی از تبلت
تبلت را به همان شبکه وصل کنید و آدرس بالا را در Chrome بزنید (جزئیات: DEPLOYMENT.md).

### ۱۷ و ۱۸) تنظیم Firewall
```powershell
New-NetFirewallRule -DisplayName "NIPCO CMMS" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow
```
فقط پورت فرانت‌اند باز شود؛ پورت‌های 3000 (Backend) و 5432 (PostgreSQL) **هرگز** به شبکه باز نشوند.

### ۱۹) Nginx
تنظیمات در `nginx/default.conf` آماده است (پروکسی `/api` به Backend + هدرهای امن). بعد از تغییر: `docker compose restart nginx`

### ۲۰) بعد از Restart سرور
کانتینرها با `restart: unless-stopped` خودکار بالا می‌آیند. اگر نیامدند:
```powershell
cd C:\nipco-cmms
powershell -ExecutionPolicy Bypass -File .\scripts\start.ps1
```
