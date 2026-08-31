# نیپکو — سامانه جامع نگهداری و تعمیرات (CMMS / EAM)

نرم‌افزار واقعی و قابل نصب روی سرور (On-Premise) برای مدیریت کامل چرخه نت:
**شخص → واحد → تجهیز → درخواست → PM / EM / CM → دستور کار → تکنسین → قطعات → هزینه → توقف → تاریخچه → KPI → گزارش → Audit**

## معماری

```
Frontend (React + TypeScript + PWA)
        ↓  REST API + JWT
Backend (NestJS + Prisma + RBAC + Audit + Transaction)
        ↓
PostgreSQL 16   |   Nginx (Reverse Proxy + هدرهای امن)
```

## شروع سریع (ویندوز — نصب با یک کلیک)

1. نصب Docker Desktop (راهنما: [WINDOWS-INSTALL-GUIDE.md](WINDOWS-INSTALL-GUIDE.md))
2. دابل‌کلیک روی **`install.bat`**
3. مرورگر → **http://localhost:8080** — ورود اولیه: `admin / admin123` (فوری تغییر دهید!)

یا دستی:
```powershell
git clone <آدرس مخزن> nipco-cmms
cd nipco-cmms
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

📖 **راهنمای کامل نصب، تست پذیرش ۱۸ مرحله‌ای و رفع خطا:** [WINDOWS-INSTALL-GUIDE.md](WINDOWS-INSTALL-GUIDE.md)

## اسکریپت‌های مدیریتی

| اسکریپت | کار |
|---|---|
| `scripts\install.ps1` | نصب کامل (بررسی Docker، ساخت .env، build، اجرا، Seed) |
| `scripts\start.ps1` / `stop.ps1` / `restart.ps1` | روشن/خاموش/راه‌اندازی مجدد |
| `scripts\backup.ps1` | پشتیبان‌گیری واقعی با `pg_dump` + فایل‌های پیوست |
| `scripts\restore.ps1 -File <path>` | بازیابی (با پشتیبانِ قبل از Restore + تأیید) |
| `scripts\update.ps1` | به‌روزرسانی نسخه (پشتیبان → pull → build → migrate) |
| `scripts\health-check.ps1` | سلامت Backend و Database |

## کاربران نمونه

| نام کاربری | رمز | نقش |
|---|---|---|
| admin | admin123 | مدیر سیستم (Super Admin) |
| manager | 123456 | مدیر تعمیرات |
| planner | 123456 | برنامه‌ریز |
| tech | 123456 | تکنسین |
| warehouse | 123456 | انباردار |
| viewer | 123456 | فقط مشاهده |

## دو حالت اجرا

- **حالت سرور (Production):** با `VITE_API_URL=/api` بیلد می‌شود؛ همه داده‌ها در PostgreSQL، چندکاربره، Audit واقعی، صف Sync آفلاین.
- **حالت دمو (Preview):** بدون متغیر محیطی؛ داده‌ها در localStorage مرورگر — برای مشاهده سریع بدون سرور.

## ساختار Repository

```
backend/        سرور NestJS (auth, RBAC, WO, انبار, PM, گزارش‌ها, Sync, Health)
database/       schema.prisma + seed.ts + erd.mmd
docker/         Dockerfile فرانت‌اند
nginx/          تنظیم Reverse Proxy + هدرهای امن
scripts/        اسکریپت‌های نصب/بکاپ/بازیابی (PowerShell)
src/            فرانت‌اند React (RTL، شمسی، PWA)
docker-compose.yml / docker-compose.prod.yml
.env.example    الگوی تنظیمات (رمزها هرگز commit نمی‌شوند)
```

## مستندات کامل

| فایل | موضوع |
|---|---|
| [INSTALL.md](INSTALL.md) | نصب گام‌به‌گام روی Windows Server (۲۰ مرحله) |
| [DEPLOYMENT.md](DEPLOYMENT.md) | استقرار Production، شبکه، پورت‌ها، تبلت/PWA |
| [DATABASE.md](DATABASE.md) | schema کامل، PK/FK/ایندکس‌ها، ERD |
| [API.md](API.md) | فهرست Endpointها + Swagger در `/api/docs` |
| [SECURITY.md](SECURITY.md) | هش رمز، JWT، CORS، Rate Limit، آپلود امن |
| [BACKUP-RESTORE.md](BACKUP-RESTORE.md) | پشتیبان/بازیابی + سناریوی Disaster Recovery |
| [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | رفع مشکلات رایج |

## تست‌ها

```bash
cd backend
npm install && npm run prisma:generate
npm test          # Unit
npm run test:e2e  # Integration/API (نیازمند دیتابیس تست)
```
