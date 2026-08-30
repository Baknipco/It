/* ماژول سیستم: Health Check، Audit Log، اعلان‌ها، تنظیمات، پیوست‌ها و پروتکل Sync فرانت‌اند */
import {
  BadRequestException, Body, Controller, Get, Injectable, Module, Param, Post, Put, Query,
  UploadedFile, UseInterceptors as UseMulter,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, Public, RequirePerm, jalaliNow } from '../common/common';
import { WorkOrdersModule, WorkOrdersService } from '../workorders/workorders.module';
import { InspectionsModule, InspectionsService } from '../inspections/inspections.module';
import { InventoryModule, InventoryService } from '../inventory/inventory.module';
import { PmModule, PmService } from '../pm/pm.module';
import { MastersModule, MastersService } from '../masters/masters.module';

const UPLOAD_DIR = process.env.UPLOAD_DIR || '/data/uploads';
const MIME_OK = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/zip', 'video/mp4', 'image/svg+xml'];
const MAX_SIZE = 10 * 1024 * 1024; // ۱۰ مگابایت

/** collections مجاز برای Sync عمومی + نگاشت به مدل Prisma */
const SYNC_MAP: Record<string, string> = {
  persons: 'person',
  users: 'user',
  roles: 'role',
  checklists: 'checklist',
  checklistItems: 'checklistItem',
  meterReadings: 'meterReading',
  notifications: 'notification',
  attachments: 'attachment',
  requests: 'maintenanceRequest',
  auditLogs: 'auditLog',
};

@Injectable()
export class SystemService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private wo: WorkOrdersService,
    private insp: InspectionsService,
    private inv: InventoryService,
    private pm: PmService,
    private masters: MastersService,
  ) {}

  async health() {
    let db = 'ok';
    try { await this.prisma.$queryRaw`SELECT 1`; } catch { db = 'error'; }
    return { backend: 'ok', database: db, time: jalaliNow(), version: '1.0.0' };
  }

  auditLogs(q?: string, action?: string, limit = 500) {
    return this.prisma.auditLog.findMany({
      where: {
        ...(action ? { action } : {}),
        ...(q ? { OR: [{ details: { contains: q } }, { ref: { contains: q } }, { userName: { contains: q } }] } : {}),
      },
      orderBy: { at: 'desc' },
      take: limit,
    });
  }

  setting(key: string) { return this.prisma.systemSetting.findUnique({ where: { key } }); }
  async setSetting(key: string, value: any, by: JwtPayload) {
    const saved = await this.prisma.systemSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'edit', entity: 'Settings', ref: key, at: jalaliNow(), details: 'تغییر تنظیمات سامانه' });
    return saved;
  }

  async saveAttachment(file: Express.Multer.File, meta: { assetId?: string; woId?: string; byId: string }, by: JwtPayload) {
    if (!file) throw new BadRequestException('فایلی دریافت نشد.');
    if (!MIME_OK.includes(file.mimetype)) throw new BadRequestException(`نوع فایل مجاز نیست (${file.mimetype}).`);
    if (file.size > MAX_SIZE) throw new BadRequestException('حجم فایل بیش از ۱۰ مگابایت است.');
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const safe = `${Date.now()}-${file.originalname.replace(/[^\w.\-آ-ی ]/g, '_')}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, safe), file.buffer);
    const row = await this.prisma.attachment.create({
      data: { assetId: meta.assetId, woId: meta.woId, name: file.originalname, kind: file.mimetype.split('/')[1] || 'file', size: file.size, path: safe, uploadedAt: jalaliNow(), byId: meta.byId || by.sub },
    });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'create', entity: 'Attachment', ref: file.originalname, at: jalaliNow(), details: 'بارگذاری پیوست' });
    return row;
  }

  /* ── پروتکل Sync: Snapshot کامل برای Hydrate فرانت‌اند ── */
  async snapshot() {
    const p = this.prisma;
    const [masters, persons, users, roles, assets, meter, checklists, items, inspections, parts, inv, movements, wos, plans, requests, attachments, audits, notifs, settings] = await Promise.all([
      p.masterItem.findMany(), p.person.findMany(), p.user.findMany(), p.role.findMany({ include: { perms: { include: { permission: true } } } }),
      p.equipment.findMany(), p.meterReading.findMany(), p.checklist.findMany(), p.checklistItem.findMany(),
      p.inspection.findMany({ include: { results: true } }), p.sparePart.findMany(), p.inventory.findMany(),
      p.stockMovement.findMany(), p.workOrder.findMany(), p.pMPlan.findMany(), p.maintenanceRequest.findMany(),
      p.attachment.findMany(), p.auditLog.findMany({ orderBy: { at: 'desc' }, take: 1000 }), p.notification.findMany(),
      p.systemSetting.findMany(),
    ]);
    const typed = (delegate: string) => (p as any)[delegate].findMany();
    const byCat = (cat: string) => masters.filter((m) => m.category === cat).map(({ category, ...r }) => r);
    const stock = (partId: string) => inv.find((i) => i.partId === partId)?.stock || 0;
    const setting = (key: string, fallback: any) => settings.find((s) => s.key === key)?.value ?? fallback;

    return {
      version: 1,
      masters: {
        companies: await typed('company'), sites: await typed('site'), departments: await typed('department'), units: await typed('location'),
        positions: await typed('position'), skills: await typed('skill'), teams: await typed('team'), shifts: await typed('shift'),
        equipmentGroups: await typed('equipmentGroup'), equipmentTypes: await typed('equipmentType'),
        warehouses: await typed('warehouse'),
        partGroups: byCat('partGroup'), failureTypes: byCat('failureType'), failureModes: byCat('failureMode'),
        failureCauses: byCat('failureCause'), priorities: byCat('priority'), statuses: byCat('status'),
        maintenanceTypes: byCat('maintenanceType'), contractors: byCat('contractor'),
      },
      persons,
      users: users.map((u) => ({ id: u.id, username: u.username, password: '', personId: u.personId, roleId: u.roles[0]?.roleId || '', active: u.active })),
      roles: roles.map((r) => ({ id: r.id, name: r.name, scope: r.scope, unitIds: r.unitIds, perms: r.perms.map((x) => x.permission.key) })),
      assets,
      meterReadings: meter,
      checklists,
      checklistItems: items,
      checklistResults: inspections.map((i) => ({
        id: i.id, checklistId: i.checklistId, assetId: i.assetId, date: i.date, byId: i.byId,
        answers: Object.fromEntries(i.results.map((r) => [r.itemId, r.value])),
        nokCount: i.nokCount, woId: i.woId, createdAt: i.createdAt,
      })),
      parts: parts.map((pt) => ({ ...pt, stock: stock(pt.id) })),
      stockTx: movements,
      workOrders: wos,
      pmPlans: plans,
      requests,
      attachments: attachments.map(({ path: _p, ...a }) => a),
      auditLogs: audits,
      notifications: notifs,
      sequences: setting('sequences', {}),
      numbering: setting('numbering', {}),
      dashboardLayout: setting('dashboardLayout', { visible: ['kpis', 'trend', 'typeMix', 'downtime', 'pmDue', 'health', 'lowstock', 'activity'], order: ['kpis', 'trend', 'typeMix', 'downtime', 'pmDue', 'health', 'lowstock', 'activity'] }),
      savedViews: setting('savedViews', []),
    };
  }

  /* ── پروتکل Sync: اجرای یک عملیات صف‌شده فرانت‌اند ──
   * عملیات‌های حساس به سرویس‌های دامنه (Transactionدار) مسیریابی می‌شوند. */
  async applyOp(op: { collection: string; op: 'upsert' | 'delete'; row?: any; id?: string }, by: JwtPayload) {
    switch (op.collection) {
      case 'workOrders':
        return op.op === 'delete' ? this.wo.softDelete(op.id!, by) : this.wo.upsert(op.row, by);
      case 'checklistResults':
        return this.insp.upsert(op.row, by);
      case 'stockTx':
        return this.inv.move(op.row, by);
      case 'parts':
        return this.inv.upsertPart(op.row, by);
      case 'pmPlans':
        return this.pm.upsert(op.row, by);
      case 'assets': {
        const { EquipmentService } = await import('../equipment/equipment.module');
        void EquipmentService;
        return this.genericUpsert('equipment', op, by, 'Asset');
      }
      default: {
        // Master Data پویا (شرکت/واحد/شیفت/خرابی/وضعیت/...)
        if (op.collection.startsWith('masters.')) {
          const key = op.collection.slice('masters.'.length);
          return op.op === 'delete'
            ? this.masters.softDelete(key, op.id!, by)
            : this.masters.upsert(key, op.row, by);
        }
        const model = SYNC_MAP[op.collection];
        if (!model) throw new BadRequestException(`Collection ناشناخته: ${op.collection}`);
        return this.genericUpsert(model, op, by, op.collection);
      }
    }
  }

  private async genericUpsert(model: string, op: { op: string; row?: any; id?: string }, by: JwtPayload, entity: string) {
    const d = (this.prisma as any)[model];
    if (op.op === 'delete') {
      const row = await d.findUnique({ where: { id: op.id } }).catch(() => null);
      if (!row) return { ok: true, skipped: true };
      if ('archived' in row) return d.update({ where: { id: op.id }, data: { archived: true, ...( 'active' in row ? { active: false } : {}) } });
      return d.delete({ where: { id: op.id } }).catch(() => ({ ok: true }));
    }
    const row = { ...op.row };
    if (model === 'user' && (row.password === '' || row.password === undefined)) delete row.password;
    if (model === 'user' && row.password) {
      const bcrypt = await import('bcryptjs');
      row.passwordHash = bcrypt.hashSync(row.password, 10);
      delete row.password;
      if (row.roleId) { row.roles = { deleteMany: {}, create: [{ roleId: row.roleId }] }; delete row.roleId; }
    }
    const saved = await d.upsert({ where: { id: row.id }, update: row, create: row }).catch(async (e: any) => {
      // رکوردهای بدون تطابق schema (مثل فیلدهای extra) — لاگ و رد شدن
      await this.audit.log({ userId: by.sub, userName: by.username, action: 'edit', entity: 'Sync', ref: row.id, at: jalaliNow(), details: `خطای sync در ${entity}: ${e.message?.slice(0, 120)}` });
      return { ok: false, error: e.message };
    });
    return saved;
  }

  async replace(collection: string, rows: any[], by: JwtPayload) {
    const model = SYNC_MAP[collection];
    if (!model) throw new BadRequestException(`Collection ناشناخته: ${collection}`);
    const d = (this.prisma as any)[model];
    await this.prisma.$transaction(async (tx: any) => {
      await tx[model].deleteMany({});
      if (rows.length) await tx[model].createMany({ data: rows, skipDuplicates: true });
      await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'import', entity: collection, details: `جایگزینی کامل ${rows.length} رکورد (Sync)` } });
    });
    void d;
    return { ok: true, count: rows.length };
  }
}

@ApiTags('system')
@Controller()
export class SystemController {
  constructor(private svc: SystemService) {}

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'بررسی سلامت Backend و Database (Public — برای Docker Healthcheck)' })
  health() { return this.svc.health(); }

  @ApiBearerAuth()
  @Get('audit-logs')
  @RequirePerm('audit.view')
  @ApiOperation({ summary: 'گزارش Audit (فیلتر: q, action) — فقط خواندنی؛ حذف توسط کاربران ممکن نیست' })
  auditLogs(@Query('q') q?: string, @Query('action') action?: string) { return this.svc.auditLogs(q, action); }

  @ApiBearerAuth()
  @Get('notifications')
  notifications(@CurrentUser() _u: JwtPayload) { return (this.svc as any).prisma.notification.findMany({ orderBy: { at: 'desc' }, take: 50 }); }

  @ApiBearerAuth()
  @Post('notifications/:id/read')
  async notifRead(@Param('id') id: string) {
    return (this.svc as any).prisma.notification.update({ where: { id }, data: { read: true } }).catch(() => ({ ok: true }));
  }

  @ApiBearerAuth()
  @Get('settings/:key')
  @RequirePerm('settings.manage')
  setting(@Param('key') key: string) { return this.svc.setting(key); }

  @ApiBearerAuth()
  @Put('settings/:key')
  @RequirePerm('settings.manage')
  setSetting(@Param('key') key: string, @Body('value') value: any, @CurrentUser() user: JwtPayload) { return this.svc.setSetting(key, value, user); }

  @ApiBearerAuth()
  @Post('attachments')
  @RequirePerm('equipment.edit')
  @UseMulter(FileInterceptor('file'))
  @ApiOperation({ summary: 'بارگذاری پیوست — اعتبارسنجی MIME و حجم (حداکثر ۱۰MB)' })
  upload(@UploadedFile() file: Express.Multer.File, @Body() meta: any, @CurrentUser() user: JwtPayload) {
    return this.svc.saveAttachment(file, meta, user);
  }

  @ApiBearerAuth()
  @Get('sync/snapshot')
  @ApiOperation({ summary: 'دریافت Snapshot کامل دیتابیس برای Hydrate کلاینت (تولید/PWA)' })
  snapshot(@CurrentUser() user: JwtPayload) { return this.svc.snapshot(); }

  @ApiBearerAuth()
  @Post('sync/op')
  @ApiOperation({ summary: 'اجرای یک عملیات صف Sync (آفلاین → آنلاین)' })
  op(@Body() op: any, @CurrentUser() user: JwtPayload) { return this.svc.applyOp(op, user); }

  @ApiBearerAuth()
  @Post('sync/replace')
  @RequirePerm('settings.manage')
  @ApiOperation({ summary: 'جایگزینی کامل یک Collection (فقط مدیر)' })
  replace(@Body() body: { collection: string; rows: any[] }, @CurrentUser() user: JwtPayload) { return this.svc.replace(body.collection, body.rows, user); }
}

@Module({
  imports: [WorkOrdersModule, InspectionsModule, InventoryModule, PmModule, MastersModule],
  controllers: [SystemController],
  providers: [SystemService, AuditService],
})
export class SystemModule {}
