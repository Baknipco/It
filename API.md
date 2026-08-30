# مستندات REST API

**مستندات زنده Swagger/OpenAPI:** بعد از اجرا → `http://SERVER-IP:3000/api/docs` (در Production از طریق nginx: `/api/docs`)

همه پاسخ‌ها JSON. احراز هویت: هدر `Authorization: Bearer <JWT>`. خطاها: `400` اعتبارسنجی، `401` بدون توکن، `403` بدون Permission، `404` یافت نشد، `409` تعارض Sync، `429` Rate Limit.

## auth (احراز هویت)
| Method | URL | Auth | Permission | بدنه | پاسخ |
|---|---|---|---|---|---|
| POST | /api/auth/login | Public | — | `{username, password}` | `{accessToken, user:{roles, perms}}` |
| POST | /api/auth/logout | JWT | — | — | `{ok}` + ثبت Audit |
| GET | /api/auth/me | JWT | — | — | اطلاعات کاربر جاری |
| POST | /api/auth/change-password | JWT | — | `{oldPassword, newPassword≥8}` | `{ok}` |

## work-orders (هسته)
| Method | URL | Permission | توضیح |
|---|---|---|---|
| GET | /api/work-orders?from&to&type&statusId&unitId&equipmentId&technicianId&archived | wo.view | فهرست + فیلتر |
| GET | /api/work-orders/:id | wo.view | جزئیات |
| POST | /api/work-orders | wo.create | ایجاد — شماره خودکار `EM-1404-0001` از تنظیمات |
| PUT | /api/work-orders/:id | wo.edit | ویرایش/اتمام — **Transaction:** کسر قطعات + StockMovement + Audit اتمی؛ Rollback هنگام کمبود موجودی |
| POST | /api/work-orders/:id/status | wo.edit | `{statusId}` — تغییر وضعیت + Audit |
| DELETE | /api/work-orders/:id | wo.close | لغو (Soft) |

## equipment / master-data / سایر
| Method | URL | Permission | توضیح |
|---|---|---|---|
| GET/POST/PUT/DELETE | /api/equipment[/:id] | equipment.view/create/edit/delete | CRUD + تاریخچه `/api/equipment/:id/history` |
| GET/POST/DELETE | /api/master/:entity | dashboard.view / settings.manage | Master Data پویا — units, shifts, teams, statuses, priorities, failureTypes, maintenanceTypes, ... |
| GET/POST | /api/equipment-groups ، /api/units | — | Endpointهای صریح |
| GET/POST | /api/checklists ، PUT /api/checklists/:id | settings.manage | چک‌لیست + آیتم‌ها |
| GET/PUT/POST | /api/inspections[/:id] | equipment.view / wo.create | بازرسی — `POST /:id/complete` → **NOK ⇒ ایجاد خودکار WO (Business Rule)** |
| GET | /api/inventory?warehouseId ، GET/POST /api/stock-movements | parts.view / parts.stock | موجودی و تراکنش (Transaction + Rollback) |
| GET/POST/PUT | /api/spare-parts[/:id] | parts.view/create/edit | قطعات |
| GET/POST/PUT | /api/pm-plans[/:id] | pm.view/create/edit | PM — `POST /:id/execute {date}` → WO پیشگیرانه |
| GET | /api/dashboard?from&to | dashboard.view | KPIها (MTBF/MTTR/PM Compliance/هزینه) |
| GET | /api/reports/:kind?from&to&... | reports.view | گزارش ردیفی: wo, downtime, pmcomp, breakdown, backlog, tech, audit |
| GET/POST | /api/users ، PUT/DELETE /api/users/:id | users.manage | کاربران (رمز هش می‌شود) |
| GET | /api/audit-logs?q&action | audit.view | فقط خواندنی |
| POST | /api/attachments | equipment.edit | آپلود — MIME مجاز + حداکثر 10MB |
| GET | /api/health | Public | `{backend, database}` — برای Docker Healthcheck |

## پروتکل Sync (کلاینت/PWA)
| Method | URL | توضیح |
|---|---|---|
| GET | /api/sync/snapshot | Snapshot کامل برای Hydrate کلاینت چندکاربره |
| POST | /api/sync/op | `{collection, op: upsert/delete, row}` — عملیات صف آفلاین؛ به Endpoint دامنه (Transactionدار) مسیریابی می‌شود؛ تعارض → `409` |
| POST | /api/sync/replace | جایگزینی کامل یک Collection — فقط مدیر |

## نمونه
```bash
# ورود
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# ثبت دستور کار
curl -X POST http://localhost:3000/api/work-orders -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"EM","equipmentId":"...","unitId":"...","priorityId":"PR-1","statusId":"S-05",
       "plannedDate":"1404/12/10","actualDate":"1404/12/10","description":"خرابی هیدرولیک",
       "partsUsed":[],"laborCost":0,"contractorCost":0,"otherCost":0,"creatorId":"..."}'
```
