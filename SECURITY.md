# امنیت سامانه

## اجراشده در کد
| مورد | پیاده‌سازی |
|---|---|
| هش رمز عبور | bcrypt (cost 10) — رمز خام هرگز ذخیره/ارسال نمی‌شود؛ Snapshot کاربر `password: ''` برمی‌گرداند |
| JWT | امضای HS256 با `JWT_SECRET` از env؛ انقضا `JWT_EXPIRES_IN` (پیش‌فرض ۸ ساعت) |
| RBAC واقعی | گارد سراسری: هر Endpoint با `@RequirePerm('...')` — Super Admin با `*`؛ تلاش غیرمجاز → `403` + ثبت در Audit |
| Data Permission | Role.scope = `units` + `unitIds[]` برای محدودسازی دید کاربر به واحدهای مجاز |
| Rate Limiting | Throttler سراسری: ۳۰۰ درخواست/دقیقه بر IP (`429`) |
| CORS | فقط مبدأهای `CORS_ORIGIN` |
| هدرهای امن | helmet در Backend + X-Frame-Options/XSS/ContentType/Referrer در Nginx |
| SQL Injection | Prisma — همه کوئری‌ها Parameterized (بدون ساخت SQL دستی) |
| اعتبارسنجی ورودی | class-validator (whitelist) روی همه DTOها |
| آپلود فایل | فهرست سفید MIME + حداکثر ۱۰MB + تغییر نام امن |
| مدیریت Secret | همه رمزها/Secretها از `.env` — در `.gitignore` — کد نمونه `JWT_SECRET` فقط برای dev |
| Audit غیرقابل حذف | جدول AuditLog هیچ Endpoint حذف/ویرایش ندارد؛ IP و UserAgent ثبت می‌شود |
| شبکه | PostgreSQL و Backend فقط localhost؛ تنها Nginx به شبکه باز است |

## الزام‌های عملیاتی
1. بعد از نصب، `JWT_SECRET` را با حداقل ۳۲ کاراکتر تصادفی تنظیم کنید (دستور تولید در INSTALL.md).
2. رمزهای Seed (admin و...) را فوراً تغییر دهید.
3. در Production از HTTPS استفاده کنید (DEPLOYMENT.md).
4. `.env` هرگز در Git commit نشود (در `.gitignore` هست).
5. پشتیبان‌گیری منظم (اسکریپت `backup.ps1`) و نگه‌داری خارج از سرور.

## سناریوی تست نفوذ پیشنهادی
- ورود با رمز اشتباه → 401 + ثبت «تلاش ورود ناموفق» در Audit
- توکن Viewer به `DELETE /api/work-orders/:id` → 403 + ثبت تلاش غیرمجاز
- آپلود فایل `.exe` → 400 «نوع فایل مجاز نیست»
- بیش از ۳۰۰ درخواست در دقیقه → 429
