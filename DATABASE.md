# مستندات دیتابیس — PostgreSQL 16 + Prisma

فایل schema: `database/prisma/schema.prisma` — نمودار ERD: `database/erd.mmd`

## جدول‌ها

### امنیت و کاربران
| جدول | توضیح | PK | نکات |
|---|---|---|---|
| User | حساب کاربری | id (uuid) | `username` یکتا — `passwordHash` فقط bcrypt، هرگز رمز خام |
| Role | نقش‌های پویا | id | `name` یکتا؛ `scope` (all/units)، `unitIds[]` برای Data Permission |
| Permission | دسترسی‌های قابل تخصیص | id | `key` یکتا — مثل `wo.approve` |
| RolePermission | رابطه نقش↔دسترسی (M2M) | (roleId, permissionId) | FK به Role/Permission با Cascade |
| UserRole | رابطه کاربر↔نقش (M2M) | (userId, roleId) | یک کاربر چند نقش |
| AuditLog | رویدادهای حساس (فقط‌افزودنی) | id | ایندکس: at، (entity,ref)، userId — هیچ API حذف ندارد |

### سازمان و اشخاص
| جدول | PK | Unique | رابطه |
|---|---|---|---|
| Company / Site / Department / Location | id | code | سلسله‌مراتب با `parentId` (شرکت ← سایت ← دپارتمان ← واحد) |
| Position / Skill / Team / Shift | id | code | شیفت‌ها `extra` JSON با from/to |
| Person | id | code, personnelCode | FK منطقی به unit/position/team/shift — `skillIds[]` چندمهارتی |

### تجهیزات
| جدول | PK | Unique | ایندکس |
|---|---|---|---|
| Equipment | id | code | (unitId, archived)، (groupId) — `criticality` enum A/B/C، `customFields` JSON برای فیلدهای سفارشی |
| EquipmentGroup / EquipmentType / EquipmentStatus / Warehouse | id | code | Master Data پویا |
| MeterReading | id | — | (assetId, date) — کنتور ساعت/کیلومتر/سیکل/تولید |
| MasterItem | id | **(category, code)** | فهرست‌های پویا: گروه قطعه، انواع/حالت‌ها/علل خرابی، اولویت، وضعیت، نوع تعمیر، پیمانکار — ایندکس (category, archived) |

### تعمیرات
| جدول | PK | Unique | ایندکس |
|---|---|---|---|
| WorkOrder | id | number | (type, actualDate)، (equipmentId, actualDate)، (statusId, archived)، (technicianId) — `partsUsed` JSON (سند رسمی مصرف، StockMovement است) |
| PMPlan | id | code | (nextDue, active) — `freq` پویا: daily/weekly/monthly/.../hourly/custom |
| MaintenanceRequest | id | number | درخواست اپراتور → تبدیل به WO |
| Checklist / ChecklistCategory | id | code | چک‌لیست‌ساز پویا |
| ChecklistItem | id | — | (checklistId, order) — نوع پاسخ enum + حدود Min/Max/Normal/Warning |
| Inspection | id | — | (assetId, date) — بازرسی/کنترل روزانه، `woId` لینک WO خودکار |
| InspectionResult | id | — | (inspectionId) — پاسخ هر قلم |

### انبار
| جدول | PK | Unique | توضیح |
|---|---|---|---|
| SparePart | id | code | Min/Max/ReorderPoint/Reserved — ایندکس warehouseId |
| Inventory | id | **(partId, warehouseId)** | موجودی واقعی — فقط با StockMovement تغییر می‌کند |
| StockMovement | id | — | (partId, date)، (kind, date) — kind enum: receipt/issue/transfer/return/adjust/consume/reserve |

### سایر
Attachment (پیوست با اعتبارسنجی)، Notification، SystemSetting (key → JSON: شماره‌گذاری، دنباله‌ها، چیدمان داشبورد)،

## روابط مهم
- **One-to-Many:** Role→UserRole/RolePermission؛ Checklist→ChecklistItem (Cascade)؛ Inspection→InspectionResult (Cascade)؛ SparePart→Inventory (Cascade)
- **Many-to-Many:** User↔Role، Role↔Permission
- **ارجاع منطقی (بدون FK سخت):** WorkOrder.equipmentId/statusId/priorityId و... — عمدی، چون Master Data پویا Soft-Delete می‌شود و نباید رکوردهای تاریخی شکسته شوند.

## طراحی تاریخ‌ها
تاریخ‌های عملیاتی (actualDate، plannedDate، nextDue، date) **رشته شمسی** `YYYY/MM/DD` هستند — تصمیم عمدی برای تقویم جلالی؛ تبدیل به میلادی باعث خطای گزارش می‌شود. ثبت «تاریخ واقعی» و «تاریخ ثبت سیستم» (createdAt/updatedAt) جداست و تغییر تاریخ واقعی فقط با ردپای Audit (oldVal/newVal) انجام می‌شود.

## Migration و Seed
```bash
npx prisma migrate dev --name init --schema database/prisma/schema.prisma   # تولید migration
npx prisma migrate deploy --schema database/prisma/schema.prisma            # اعمال در Production
npx ts-node database/prisma/seed.ts                                         # Seed (Idempotent)
```
در Docker همه این‌ها خودکار در `docker-entrypoint.sh` اجرا می‌شوند. Seed شامل: Admin + ۶ کاربر (رمز از env، هش bcrypt)، ۷ نقش، ۲۹ Permission، وضعیت‌ها و اولویت‌های پایه.
