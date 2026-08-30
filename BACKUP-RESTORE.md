# پشتیبان‌گیری و بازیابی واقعی (PostgreSQL)

## پشتیبان‌گیری
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
```
خروجی در `backups/`:
- `nipco-YYYYMMDD-HHMM.sql` — دیتابیس کامل با **pg_dump** داخل کانتینر
- `nipco-uploads-*.tar.gz` — فایل‌های پیوست

پیشنهاد: Task Scheduler ویندوز → اجرای روزانه:
```powershell
powershell -ExecutionPolicy Bypass -File C:\nipco-cmms\scripts\backup.ps1
```

## بازیابی
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restore.ps1 -File .\backups\nipco-20250601-0200.sql
```
مراحل: تأیید کاربر → پشتیبان‌گیری خودکار از وضعیت فعلی → `psql < فایل` → بررسی سلامت.

## بکاپ خودکار قبل از Restore
همیشه انجام می‌شود (داخل `restore.ps1`) — اگر Restore خراب شد، فایل قبلی قابل برگشت است. رویداد Restore در AuditLog ثبت می‌شود.

## سناریوی Disaster Recovery
```
۱. سرور خراب شد
۲. سرور جدید آماده شد (Windows Server + Docker — مطابق INSTALL.md مرحله ۱ و ۲)
۳. پروژه منتقل شد:  git clone <مخزن> C:\nipco-cmms
۴. .env تنظیم شد (همان مقادیر قبلی — POSTGRES_PASSWORD و JWT_SECRET)
۵. docker compose up -d   (دیتابیس خالی بالا می‌آید)
۶. فایل پشتیبان منتقل شد:  backups\nipco-آخرین.sql → C:\nipco-cmms\backups\
۷. بازیابی:  .\scripts\restore.ps1 -File .\backups\nipco-آخرین.sql
۸. .\scripts\start.ps1
۹. بررسی سلامت:  .\scripts\health-check.ps1   → Backend: ok / Database: ok
۱۰. ورود با admin → بررسی داده‌ها: تجهیزات، WOها، گزارش‌ها، Audit
۱۱. سامانه در دسترس:  http://SERVER-IP:8080
```

## تست دوره‌ای Backup (الزامی)
هر ماه یک بار، Restore را روی یک ماشین آزمایشی انجام دهید — Backupی که تست نشده، Backup نیست.

## نکته مهاجرت داده‌های قدیمی
داده‌های تاریخی (مثلاً تعمیرات سال ۱۴۰۳) با `actualDate` شمسی و بدون محدودیت گذشته ذخیره می‌شوند؛ هنگام Import، «تاریخ واقعی» حفظ و `createdAt` تاریخ ورود واقعی به سیستم ثبت می‌شود.
