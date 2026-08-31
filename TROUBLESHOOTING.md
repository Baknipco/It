# رفع مشکلات رایج

| مشکل | علت احتمالی | راه‌حل |
|---|---|---|
| `docker compose up` خطا می‌دهد | Docker اجرا نیست | Docker Desktop را باز کنید؛ `docker info` باید خروجی بدهد |
| صفحه باز نمی‌شود | کانتینر nginx پایین است | `docker compose ps` → `docker compose logs nginx` |
| ورود fail می‌شود | رمز `.env` با Seed اولیه متفاوت است | رمز فقط در **اولین** Seed اعمال می‌شود؛ برای تغییر: حذف volume دیتابیس (داده‌ها پاک می‌شود!) یا تغییر رمز از داخل سامانه |
| `Backend: error` در health-check | دیتابیس آماده نیست | `docker compose logs backend --tail 50` — معمولاً با `docker compose restart backend` حل می‌شود |
| خطای «موجودی کافی نیست» | کسر بیش از موجودی | Transaction به‌درستی Rollback کرده — رسید خرید ثبت کنید (انبار → تراکنش) |
| پورت 8080 اشغال است | برنامه دیگر | در `.env` مقدار `FRONTEND_PORT` را عوض کنید و `docker compose up -d` |
| فراموشی رمز admin | — | در دیتابیس: `docker exec -it nipco-db psql -U nipco -d nipco_cmms -c "UPDATE \"User\" SET \"passwordHash\"='<هش bcrypt جدید>' WHERE username='admin'"` |
| تبلت به سامانه نمی‌رسد | Firewall | قانون Inbound برای پورت فرانت (INSTALL.md مرحله ۱۷) + هم‌شبکه‌بودن تبلت |
| تغییرات کاربر دیگر را نمی‌بینم | کلاینت در حالت دمو/کش | در حالت سرور، هنگام بارگذاری Snapshot گرفته می‌شود؛ صفحه را Refresh کنید؛ صف Sync (آیکون اعلان) را بررسی کنید |
| خطای 413 هنگام آپلود | محدودیت حجم | `client_max_body_size` در nginx و سقف ۱۰MB در Backend |
| کندی گزارش‌ها | بازه خیلی بزرگ | بازه را محدود کنید — ایندکس‌های (type, actualDate) و (equipmentId, actualDate) کوئری‌ها را پوشش می‌دهند |

## دستورات تشخیص سریع
```powershell
docker compose ps                                  # وضعیت سرویس‌ها
docker compose logs backend --tail 100             # لاگ Backend
docker compose logs db --tail 50                   # لاگ دیتابیس
powershell -ExecutionPolicy Bypass -File .\scripts\health-check.ps1
```

## جمع‌آوری لاگ برای پشتیبانی
```powershell
docker compose logs --tail 500 > support-logs.txt
```
