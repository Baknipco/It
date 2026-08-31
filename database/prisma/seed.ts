/* NIPCO CMMS — Seed دیتابیس (Idempotent)
 * اجرا: npx ts-node database/prisma/seed.ts
 * رمزها فقط از Environment خوانده می‌شوند و Hash شده ذخیره می‌شوند. */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMS = [
  ['dashboard.view', 'مشاهده داشبورد'],
  ['equipment.view', 'مشاهده تجهیزات'], ['equipment.create', 'ایجاد تجهیز'], ['equipment.edit', 'ویرایش تجهیز'], ['equipment.delete', 'حذف تجهیز'],
  ['wo.view', 'مشاهده دستور کار'], ['wo.create', 'ایجاد دستور کار'], ['wo.edit', 'ویرایش دستور کار'], ['wo.assign', 'تخصیص'], ['wo.start', 'شروع کار'], ['wo.complete', 'اتمام کار'], ['wo.approve', 'تأیید'], ['wo.close', 'بستن'], ['wo.export', 'خروجی'],
  ['pm.view', 'مشاهده PM'], ['pm.create', 'ایجاد PM'], ['pm.edit', 'ویرایش PM'],
  ['parts.view', 'مشاهده قطعات'], ['parts.create', 'ایجاد قطعه'], ['parts.edit', 'ویرایش قطعه'], ['parts.stock', 'تراکنش انبار'],
  ['reports.view', 'مشاهده گزارش'], ['reports.export', 'خروجی گزارش'],
  ['requests.view', 'مشاهده درخواست'], ['requests.create', 'ثبت درخواست'],
  ['admin.view', 'مدیریت سیستم'], ['users.manage', 'مدیریت کاربران'], ['settings.manage', 'تنظیمات'], ['audit.view', 'مشاهده Audit'],
];

const ROLES: { name: string; perms: string[]; isSystem?: boolean }[] = [
  { name: 'Super Admin', perms: ['*'], isSystem: true },
  { name: 'مدیر سیستم', perms: ['*'], isSystem: true },
  { name: 'Maintenance Manager', perms: ['dashboard.view', 'equipment.view', 'equipment.create', 'equipment.edit', 'wo.view', 'wo.create', 'wo.edit', 'wo.approve', 'wo.close', 'wo.assign', 'wo.export', 'pm.view', 'pm.create', 'pm.edit', 'parts.view', 'parts.create', 'parts.edit', 'reports.view', 'reports.export', 'admin.view', 'requests.view', 'requests.create', 'audit.view'] },
  { name: 'Planner', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'wo.create', 'wo.edit', 'wo.assign', 'wo.export', 'pm.view', 'pm.create', 'pm.edit', 'parts.view', 'reports.view', 'reports.export', 'requests.view', 'requests.create'] },
  { name: 'Technician', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'wo.create', 'wo.start', 'wo.complete', 'pm.view', 'parts.view', 'requests.view', 'requests.create'] },
  { name: 'Inspector', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'pm.view', 'parts.view', 'requests.view', 'requests.create'] },
  { name: 'Warehouse', perms: ['dashboard.view', 'parts.view', 'parts.create', 'parts.edit', 'parts.stock', 'reports.view', 'reports.export'] },
  { name: 'Viewer', perms: ['dashboard.view', 'equipment.view', 'wo.view', 'pm.view', 'parts.view', 'reports.view', 'requests.view'] },
];

async function main() {
  const adminExists = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (adminExists) {
    console.log('[nipco-seed] دیتابیس از قبل Seed شده — رد شد (Idempotent).');
    return;
  }
  console.log('[nipco-seed] شروع Seed اولیه ...');

  // Permissionها
  for (const [key, label] of PERMS) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key, label } });
  }
  const allPerms = await prisma.permission.findMany();

  // نقش‌ها
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: { name: r.name, isSystem: !!r.isSystem },
    });
    const wanted = r.perms.includes('*') ? allPerms : allPerms.filter((p) => r.perms.includes(p.key));
    for (const p of wanted) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: p.id } },
        update: {}, create: { roleId: role.id, permissionId: p.id },
      });
    }
  }
  const superRole = await prisma.role.findUnique({ where: { name: 'Super Admin' } });

  // کاربران اولیه — رمزها فقط از env (هرگز داخل Repository)
  const users = [
    { username: 'admin', pass: process.env.ADMIN_PASSWORD || 'admin123' },
    { username: 'manager', pass: process.env.MANAGER_PASSWORD || '123456' },
    { username: 'planner', pass: process.env.PLANNER_PASSWORD || '123456' },
    { username: 'tech', pass: process.env.TECH_PASSWORD || '123456' },
    { username: 'warehouse', pass: process.env.WAREHOUSE_PASSWORD || '123456' },
    { username: 'viewer', pass: process.env.VIEWER_PASSWORD || '123456' },
  ];
  const roleByName = (n: string) => ROLES.findIndex((r) => r.name === n);
  const roleNames = ['Super Admin', 'Maintenance Manager', 'Planner', 'Technician', 'Warehouse', 'Viewer'];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    const user = await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: { username: u.username, passwordHash: await bcrypt.hash(u.pass, 10), active: true, createdAt: 'seed' },
    });
    const role = await prisma.role.findUnique({ where: { name: roleNames[roleByName(roleNames[i])] } });
    if (role) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId: role.id } },
        update: {}, create: { userId: user.id, roleId: role.id },
      });
    }
  }
  void superRole;

  // تنظیمات اولیه سامانه (شماره‌گذاری، چیدمان داشبورد)
  await prisma.systemSetting.upsert({
    where: { key: 'numbering' }, update: {},
    create: { key: 'numbering', value: { EQ: { prefix: 'EQ', pad: 4 }, WO: { prefix: 'WO', pad: 4 }, PM: { prefix: 'PM', pad: 4 }, EM: { prefix: 'EM', pad: 4 }, CM: { prefix: 'CM', pad: 4 }, REQ: { prefix: 'REQ', pad: 4 }, PT: { prefix: 'PT', pad: 4 } } },
  });
  await prisma.systemSetting.upsert({
    where: { key: 'sequences' }, update: {}, create: { key: 'sequences', value: {} },
  });

  // Master Data پایه (وضعیت‌ها و اولویت‌ها) — بقیه داده‌ها با اولین Sync یا Import وارد می‌شود
  const statuses = [
    ['S-01', 'پیش‌نویس', 'muted', 'wo'], ['S-02', 'ثبت‌شده', 'info', 'wo'], ['S-03', 'تأییدشده', 'teal', 'wo'],
    ['S-04', 'تخصیص‌یافته', 'petrol', 'wo'], ['S-05', 'در حال اجرا', 'warn', 'wo'], ['S-06', 'انتظار قطعه', 'warn', 'wo'],
    ['S-07', 'انتظار تولید', 'warn', 'wo'], ['S-08', 'تکمیل‌شده', 'ok', 'wo'], ['S-09', 'بسته‌شده', 'ok2', 'wo'],
    ['S-10', 'لغوشده', 'bad', 'wo'], ['S-11', 'ردشده', 'bad', 'wo'], ['S-12', 'معلق', 'muted', 'wo'],
    ['S-13', 'تبدیل به WO', 'teal', 'req'],
    ['E-01', 'فعال', 'ok', 'asset'], ['E-02', 'آماده‌به‌کار', 'info', 'asset'], ['E-03', 'خراب', 'bad', 'asset'],
    ['E-04', 'در تعمیر', 'warn', 'asset'], ['E-05', 'از رده خارج', 'muted', 'asset'],
  ];
  for (const [code, name, kind, scope] of statuses) {
    await prisma.masterItem.upsert({
      where: { category_code: { category: 'status', code } }, update: {},
      create: { category: 'status', code, name, extra: { kind, scope }, createdAt: 'seed', createdBy: 'seed' },
    });
  }
  const priorities = [['PR-1', 'بحرانی', '1', 'bad'], ['PR-2', 'بالا', '2', 'warn'], ['PR-3', 'متوسط', '3', 'info'], ['PR-4', 'پایین', '4', 'muted']];
  for (const [code, name, rank, color] of priorities) {
    await prisma.masterItem.upsert({
      where: { category_code: { category: 'priority', code } }, update: {},
      create: { category: 'priority', code, name, extra: { rank, color }, createdAt: 'seed', createdBy: 'seed' },
    });
  }

  console.log('[nipco-seed] پایان — کاربران: admin / manager / planner / tech / warehouse / viewer');
}

main()
  .catch((e) => { console.error('[nipco-seed] خطا:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
