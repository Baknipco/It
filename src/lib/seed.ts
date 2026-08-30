/* داده‌های پایه نیپکو + تولید تاریخچه ۲۴ ماهه (WO، کنتور، تراکنش انبار) */
import type {
  DB, MasterItem, MasterKey, Person, User, Role, Asset, Part, StockTx,
  WorkOrder, PMPlan, MeterReading, Checklist, ChecklistItem, ChecklistResult,
  MaintenanceRequest, AuditLog, WOType,
} from './types';
import { addDaysJ, addMonthsJ, jStr, parseJ, todayStr, toJalaali, J_WEEKDAYS, J_MONTHS } from './jalali';
import { mulberry, pick, uid } from './utils';

const NOW = todayStr();
const SYS = 'سیستم';

function mi(key: MasterKey, id: string, code: string, name: string, extra?: Record<string, string>, parentId?: string): MasterItem {
  return { id, code, name, extra, parentId, active: true, sortOrder: 0, createdAt: NOW, createdBy: SYS };
}

/* ── Master Data ───────────────────────────────────────── */
const masters = {} as DB['masters'];

masters.companies = [mi('companies', 'co-1', 'NIPCO', 'شرکت صنعتی نیپکو', { kind: 'company' })];
masters.sites = [mi('sites', 'site-1', 'S-01', 'کارخانه مرکزی نیپکو — شهرک صنعتی', undefined, 'co-1')];
masters.departments = [
  mi('departments', 'dep-1', 'D-01', 'تولید', undefined, 'site-1'),
  mi('departments', 'dep-2', 'D-02', 'فنی و مهندسی', undefined, 'site-1'),
  mi('departments', 'dep-3', 'D-03', 'تعمیرات و نگهداری', undefined, 'site-1'),
  mi('departments', 'dep-4', 'D-04', 'انبار و تدارکات', undefined, 'site-1'),
  mi('departments', 'dep-5', 'D-05', 'کنترل کیفیت', undefined, 'site-1'),
];
masters.units = [
  mi('units', 'u-1', 'U-01', 'واحد پرس‌کاری', undefined, 'dep-1'),
  mi('units', 'u-2', 'U-02', 'واحد ماشین‌کاری', undefined, 'dep-1'),
  mi('units', 'u-3', 'U-03', 'واحد مونتاژ', undefined, 'dep-1'),
  mi('units', 'u-4', 'U-04', 'واحد تأسیسات', undefined, 'dep-2'),
  mi('units', 'u-5', 'U-05', 'واحد بسته‌بندی', undefined, 'dep-1'),
  mi('units', 'u-6', 'U-06', 'واحد تعمیرات مکانیک', undefined, 'dep-3'),
  mi('units', 'u-7', 'U-07', 'واحد تعمیرات برق', undefined, 'dep-3'),
  mi('units', 'u-8', 'U-08', 'انبار مرکزی', undefined, 'dep-4'),
];
masters.positions = [
  mi('positions', 'pos-1', 'P-01', 'مدیر تعمیرات و نگهداری'),
  mi('positions', 'pos-2', 'P-02', 'سرپرست تعمیرات'),
  mi('positions', 'pos-3', 'P-03', 'برنامه‌ریز تعمیرات'),
  mi('positions', 'pos-4', 'P-04', 'تکنسین مکانیک'),
  mi('positions', 'pos-5', 'P-05', 'تکنسین برق'),
  mi('positions', 'pos-6', 'P-06', 'تکنسین تأسیسات'),
  mi('positions', 'pos-7', 'P-07', 'اپراتور تولید'),
  mi('positions', 'pos-8', 'P-08', 'انباردار'),
  mi('positions', 'pos-9', 'P-09', 'کارشناس خرید'),
];
masters.skills = [
  mi('skills', 'sk-1', 'SK-01', 'هیدرولیک صنعتی'),
  mi('skills', 'sk-2', 'SK-02', 'پنوماتیک'),
  mi('skills', 'sk-3', 'SK-03', 'برق صنعتی و تابلو'),
  mi('skills', 'sk-4', 'SK-04', 'PLC و اتوماسیون'),
  mi('skills', 'sk-5', 'SK-05', 'جوشکاری'),
  mi('skills', 'sk-6', 'SK-06', 'تراشکاری و فرز'),
  mi('skills', 'sk-7', 'SK-07', 'یاتاقان، شفت و هم‌راستایی'),
  mi('skills', 'sk-8', 'SK-08', 'ایمنی و LOTO'),
];
masters.teams = [
  mi('teams', 't-1', 'T-01', 'تیم مکانیک شیفت صبح'),
  mi('teams', 't-2', 'T-02', 'تیم مکانیک شیفت عصر'),
  mi('teams', 't-3', 'T-03', 'تیم برق و اتوماسیون'),
  mi('teams', 't-4', 'T-04', 'تیم تأسیسات'),
  mi('teams', 't-5', 'T-05', 'تیم پیمانکاری پارس'),
];
masters.shifts = [
  mi('shifts', 'sh-1', 'SH-1', 'شیفت صبح', { from: '06:00', to: '14:00' }),
  mi('shifts', 'sh-2', 'SH-2', 'شیفت عصر', { from: '14:00', to: '22:00' }),
  mi('shifts', 'sh-3', 'SH-3', 'شیفت شب', { from: '22:00', to: '06:00' }),
  mi('shifts', 'sh-4', 'SH-4', 'شیفت اداری', { from: '08:00', to: '16:00' }),
];
masters.equipmentGroups = [
  mi('equipmentGroups', 'g-1', 'G-01', 'ماشین‌آلات تولید'),
  mi('equipmentGroups', 'g-2', 'G-02', 'تأسیسات و یوتیلیتی'),
  mi('equipmentGroups', 'g-3', 'G-03', 'حمل‌ونقل داخلی'),
  mi('equipmentGroups', 'g-4', 'G-04', 'ابزار دقیق و کنترل'),
];
masters.equipmentTypes = [
  mi('equipmentTypes', 'ty-1', 'TY-01', 'پرس هیدرولیک', undefined, 'g-1'),
  mi('equipmentTypes', 'ty-2', 'TY-02', 'دستگاه CNC', undefined, 'g-1'),
  mi('equipmentTypes', 'ty-3', 'TY-03', 'نوار نقاله', undefined, 'g-1'),
  mi('equipmentTypes', 'ty-4', 'TY-04', 'کمپرسور هوا', undefined, 'g-2'),
  mi('equipmentTypes', 'ty-5', 'TY-05', 'دیگ بخار', undefined, 'g-2'),
  mi('equipmentTypes', 'ty-6', 'TY-06', 'چیلر', undefined, 'g-2'),
  mi('equipmentTypes', 'ty-7', 'TY-07', 'لیفتراک', undefined, 'g-3'),
  mi('equipmentTypes', 'ty-8', 'TY-08', 'جرثقیل سقفی', undefined, 'g-3'),
  mi('equipmentTypes', 'ty-9', 'TY-09', 'پمپ', undefined, 'g-2'),
  mi('equipmentTypes', 'ty-10', 'TY-10', 'تابلو برق', undefined, 'g-4'),
];
masters.partGroups = [
  mi('partGroups', 'pg-1', 'PG-01', 'آب‌بندی و اورینگ'),
  mi('partGroups', 'pg-2', 'PG-02', 'روغن و روانکار'),
  mi('partGroups', 'pg-3', 'PG-03', 'بلبرینگ و بوش'),
  mi('partGroups', 'pg-4', 'PG-04', 'تسمه و زنجیر'),
  mi('partGroups', 'pg-5', 'PG-05', 'فیلتر'),
  mi('partGroups', 'pg-6', 'PG-06', 'قطعات برقی'),
  mi('partGroups', 'pg-7', 'PG-07', 'هیدرولیک'),
  mi('partGroups', 'pg-8', 'PG-08', 'پنوماتیک'),
];
masters.warehouses = [
  mi('warehouses', 'wh-1', 'WH-01', 'انبار مرکزی قطعات یدکی'),
  mi('warehouses', 'wh-2', 'WH-02', 'انبار روغن و مواد مصرفی'),
  mi('warehouses', 'wh-3', 'WH-03', 'انبار قطعات برقی'),
];
masters.failureTypes = [
  mi('failureTypes', 'ft-1', 'F-01', 'هیدرولیک'),
  mi('failureTypes', 'ft-2', 'F-02', 'مکانیکی'),
  mi('failureTypes', 'ft-3', 'F-03', 'برقی'),
  mi('failureTypes', 'ft-4', 'F-04', 'پنوماتیک'),
  mi('failureTypes', 'ft-5', 'F-05', 'خطای اپراتوری'),
];
masters.failureModes = [
  mi('failureModes', 'fm-1', 'FM-01', 'نشتی روغن هیدرولیک', undefined, 'ft-1'),
  mi('failureModes', 'fm-2', 'FM-02', 'افت فشار هیدرولیک', undefined, 'ft-1'),
  mi('failureModes', 'fm-3', 'FM-03', 'خرابی پمپ هیدرولیک', undefined, 'ft-1'),
  mi('failureModes', 'fm-4', 'FM-04', 'شکست یاتاقان', undefined, 'ft-2'),
  mi('failureModes', 'fm-5', 'FM-05', 'پارگی تسمه', undefined, 'ft-2'),
  mi('failureModes', 'fm-6', 'FM-06', 'لرزش غیرعادی', undefined, 'ft-2'),
  mi('failureModes', 'fm-7', 'FM-07', 'سوختن الکتروموتور', undefined, 'ft-3'),
  mi('failureModes', 'fm-8', 'FM-08', 'خطای درایو / اینورتر', undefined, 'ft-3'),
  mi('failureModes', 'fm-9', 'FM-09', 'قطعی سنسور', undefined, 'ft-3'),
  mi('failureModes', 'fm-10', 'FM-10', 'نشتی هوای فشرده', undefined, 'ft-4'),
  mi('failureModes', 'fm-11', 'FM-11', 'بارگذاری اشتباه', undefined, 'ft-5'),
];
masters.failureCauses = [
  mi('failureCauses', 'fc-1', 'FC-01', 'سایش طبیعی'),
  mi('failureCauses', 'fc-2', 'FC-02', 'عدم روانکاری مناسب'),
  mi('failureCauses', 'fc-3', 'FC-03', 'خستگی material'),
  mi('failureCauses', 'fc-4', 'FC-04', 'نوسان برق'),
  mi('failureCauses', 'fc-5', 'FC-05', 'خطای اپراتور'),
  mi('failureCauses', 'fc-6', 'FC-06', 'فرسودگی و عمر قطعه'),
  mi('failureCauses', 'fc-7', 'FC-07', 'آلودگی روغن'),
  mi('failureCauses', 'fc-8', 'FC-08', 'نصب نادرست'),
];
masters.priorities = [
  mi('priorities', 'pr-1', 'PR-1', 'بحرانی', { rank: '1', color: 'bad' }),
  mi('priorities', 'pr-2', 'PR-2', 'بالا', { rank: '2', color: 'warn' }),
  mi('priorities', 'pr-3', 'PR-3', 'متوسط', { rank: '3', color: 'info' }),
  mi('priorities', 'pr-4', 'PR-4', 'پایین', { rank: '4', color: 'muted' }),
];
masters.statuses = [
  mi('statuses', 'st-draft', 'S-01', 'پیش‌نویس', { kind: 'muted', scope: 'wo' }),
  mi('statuses', 'st-sub', 'S-02', 'ثبت‌شده', { kind: 'info', scope: 'wo' }),
  mi('statuses', 'st-app', 'S-03', 'تأییدشده', { kind: 'teal', scope: 'wo' }),
  mi('statuses', 'st-assign', 'S-04', 'تخصیص‌یافته', { kind: 'petrol', scope: 'wo' }),
  mi('statuses', 'st-prog', 'S-05', 'در حال اجرا', { kind: 'warn', scope: 'wo' }),
  mi('statuses', 'st-wpart', 'S-06', 'انتظار قطعه', { kind: 'warn', scope: 'wo' }),
  mi('statuses', 'st-wprod', 'S-07', 'انتظار تولید', { kind: 'warn', scope: 'wo' }),
  mi('statuses', 'st-comp', 'S-08', 'تکمیل‌شده', { kind: 'ok', scope: 'wo' }),
  mi('statuses', 'st-close', 'S-09', 'بسته‌شده', { kind: 'ok2', scope: 'wo' }),
  mi('statuses', 'st-cancel', 'S-10', 'لغوشده', { kind: 'bad', scope: 'wo' }),
  mi('statuses', 'st-rej', 'S-11', 'ردشده', { kind: 'bad', scope: 'wo' }),
  mi('statuses', 'st-hold', 'S-12', 'معلق', { kind: 'muted', scope: 'wo' }),
  mi('statuses', 'st-conv', 'S-13', 'تبدیل به WO', { kind: 'teal', scope: 'req' }),
  mi('statuses', 'eq-op', 'E-01', 'فعال', { kind: 'ok', scope: 'asset' }),
  mi('statuses', 'eq-standby', 'E-02', 'آماده‌به‌کار', { kind: 'info', scope: 'asset' }),
  mi('statuses', 'eq-down', 'E-03', 'خراب', { kind: 'bad', scope: 'asset' }),
  mi('statuses', 'eq-maint', 'E-04', 'در تعمیر', { kind: 'warn', scope: 'asset' }),
  mi('statuses', 'eq-out', 'E-05', 'از رده خارج', { kind: 'muted', scope: 'asset' }),
];
masters.maintenanceTypes = [
  mi('maintenanceTypes', 'mt-1', 'MT-01', 'بازرسی روزانه', { parent: 'PM' }),
  mi('maintenanceTypes', 'mt-2', 'MT-02', 'سرویس دوره‌ای', { parent: 'PM' }),
  mi('maintenanceTypes', 'mt-3', 'MT-03', 'اورهال اساسی', { parent: 'PM' }),
  mi('maintenanceTypes', 'mt-4', 'MT-04', 'تعمیر اضطراری', { parent: 'EM' }),
  mi('maintenanceTypes', 'mt-5', 'MT-05', 'رفع خرابی فوری', { parent: 'EM' }),
  mi('maintenanceTypes', 'mt-6', 'MT-06', 'اصلاحی برنامه‌ریزی‌شده', { parent: 'CM' }),
  mi('maintenanceTypes', 'mt-7', 'MT-07', 'اصلاحی ناشی از بازرسی', { parent: 'CM' }),
];
masters.contractors = [
  mi('contractors', 'ct-1', 'CT-01', 'پیمانکاری صنعتی پارس'),
  mi('contractors', 'ct-2', 'CT-02', 'شرکت فنی آریا گستر'),
];

/* ── اشخاص و کاربران ──────────────────────────────────── */
function person(id: string, code: string, first: string, last: string, kind: Person['kind'], unitId: string, posId: string, teamId: string, shiftId: string, skills: string[]): Person {
  return {
    id, code, firstName: first, lastName: last,
    personnelCode: code.replace('P-', ''),
    mobile: `۰۹۱۵${code.slice(-3)}۰۰${code.slice(-2)}`,
    unitId, positionId: posId, specialtyId: skills[0], teamId, shiftId, kind,
    active: true, skillIds: skills, certificates: skills[0] ? [`گواهینامه ${'HSE'} — ${code}`] : [],
    createdAt: NOW, createdBy: SYS,
  };
}

const persons: Person[] = [
  person('p-00', 'P-100', 'سروش', 'کمالی', 'manager', 'u-6', 'pos-1', 't-1', 'sh-4', ['sk-8', 'sk-1']),
  person('p-01', 'P-101', 'امیر', 'رضایی', 'manager', 'u-6', 'pos-1', 't-1', 'sh-4', ['sk-1', 'sk-7', 'sk-8']),
  person('p-02', 'P-102', 'حسین', 'کاظمی', 'supervisor', 'u-6', 'pos-2', 't-1', 'sh-1', ['sk-1', 'sk-2']),
  person('p-03', 'P-103', 'محمد', 'ابراهیمی', 'technician', 'u-6', 'pos-4', 't-1', 'sh-1', ['sk-1', 'sk-7']),
  person('p-04', 'P-104', 'علی', 'محمدی', 'technician', 'u-6', 'pos-4', 't-2', 'sh-2', ['sk-2', 'sk-5']),
  person('p-05', 'P-105', 'رضا', 'قاسمی', 'technician', 'u-7', 'pos-5', 't-3', 'sh-1', ['sk-3', 'sk-4']),
  person('p-06', 'P-106', 'سعید', 'نوری', 'technician', 'u-7', 'pos-5', 't-3', 'sh-2', ['sk-3']),
  person('p-07', 'P-107', 'کریم', 'حسینی', 'technician', 'u-4', 'pos-6', 't-4', 'sh-1', ['sk-2', 'sk-5']),
  person('p-08', 'P-108', 'مجید', 'توکلی', 'planner', 'u-6', 'pos-3', 't-1', 'sh-4', ['sk-8']),
  person('p-09', 'P-109', 'نرگس', 'احمدی', 'warehouse', 'u-8', 'pos-8', 't-1', 'sh-4', ['sk-8']),
  person('p-10', 'P-110', 'فرهاد', 'شریفی', 'operator', 'u-1', 'pos-7', 't-1', 'sh-1', []),
  person('p-11', 'P-111', 'بهرام', 'صادقی', 'operator', 'u-2', 'pos-7', 't-2', 'sh-2', []),
  person('p-12', 'P-112', 'لیلا', 'موسوی', 'planner', 'u-6', 'pos-9', 't-1', 'sh-4', []),
  person('p-13', 'P-113', 'مهدی', 'رستمی', 'contractor', 'u-6', 'pos-4', 't-5', 'sh-1', ['sk-5', 'sk-6']),
  person('p-14', 'P-114', 'اکبر', 'جعفری', 'technician', 'u-2', 'pos-4', 't-2', 'sh-1', ['sk-6', 'sk-4']),
];

const roles: Role[] = [
  { id: 'r-admin', name: 'مدیر سیستم', perms: ['*'], scope: 'all' },
  { id: 'r-manager', name: 'مدیر تعمیرات', perms: ['dashboard.view', 'equipment.view', 'equipment.create', 'equipment.edit', 'wo.view', 'wo.create', 'wo.edit', 'wo.approve', 'wo.close', 'wo.assign', 'wo.export', 'pm.view', 'pm.create', 'pm.edit', 'parts.view', 'parts.create', 'parts.edit', 'reports.view', 'reports.export', 'admin.view', 'requests.view', 'requests.create'], scope: 'all' },
  { id: 'r-planner', name: 'برنامه‌ریز', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'wo.create', 'wo.edit', 'wo.assign', 'wo.export', 'pm.view', 'pm.create', 'pm.edit', 'parts.view', 'reports.view', 'reports.export', 'requests.view', 'requests.create'], scope: 'all' },
  { id: 'r-tech', name: 'تکنسین', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'wo.create', 'wo.start', 'wo.complete', 'pm.view', 'parts.view', 'requests.view', 'requests.create'], scope: 'all' },
  { id: 'r-wh', name: 'انباردار', perms: ['dashboard.view', 'parts.view', 'parts.create', 'parts.edit', 'parts.stock', 'reports.view', 'reports.export'], scope: 'all' },
  { id: 'r-viewer', name: 'ناظر (فقط مشاهده)', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'pm.view', 'parts.view', 'reports.view', 'requests.view'], scope: 'all' },
];

const users: User[] = [
  { id: 'us-1', username: 'admin', password: 'admin123', personId: 'p-00', roleId: 'r-admin', active: true },
  { id: 'us-2', username: 'manager', password: '123456', personId: 'p-01', roleId: 'r-manager', active: true },
  { id: 'us-3', username: 'planner', password: '123456', personId: 'p-08', roleId: 'r-planner', active: true },
  { id: 'us-4', username: 'tech', password: '123456', personId: 'p-03', roleId: 'r-tech', active: true },
  { id: 'us-5', username: 'warehouse', password: '123456', personId: 'p-09', roleId: 'r-wh', active: true },
  { id: 'us-6', username: 'viewer', password: '123456', personId: 'p-12', roleId: 'r-viewer', active: true },
];

/* ── تجهیزات ──────────────────────────────────────────── */
function asset(id: string, code: string, name: string, typeId: string, unitId: string, groupId: string, crit: Asset['criticality'], opts: Partial<Asset> = {}): Asset {
  return {
    id, code, name, typeId, unitId, groupId, criticality: crit, statusId: 'eq-op',
    meterEnabled: false, installDate: addMonthsJ(NOW, -26), commissionDate: addMonthsJ(NOW, -25),
    createdAt: NOW, createdBy: SYS, ...opts,
  };
}

const assets: Asset[] = [
  asset('a-01', 'EQ-1001', 'پرس هیدرولیک ۱۵۰۰ تن', 'ty-1', 'u-1', 'g-1', 'A', { serialNo: 'HYD-2019-4512', assetNo: 'AM-10021', manufacturer: 'ایدرو پرس', model: 'IP-1500H', capacity: '۱۵۰۰ تن', location: 'سالن ۱ — فونداسیون A', meterEnabled: true, meterType: 'cycle', meterUnit: 'سیکل', customFields: { 'توان موتور': '۷۵ کیلووات', 'فشار کاری': '۲۵۰ بار' } }),
  asset('a-02', 'EQ-1002', 'پرس هیدرولیک ۸۰۰ تن', 'ty-1', 'u-1', 'g-1', 'A', { serialNo: 'HYD-2021-1187', assetNo: 'AM-10045', manufacturer: 'ایدرو پرس', model: 'IP-800H', capacity: '۸۰۰ تن', location: 'سالن ۱ — فونداسیون B', meterEnabled: true, meterType: 'cycle', meterUnit: 'سیکل' }),
  asset('a-03', 'EQ-1003', 'کمپرسور هوا GA75', 'ty-4', 'u-4', 'g-2', 'A', { serialNo: 'AC-88213', manufacturer: 'Atlas Copco', model: 'GA 75 VSD', capacity: '۷۵ کیلووات', location: 'کمپرسورخانه', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-04', 'EQ-1004', 'کمپرسور هوا ۵۵ کیلووات', 'ty-4', 'u-4', 'g-2', 'B', { serialNo: 'IR-55231', manufacturer: 'Ingersoll Rand', model: 'R55n', capacity: '۵۵ کیلووات', location: 'کمپرسورخانه', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-05', 'EQ-1005', 'لیفتراک تویوتا ۳ تن', 'ty-7', 'u-3', 'g-3', 'B', { serialNo: 'TY-30912', manufacturer: 'Toyota', model: '8FG30', capacity: '۳ تن', location: 'محوطه سالن ۲', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-06', 'EQ-1006', 'لیفتراک هلی ۲.۵ تن', 'ty-7', 'u-5', 'g-3', 'C', { serialNo: 'HL-20871', manufacturer: 'HELI', model: 'CPQD25', capacity: '۲.۵ تن', location: 'انبار محصول', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-07', 'EQ-1007', 'دستگاه CNC زیمنس', 'ty-2', 'u-2', 'g-1', 'A', { serialNo: 'SM-77420', manufacturer: 'DMG Mori', model: 'NLX 2500', capacity: '۳ محور', location: 'سالن ماشین‌کاری', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-08', 'EQ-1008', 'تراش تبریز TN71', 'ty-2', 'u-2', 'g-1', 'B', { serialNo: 'TZ-11209', manufacturer: 'ماشین‌سازی تبریز', model: 'TN71', location: 'سالن ماشین‌کاری' }),
  asset('a-09', 'EQ-1009', 'نوار نقاله خط ۱', 'ty-3', 'u-3', 'g-1', 'B', { location: 'سالن ۲ — مسیر مونتاژ', capacity: '۴۰ متر' }),
  asset('a-10', 'EQ-1010', 'نوار نقاله خط ۲', 'ty-3', 'u-3', 'g-1', 'C', { location: 'سالن ۲ — مسیر بسته‌بندی' }),
  asset('a-11', 'EQ-1011', 'دیگ بخار ۵ تنی', 'ty-5', 'u-4', 'g-2', 'A', { serialNo: 'BL-5023', manufacturer: 'آذران دما', model: 'AD-5000', capacity: '۵ تن بخار', location: 'موتورخانه' }),
  asset('a-12', 'EQ-1012', 'چیلر تراکمی ۱۲۰ تن', 'ty-6', 'u-4', 'g-2', 'B', { manufacturer: 'ساراول', model: 'SC-120', capacity: '۱۲۰ تن تبرید', location: 'موتورخانه' }),
  asset('a-13', 'EQ-1013', 'جرثقیل سقفی ۱۰ تن', 'ty-8', 'u-1', 'g-3', 'B', { manufacturer: 'جرثقیل‌سازی اراک', capacity: '۱۰ تن', location: 'سالن ۱' }),
  asset('a-14', 'EQ-1014', 'پمپ آتش‌نشانی اصلی', 'ty-9', 'u-4', 'g-2', 'A', { manufacturer: 'پمپیران', model: 'PM-400', location: 'ایستگاه آتش‌نشانی' }),
  asset('a-15', 'EQ-1015', 'تابلو برق اصلی MD-1', 'ty-10', 'u-7', 'g-4', 'A', { location: 'پست برق' }),
  asset('a-16', 'EQ-1016', 'دستگاه بسته‌بندی شرینک', 'ty-3', 'u-5', 'g-1', 'C', { manufacturer: 'پک‌ماشین', model: 'PM-600', location: 'سالن بسته‌بندی' }),
  asset('a-17', 'EQ-1017', 'فرز CNC عمودی', 'ty-2', 'u-2', 'g-1', 'B', { manufacturer: 'Haas', model: 'VF-2', location: 'سالن ماشین‌کاری', meterEnabled: true, meterType: 'hour', meterUnit: 'ساعت کارکرد' }),
  asset('a-18', 'EQ-1018', 'پمپ هیدرولیک واحد پرس', 'ty-9', 'u-1', 'g-2', 'A', { manufacturer: 'Rexroth', model: 'A10VSO71', location: 'سالن ۱ — اتاق هیدرولیک', statusId: 'eq-maint' }),
];

/* ── قطعات و انبار ────────────────────────────────────── */
function part(id: string, code: string, name: string, groupId: string, wh: string, unit: string, price: number, min: number, brand?: string): Part {
  return {
    id, code, name, groupId, unit, warehouseId: wh, min, max: min * 4,
    reorderPoint: Math.ceil(min * 1.5), stock: 0, reserved: 0, price, brand,
    bin: `R${wh.slice(-1)}-S${(min % 4) + 1}`, createdAt: NOW, createdBy: SYS,
  };
}

const parts: Part[] = [
  part('pt-01', 'PT-2001', 'سیل پمپ هیدرولیک Rexroth', 'pg-7', 'wh-1', 'عدد', 18_500_000, 4, 'Rexroth'),
  part('pt-02', 'PT-2002', 'روغن هیدرولیک ۶۸ (بشکه ۲۰۸ لیتری)', 'pg-2', 'wh-2', 'بشکه', 92_000_000, 3, 'ایرانول'),
  part('pt-03', 'PT-2003', 'بلبرینگ ۶۲۰۸-2RS', 'pg-3', 'wh-1', 'عدد', 4_200_000, 10, 'SKF'),
  part('pt-04', 'PT-2004', 'تسمه شیاری B-2400', 'pg-4', 'wh-1', 'عدد', 1_850_000, 8, 'Gates'),
  part('pt-05', 'PT-2005', 'فیلتر هوای کمپرسور GA75', 'pg-5', 'wh-1', 'عدد', 6_400_000, 6, 'Atlas Copco'),
  part('pt-06', 'PT-2006', 'فیلتر روغن کمپرسور', 'pg-5', 'wh-1', 'عدد', 3_900_000, 6, 'Atlas Copco'),
  part('pt-07', 'PT-2007', 'روغن کمپرسور Roto-Xtend (۲۰ لیتری)', 'pg-2', 'wh-2', 'گالن', 46_000_000, 4, 'Atlas Copco'),
  part('pt-08', 'PT-2008', 'شیلنگ هیدرولیک ۱ اینچ (متر)', 'pg-7', 'wh-1', 'متر', 850_000, 20),
  part('pt-09', 'PT-2009', 'اورینگ کیت پرس ۱۵۰۰ تن', 'pg-1', 'wh-1', 'کیت', 24_000_000, 2),
  part('pt-10', 'PT-2010', 'کنتاکتور ۹۵ آمپر اشنایدر', 'pg-6', 'wh-3', 'عدد', 7_800_000, 4, 'Schneider'),
  part('pt-11', 'PT-2011', 'اینورتر ۷۵ کیلووات', 'pg-6', 'wh-3', 'عدد', 380_000_000, 1, 'Siemens'),
  part('pt-12', 'PT-2012', 'سنسور القایی M18', 'pg-6', 'wh-3', 'عدد', 2_400_000, 12, 'Omron'),
  part('pt-13', 'PT-2013', 'گریس نسوز EP2 (کارتن ۱۶ کیلویی)', 'pg-2', 'wh-2', 'کارتن', 28_500_000, 3, 'شلاتون'),
  part('pt-14', 'PT-2014', 'زنجیر نقاله مدولار (متر)', 'pg-4', 'wh-1', 'متر', 5_600_000, 6),
  part('pt-15', 'PT-2015', 'پک کامل واشر و آب‌بندی دیگ بخار', 'pg-1', 'wh-1', 'کیت', 56_000_000, 1),
  part('pt-16', 'PT-2016', 'المنت حرارتی ۳ کیلووات', 'pg-6', 'wh-3', 'عدد', 3_200_000, 6),
  part('pt-17', 'PT-2017', 'یاتاقان UCP-210', 'pg-3', 'wh-1', 'عدد', 6_800_000, 6, 'FAG'),
  part('pt-18', 'PT-2018', 'شیر برقی پنوماتیک ۵/۲', 'pg-8', 'wh-1', 'عدد', 2_900_000, 8, 'Festo'),
  part('pt-19', 'PT-2019', 'لنت ترمز لیفتراک', 'pg-3', 'wh-1', 'دست', 9_400_000, 3),
  part('pt-20', 'PT-2020', 'تسمه تایمینگ دستگاه بسته‌بندی', 'pg-4', 'wh-1', 'عدد', 2_100_000, 5),
];

/* ── چک‌لیست‌ها ───────────────────────────────────────── */
const checklists: Checklist[] = [
  { id: 'cl-1', code: 'CL-01', name: 'کنترل روزانه لیفتراک', category: 'کنترل روزانه', active: true, createdAt: NOW, createdBy: SYS },
  { id: 'cl-2', code: 'CL-02', name: 'سرویس ماهانه کمپرسور', category: 'سرویس دوره‌ای', active: true, createdAt: NOW, createdBy: SYS },
  { id: 'cl-3', code: 'CL-03', name: 'بازرسی هفتگی پرس هیدرولیک', category: 'بازرسی', active: true, createdAt: NOW, createdBy: SYS },
];
const checklistItems: ChecklistItem[] = [
  { id: 'ci-11', checklistId: 'cl-1', title: 'سطح روغن هیدرولیک', type: 'oknok', order: 1, mandatory: true },
  { id: 'ci-12', checklistId: 'cl-1', title: 'سیستم ترمز', type: 'oknok', order: 2, mandatory: true },
  { id: 'ci-13', checklistId: 'cl-1', title: 'شاخک‌ها و زنجیر بالابر', type: 'oknok', order: 3, mandatory: true },
  { id: 'ci-14', checklistId: 'cl-1', title: 'بوق و چراغ هشدار', type: 'oknok', order: 4, mandatory: true },
  { id: 'ci-15', checklistId: 'cl-1', title: 'فشار لاستیک‌ها (PSI)', type: 'numeric', order: 5, mandatory: false, unit: 'PSI', min: 80, max: 130, normalMax: 115, warnMax: 125 },
  { id: 'ci-16', checklistId: 'cl-1', title: 'نشتی مشاهده‌شده', type: 'yesno', order: 6, mandatory: true },
  { id: 'ci-21', checklistId: 'cl-2', title: 'فشار روغن (bar)', type: 'numeric', order: 1, mandatory: true, unit: 'bar', min: 3, max: 9, normalMax: 7.5, warnMax: 8.5 },
  { id: 'ci-22', checklistId: 'cl-2', title: 'دمای خروجی (°C)', type: 'numeric', order: 2, mandatory: true, unit: '°C', min: 60, max: 105, normalMax: 92, warnMax: 100 },
  { id: 'ci-23', checklistId: 'cl-2', title: 'تعویض فیلتر هوا', type: 'oknok', order: 3, mandatory: true },
  { id: 'ci-24', checklistId: 'cl-2', title: 'نشتی هوای فشرده', type: 'oknok', order: 4, mandatory: true },
  { id: 'ci-25', checklistId: 'cl-2', title: 'تخلیه رطوبت‌گیر', type: 'oknok', order: 5, mandatory: false },
  { id: 'ci-31', checklistId: 'cl-3', title: 'نشتی هیدرولیک بدنه', type: 'oknok', order: 1, mandatory: true },
  { id: 'ci-32', checklistId: 'cl-3', title: 'فشار سیستم (bar)', type: 'numeric', order: 2, mandatory: true, unit: 'bar', min: 200, max: 280, normalMax: 255, warnMax: 270 },
  { id: 'ci-33', checklistId: 'cl-3', title: 'عملکرد سنسورهای حفاظتی', type: 'passfail', order: 3, mandatory: true },
  { id: 'ci-34', checklistId: 'cl-3', title: 'لرزش و صدای غیرعادی', type: 'oknok', order: 4, mandatory: true },
];

/* ── تولید تاریخچه ۲۴ ماهه ─────────────────────────────── */
const rnd = mulberry(14050612);
const techs = ['p-03', 'p-04', 'p-05', 'p-06', 'p-07', 'p-13', 'p-14'];
const emDesc = [
  'خرابی ناگهانی در حین کار — توقف کامل خط',
  'نشتی شدید روغن هیدرولیک مشاهده شد',
  'تجهیز زیر بار خاموش شد و روشن نمی‌شود',
  'صدای غیرعادی و لرزش شدید از یاتاقان اصلی',
  'خطای درایو و توقف خودکار دستگاه',
  'پارگی تسمه و توقف انتقال',
];
const cmDesc = [
  'رفع نشتی جزئی طبق گزارش بازرسی',
  'تعویض قطعه فرسوده قبل از خرابی کامل',
  'اصلاح هم‌راستایی شفت و یاتاقان',
  'تعمیر سیستم پنوماتیک طبق درخواست اپراتور',
  'رفع خطای سنسور و کالیبراسیون مجدد',
];
const actions = [
  'تعویض قطعه معیوب، تست عملکرد و تحویل به تولید',
  'تعمیر اساسی، تنظیم مجدد و روغن‌کاری کامل',
  'تعویض یاتاقان و هم‌راستایی با ساعت اندیکاتور',
  'تعویض تسمه و تنظیم کشش، تست زیر بار',
  'بازرسی مدار فرمان، تعویض قطعه و تست ایمنی',
];

const seq: Record<string, number> = { EQ: 1019, PT: 2021 };
function nextNo(type: string, year: number) {
  const key = `${type}-${year}`;
  seq[key] = (seq[key] || 0) + 1;
  return `${type}-${year}-${String(seq[key]).padStart(4, '0')}`;
}

const workOrders: WorkOrder[] = [];
const stockTx: StockTx[] = [];
const partUsageAgg: Record<string, number> = {};

const monthsCount = 24;
for (let m = monthsCount - 1; m >= 0; m--) {
  const base = addMonthsJ(NOW, -m);
  const bd = parseJ(base)!;
  const cnt = 5 + Math.floor(rnd() * 4) + (m === 0 ? 3 : 0);
  for (let i = 0; i < cnt; i++) {
    const a = pick(rnd, assets);
    const tr = rnd();
    const type: WOType = tr < 0.45 ? 'PM' : tr < 0.78 ? 'CM' : 'EM';
    const day = 1 + Math.floor(rnd() * 26);
    const actualDate = m === 0 ? (day > parseJ(NOW)!.jd ? jStr(bd.jy, bd.jm, Math.max(1, parseJ(NOW)!.jd - 1 - Math.floor(rnd() * 4))) : jStr(bd.jy, bd.jm, day)) : jStr(bd.jy, bd.jm, day);
    const jy = parseJ(actualDate)!.jy;
    const createdDays = Math.floor(rnd() * 3);
    let createdAt = addDaysJ(actualDate, createdDays);
    if (createdAt > NOW) createdAt = NOW;
    const tech = pick(rnd, techs);
    const isOld = m >= 2;
    let statusId: string;
    const sr = rnd();
    if (type === 'PM') statusId = isOld || sr < 0.62 ? 'st-close' : sr < 0.78 ? 'st-comp' : sr < 0.88 ? 'st-prog' : 'st-assign';
    else statusId = isOld || sr < 0.55 ? 'st-close' : sr < 0.68 ? 'st-comp' : sr < 0.8 ? 'st-prog' : sr < 0.88 ? 'st-wpart' : 'st-assign';
    if (m === 0 && rnd() < 0.3) statusId = pick(rnd, ['st-sub', 'st-app', 'st-assign', 'st-prog']);

    // تأخیر PM: برنامه در برابر واقعی
    let plannedDate = actualDate;
    if (type === 'PM') {
      const d = rnd();
      plannedDate = d < 0.55 ? actualDate : addDaysJ(actualDate, -(1 + Math.floor(rnd() * 6)));
    } else if (rnd() < 0.3) plannedDate = addDaysJ(actualDate, 1 + Math.floor(rnd() * 3));

    const downtime = type === 'EM' ? 45 + Math.floor(rnd() * 380) : type === 'CM' ? 20 + Math.floor(rnd() * 160) : 30 + Math.floor(rnd() * 70);
    const partsUsed = [];
    const pn = type === 'PM' ? Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < pn; k++) {
      const p = pick(rnd, parts);
      const qty = 1 + Math.floor(rnd() * 3);
      partsUsed.push({ partId: p.id, qty, cost: qty * p.price });
      partUsageAgg[p.id] = (partUsageAgg[p.id] || 0) + qty;
    }
    const laborCost = (2 + Math.floor(rnd() * 14)) * 1_000_000;
    const contractorCost = rnd() < 0.12 ? (15 + Math.floor(rnd() * 60)) * 1_000_000 : 0;
    const done = statusId === 'st-comp' || statusId === 'st-close';
    const wo: WorkOrder = {
      id: uid('wo'), number: nextNo(type, jy), type,
      subtypeId: type === 'PM' ? pick(rnd, ['mt-1', 'mt-2']) : type === 'EM' ? pick(rnd, ['mt-4', 'mt-5']) : pick(rnd, ['mt-6', 'mt-7']),
      equipmentId: a.id, unitId: a.unitId,
      requesterId: type === 'CM' ? pick(rnd, ['p-10', 'p-11']) : undefined,
      creatorId: 'p-08', responsibleId: 'p-02',
      technicianId: tech, teamId: pick(rnd, ['t-1', 't-2', 't-3', 't-4']),
      shiftId: pick(rnd, ['sh-1', 'sh-2', 'sh-3']),
      priorityId: type === 'EM' ? pick(rnd, ['pr-1', 'pr-2']) : pick(rnd, ['pr-2', 'pr-3', 'pr-4']),
      statusId, plannedDate, actualDate,
      startTime: done ? '08:30' : undefined,
      endTime: done ? '13:45' : undefined,
      downtimeMin: done ? downtime : 0,
      lostProduction: done && a.criticality === 'A' && type !== 'PM' ? `${10 + Math.floor(rnd() * 90)} قطعه` : undefined,
      failureTypeId: type === 'PM' ? undefined : pick(rnd, masters.failureTypes).id,
      failureModeId: type === 'PM' ? undefined : pick(rnd, masters.failureModes).id,
      failureCauseId: type === 'PM' ? undefined : pick(rnd, masters.failureCauses).id,
      rootCause: type !== 'PM' && done && rnd() < 0.6 ? pick(rnd, ['فرسودگی قطعه و پایان عمر مفید', 'عدم اجرای روانکاری طبق برنامه', 'نوسان برق شبکه داخلی', 'خطا در بارگذاری توسط اپراتور']) : undefined,
      description: type === 'EM' ? pick(rnd, emDesc) : type === 'CM' ? pick(rnd, cmDesc) : `اجرای سرویس دوره‌ای طبق برنامه ${a.name}`,
      action: done ? pick(rnd, actions) : undefined,
      result: done ? pick(rnd, ['تجهیز به‌صورت کامل به مدار بازگشت', 'تحویل به تولید پس از تست زیر بار', 'رفع نقص و پایش در شیفت بعد']) : undefined,
      partsUsed, laborCost, contractorCost, otherCost: rnd() < 0.2 ? 2_500_000 : 0,
      completedAt: done ? `${actualDate} 14:20` : undefined,
      approvedAt: statusId === 'st-close' ? `${actualDate} 16:00` : undefined,
      closedAt: statusId === 'st-close' ? `${actualDate} 16:05` : undefined,
      createdAt: `${createdAt} ${8 + Math.floor(rnd() * 9)}:${String(10 + Math.floor(rnd() * 49)).padStart(2, '0')}`,
      createdBy: 'p-08',
      updatedAt: done ? `${actualDate} 14:20` : undefined, updatedBy: done ? tech : undefined,
    };
    workOrders.push(wo);
    if (done) {
      for (const pu of partsUsed) {
        const p = parts.find((x) => x.id === pu.partId)!;
        stockTx.push({ id: uid('tx'), partId: p.id, warehouseId: p.warehouseId, kind: 'consume', qty: -pu.qty, ref: wo.number, date: actualDate, byId: 'p-09', createdAt: `${actualDate} 14:30` });
      }
    }
  }
}

/* موجودی اولیه = مصرف تجمعی + ذخیره امن؛ تراکنش رسید ابتدای دوره */
for (const p of parts) {
  const used = partUsageAgg[p.id] || 0;
  const init = used + p.min + 2 + Math.floor(rnd() * p.min);
  p.stock = init - used;
  stockTx.unshift({ id: uid('tx'), partId: p.id, warehouseId: p.warehouseId, kind: 'receipt', qty: init, ref: 'موجودی ابتدای دوره', date: addMonthsJ(NOW, -24), byId: 'p-09', createdAt: `${addMonthsJ(NOW, -24)} 09:00` });
}
// چند قطعه کم‌موجود برای هشدار انبار
parts[9].stock = 1; parts[10].stock = 0; parts[13].stock = 2;

/* ── قرائت کنتور ──────────────────────────────────────── */
const meterReadings: MeterReading[] = [];
for (const a of assets.filter((x) => x.meterEnabled)) {
  let v = 800 + Math.floor(rnd() * 4000);
  for (let m = 13; m >= 0; m--) {
    v += 90 + Math.floor(rnd() * 220);
    meterReadings.push({ id: uid('mr'), assetId: a.id, date: addMonthsJ(NOW, -m), value: v, by: 'p-07' });
  }
}

/* ── برنامه‌های PM ─────────────────────────────────────── */
function pm(id: string, name: string, equipmentId: string, freq: PMPlan['freq'], interval: number, dueOffset: number, checklistId?: string, durationMin = 90): PMPlan {
  const nextDue = addDaysJ(NOW, dueOffset);
  const lastDone = freq === 'daily' ? addDaysJ(nextDue, -1) : freq === 'weekly' ? addDaysJ(nextDue, -7 * interval)
    : freq === 'monthly' ? addMonthsJ(nextDue, -interval) : freq === 'quarterly' ? addMonthsJ(nextDue, -3 * interval)
    : freq === 'semiannual' ? addMonthsJ(nextDue, -6 * interval) : addMonthsJ(nextDue, -12 * interval);
  return {
    id, code: `PM-${id.slice(3)}`, name, equipmentId, checklistId, freq, interval,
    startDate: addMonthsJ(NOW, -12), lastDone, nextDue,
    technicianId: pick(rnd, techs), teamId: 't-1', durationMin,
    instructions: 'اجرا طبق چک‌لیست پیوست؛ نکات ایمنی LOTO رعایت شود.',
    priorityId: 'pr-3', active: true, createdAt: NOW, createdBy: 'p-08',
  };
}
const pmPlans: PMPlan[] = [
  pm('pm-01', 'کنترل روزانه لیفتراک تویوتا', 'a-05', 'daily', 1, 0, 'cl-1', 20),
  pm('pm-02', 'سرویس ماهانه کمپرسور GA75', 'a-03', 'monthly', 1, -9, 'cl-2', 120),
  pm('pm-03', 'بازرسی هفتگی پرس ۱۵۰۰ تن', 'a-01', 'weekly', 1, -3, 'cl-3', 45),
  pm('pm-04', 'سرویس ماهانه کمپرسور ۵۵kW', 'a-04', 'monthly', 1, 2, 'cl-2', 120),
  pm('pm-05', 'سرویس فصلی پرس ۸۰۰ تن', 'a-02', 'quarterly', 1, 6),
  pm('pm-06', 'بازرسی ماهانه نوار نقاله خط ۱', 'a-09', 'monthly', 1, -15),
  pm('pm-07', 'اورهال نیم‌سالانه دیگ بخار', 'a-11', 'semiannual', 1, 20),
  pm('pm-08', 'سرویس ماهانه چیلر', 'a-12', 'monthly', 1, 4, undefined, 150),
  pm('pm-09', 'بازرسی هفتگی جرثقیل سقفی', 'a-13', 'weekly', 1, -1, undefined, 60),
  pm('pm-10', 'سرویس ماهانه CNC زیمنس', 'a-07', 'monthly', 1, 12, undefined, 100),
  pm('pm-11', 'کنترل روزانه لیفتراک هلی', 'a-06', 'daily', 1, 1, 'cl-1', 20),
  pm('pm-12', 'بازرسی سالانه پمپ آتش‌نشانی', 'a-14', 'yearly', 1, 30),
];

/* ── درخواست‌های تعمیر ─────────────────────────────────── */
const requests: MaintenanceRequest[] = [
  { id: 'rq-1', number: 'REQ-1404-0012', date: addDaysJ(NOW, -2), requesterId: 'p-10', unitId: 'u-1', location: 'سالن ۱', equipmentId: 'a-02', description: 'صدای غیرعادی از سمت یاتاقان اصلی هنگام کار با بار کامل شنیده می‌شود.', priorityId: 'pr-2', statusId: 'st-sub', photoNames: ['IMG-2201.jpg'], createdAt: `${addDaysJ(NOW, -2)} 09:12`, createdBy: 'p-10' },
  { id: 'rq-2', number: 'REQ-1404-0013', date: addDaysJ(NOW, -1), requesterId: 'p-11', unitId: 'u-2', location: 'سالن ماشین‌کاری', equipmentId: 'a-08', description: 'گیر کردن سه‌نظام و خطای سنسور حفاظتی.', priorityId: 'pr-3', statusId: 'st-app', photoNames: [], createdAt: `${addDaysJ(NOW, -1)} 11:40`, createdBy: 'p-11' },
  { id: 'rq-3', number: 'REQ-1404-0014', date: NOW, requesterId: 'p-12', unitId: 'u-5', location: 'سالن بسته‌بندی', equipmentId: 'a-16', description: 'دوخت شرینک ناقص است و محصول رد می‌شود.', priorityId: 'pr-3', statusId: 'st-sub', photoNames: ['IMG-2230.jpg', 'IMG-2231.jpg'], createdAt: `${NOW} 08:05`, createdBy: 'p-12' },
  { id: 'rq-4', number: 'REQ-1404-0010', date: addDaysJ(NOW, -6), requesterId: 'p-10', unitId: 'u-3', location: 'سالن ۲', equipmentId: 'a-09', description: 'لغزش تسمه نقاله هنگام استارت با بار.', priorityId: 'pr-2', statusId: 'st-conv', photoNames: [], createdAt: `${addDaysJ(NOW, -6)} 13:22`, createdBy: 'p-10' },
];

/* ── نتایج چک‌لیست اخیر ────────────────────────────────── */
const checklistResults: ChecklistResult[] = [
  { id: 'cr-1', checklistId: 'cl-1', assetId: 'a-05', date: addDaysJ(NOW, -1), byId: 'p-07', answers: { 'ci-11': 'OK', 'ci-12': 'OK', 'ci-13': 'NOK', 'ci-14': 'OK', 'ci-15': '118', 'ci-16': 'خیر' }, nokCount: 1, createdAt: `${addDaysJ(NOW, -1)} 07:30` },
  { id: 'cr-2', checklistId: 'cl-2', assetId: 'a-03', date: addDaysJ(NOW, -4), byId: 'p-05', answers: { 'ci-21': '6.8', 'ci-22': '88', 'ci-23': 'OK', 'ci-24': 'NOK', 'ci-25': 'OK' }, nokCount: 1, createdAt: `${addDaysJ(NOW, -4)} 10:15` },
  { id: 'cr-3', checklistId: 'cl-3', assetId: 'a-01', date: addDaysJ(NOW, -3), byId: 'p-03', answers: { 'ci-31': 'OK', 'ci-32': '248', 'ci-33': 'قبول', 'ci-34': 'OK' }, nokCount: 0, createdAt: `${addDaysJ(NOW, -3)} 09:00` },
];

/* ── لاگ‌های اولیه ─────────────────────────────────────── */
const jy = parseJ(NOW)!.jy;
const auditLogs: AuditLog[] = [
  { id: uid('al'), at: `${addDaysJ(NOW, -2)} 08:12`, userId: 'us-1', userName: 'سروش کمالی', action: 'create', entity: 'WorkOrder', ref: `EM-${jy}-0001`, details: 'ایجاد دستور کار اضطراری' },
  { id: uid('al'), at: `${addDaysJ(NOW, -1)} 14:03`, userId: 'us-3', userName: 'مجید توکلی', action: 'date', entity: 'WorkOrder', ref: `CM-${jy}-0003`, details: 'تغییر تاریخ برنامه', oldVal: addDaysJ(NOW, 4), newVal: addDaysJ(NOW, 6) },
  { id: uid('al'), at: `${NOW} 07:58`, userId: 'us-2', userName: 'امیر رضایی', action: 'login', entity: 'Session', details: 'ورود موفق به سامانه' },
];

/* ── مونتاژ دیتابیس ────────────────────────────────────── */
export function buildSeed(): DB {
  return {
    version: 1,
    masters,
    persons,
    users,
    roles,
    assets,
    meterReadings,
    checklists,
    checklistItems,
    checklistResults,
    parts,
    stockTx,
    workOrders,
    pmPlans,
    requests,
    attachments: [
      { id: 'at-1', assetId: 'a-03', name: 'دفترچه راهنمای کمپرسور GA75.pdf', kind: 'pdf', uploadedAt: `${addMonthsJ(NOW, -10)} 10:00`, byId: 'p-08' },
      { id: 'at-2', assetId: 'a-01', name: 'نقشه مدار هیدرولیک پرس ۱۵۰۰.dwg', kind: 'dwg', uploadedAt: `${addMonthsJ(NOW, -8)} 12:30`, byId: 'p-08' },
      { id: 'at-3', assetId: 'a-11', name: 'گواهی بازرسی ادواری دیگ بخار.pdf', kind: 'pdf', uploadedAt: `${addMonthsJ(NOW, -5)} 09:45`, byId: 'p-01' },
    ],
    auditLogs,
    notifications: [
      { id: 'n-1', kind: 'pm-overdue', text: 'سرویس ماهانه کمپرسور GA75 بیش از ۹ روز عقب است', ref: 'pm-02', route: '#/pm', read: false, at: NOW },
      { id: 'n-2', kind: 'low-stock', text: 'موجودی اینورتر ۷۵ کیلووات به صفر رسیده است', ref: 'pt-11', route: '#/parts', read: false, at: NOW },
      { id: 'n-3', kind: 'em', text: 'خرابی فعال روی پمپ هیدرولیک واحد پرس ثبت شده است', route: '#/workorders', read: false, at: NOW },
    ],
    sequences: seq,
    numbering: {
      EQ: { prefix: 'EQ', pad: 4 }, WO: { prefix: 'WO', pad: 4 }, PM: { prefix: 'PM', pad: 4 },
      EM: { prefix: 'EM', pad: 4 }, CM: { prefix: 'CM', pad: 4 }, REQ: { prefix: 'REQ', pad: 4 },
      MR: { prefix: 'MR', pad: 4 }, PT: { prefix: 'PT', pad: 4 },
    },
    dashboardLayout: {
      visible: ['kpis', 'trend', 'typeMix', 'downtime', 'pmDue', 'health', 'lowstock', 'activity'],
      order: ['kpis', 'trend', 'typeMix', 'downtime', 'pmDue', 'health', 'lowstock', 'activity'],
    },
    savedViews: [],
  };
}

/* تاریخ امروز برای نمایش (برای Login و هدر) */
export function todayLongFa() {
  const t = toJalaali(new Date());
  return `${J_WEEKDAYS[(new Date().getDay() + 1) % 7]}، ${t.jd} ${J_MONTHS[t.jm - 1]} ${t.jy}`;
}
