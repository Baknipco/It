# استقرار Production

## اجرای نسخه Production
```bash
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml ps
```
در Production: پورت PostgreSQL به‌هیچ‌وجه به شبکه expose نمی‌شود؛ Backend فقط از طریق Nginx در دسترس است؛ همه رمزها از `.env` اجباری خوانده می‌شوند (بدون مقدار، اجرا متوقف می‌شود).

## نقشه شبکه و پورت‌ها

| سرویس | پورت داخلی | دسترسی |
|---|---|---|
| Nginx (فرانت + پروکسی) | 80 | **همه شبکه** — `FRONTEND_PORT` در `.env` |
| Backend (NestJS) | 3000 | فقط localhost / کانتینر nginx |
| PostgreSQL | 5432 | فقط localhost (dev) / هیچ (prod) |

## HTTPS (اختیاری ولی توصیه‌شده)
گواهی را در `nginx/` قرار دهید و در `default.conf` بلوک `listen 443 ssl` اضافه کنید؛ سپس `docker compose restart nginx`.

## نصب روی تبلت (Android / iOS)

### Android
1. Chrome را باز کنید → `http://SERVER-IP` (یا https)
2. وارد شوید
3. منوی ⋮ → **«افزودن به صفحه اصلی» / Install app**
4. آیکون «نیپکو CMMS» به صفحه اصلی اضافه می‌شود — مثل اپ باز می‌شود (تمام‌صفحه)
5. برای اسکن بارکد، هنگام اولین استفاده اجازه دوربین بدهید

### iOS (iPad)
1. Safari → `http://SERVER-IP`
2. دکمه Share → **«Add to Home Screen»**
3. آیکون به Home Screen اضافه می‌شود

## حالت آفلاین (PWA)
- فرم‌های بازرسی/EM/CM به‌صورت آفلاین در دستگاه ذخیره می‌شوند (صف Sync).
- به‌محض اتصال، صف به‌ترتیب ارسال می‌شود.
- اگر رکوردی در سرور تغییر کرده باشد (تعارض)، بدون Overwrite خودکار، به کاربر اطلاع داده می‌شود تا تصمیم بگیرد.

## راه‌اندازی مجدد بعد از Restart سرور
کانتینرها `restart: always` دارند و خودکار برمی‌گردند. بررسی:
```bash
docker compose -f docker-compose.prod.yml ps
powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1
```

## به‌روزرسانی نسخه
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\update.ps1
```
(پشتیبان خودکار → دریافت نسخه → build → اعمال Migration → بررسی سلامت)
