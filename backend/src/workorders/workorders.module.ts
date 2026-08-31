/* ماژول دستور کار — هسته سامانه
 * عملیات حساس داخل Transaction واقعی:
 * اتمام کار = به‌روزرسانی WO + کسر موجودی + ثبت StockMovement + Audit — یا Rollback کامل */
import { BadRequestException, Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';

const DONE = ['st-comp', 'st-close'];

@Injectable()
export class WorkOrdersService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  list(f: Record<string, string | undefined>) {
    return this.prisma.workOrder.findMany({
      where: {
        ...(f.archived === '1' ? {} : { archived: false }),
        ...(f.type ? { type: f.type as any } : {}),
        ...(f.statusId ? { statusId: f.statusId } : {}),
        ...(f.unitId ? { unitId: f.unitId } : {}),
        ...(f.equipmentId ? { equipmentId: f.equipmentId } : {}),
        ...(f.technicianId ? { technicianId: f.technicianId } : {}),
        ...(f.from ? { actualDate: { gte: f.from } } : {}),
        ...(f.to ? { actualDate: { lte: f.to } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  get(id: string) {
    return this.prisma.workOrder.findUnique({ where: { id } }).then((w) => {
      if (!w) throw new NotFoundException('دستور کار یافت نشد.');
      return w;
    });
  }

  /** شماره‌گذاری پویا از تنظیمات سامانه: Prefix-سال-شمارنده */
  async nextNumber(type: string, year: string): Promise<string> {
    const numbering = (await this.prisma.systemSetting.findUnique({ where: { key: 'numbering' } }))?.value as any
      || { [type]: { prefix: type, pad: 4 } };
    const rule = numbering[type] || { prefix: type, pad: 4 };
    const seqKey = `${type}-${year}`;
    const seqRow = await this.prisma.systemSetting.findUnique({ where: { key: 'sequences' } });
    const seqs = ((seqRow?.value as any) || {});
    const next = (seqs[seqKey] || 0) + 1;
    seqs[seqKey] = next;
    await this.prisma.systemSetting.upsert({ where: { key: 'sequences' }, update: { value: seqs }, create: { key: 'sequences', value: seqs } });
    return `${rule.prefix}-${year}-${String(next).padStart(rule.pad, '0')}`;
  }

  /** Upsert با Transaction: تغییر وضعیت به «تکمیل» → کسر قطعات + Audit اتمی */
  async upsert(row: any, by: JwtPayload) {
    const old = row.id ? await this.prisma.workOrder.findUnique({ where: { id: row.id } }).catch(() => null) : null;
    const partsUsed: { partId: string; qty: number; cost: number }[] = Array.isArray(row.partsUsed) ? row.partsUsed : [];
    const oldParts: typeof partsUsed = old ? ((old.partsUsed as any) || []) : [];
    const becomesDone = DONE.includes(row.statusId) && (!old || !DONE.includes(old.statusId));
    // diff قطعات جدید نسبت به قبل
    const deltas = partsUsed.map((p) => {
      const before = oldParts.find((o) => o.partId === p.partId)?.qty || 0;
      return { ...p, delta: p.qty - before };
    }).filter((p) => p.delta > 0);

    return this.prisma.$transaction(async (tx) => {
      // ۱) بررسی و کسر موجودی (قبل از ثبت WO — در صورت کمبود، کل عملیات Rollback می‌شود)
      for (const p of deltas) {
        const inv = await tx.inventory.findFirst({ where: { partId: p.partId } });
        if (!inv || inv.stock - (await this.reservedFor(tx, p.partId)) < p.delta) {
          throw new BadRequestException(`موجودی قطعه ${p.partId} کافی نیست — عملیات لغو شد (Rollback).`);
        }
      }
      let number = row.number;
      if (!old && !number) {
        const year = (row.actualDate || jalaliNow()).slice(0, 4);
        number = await this.nextNumber(row.type || 'CM', year);
        row.number = number;
      }
      const data = { ...row, partsUsed, updatedAt: jalaliNow(), updatedBy: by.username };
      // id خالی = WO جدید (PM execute / Inspection NOK) — create؛ وگرنه upsert
      const saved = row.id
        ? await tx.workOrder.upsert({
            where: { id: row.id },
            update: data,
            create: { ...data, createdAt: row.createdAt || jalaliNow(), createdBy: by.username },
          })
        : await tx.workOrder.create({
            data: { ...data, createdAt: row.createdAt || jalaliNow(), createdBy: by.username },
          });

      // ۲) ثبت StockMovement مصرف + کسر Inventory — اتمی با خود WO
      for (const p of deltas) {
        await tx.stockMovement.create({
          data: { partId: p.partId, warehouseId: await this.whOf(tx, p.partId), kind: 'consume', qty: -p.delta, ref: saved.number, date: row.actualDate, byId: by.sub },
        });
        const inv = await tx.inventory.findFirst({ where: { partId: p.partId } });
        if (inv) await tx.inventory.update({ where: { id: inv.id }, data: { stock: inv.stock - p.delta } });
      }

      // ۳) Audit — تغییر وضعیت / تغییر تاریخ / ایجاد
      if (old && old.statusId !== row.statusId) {
        await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'status', entity: 'WorkOrder', ref: saved.number, details: `تغییر وضعیت: ${old.statusId} ← ${row.statusId}` , oldVal: old.statusId, newVal: row.statusId } });
      }
      if (old && old.actualDate !== row.actualDate) {
        await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'date', entity: 'WorkOrder', ref: saved.number, details: 'تغییر تاریخ واقعی', oldVal: old.actualDate, newVal: row.actualDate } });
      }
      if (!old) {
        await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'create', entity: 'WorkOrder', ref: saved.number, details: `ایجاد دستور کار ${saved.type}` } });
      }
      if (becomesDone && deltas.length) {
        await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'stock', entity: 'Stock', ref: saved.number, details: `مصرف ${deltas.length} قلم قطعه هنگام اتمام کار` } });
      }
      return saved;
    });
  }

  private reservedFor(tx: any, partId: string) {
    return tx.sparePart.findUnique({ where: { id: partId } }).then((p: any) => p?.reserved || 0);
  }
  private whOf(tx: any, partId: string) {
    return tx.sparePart.findUnique({ where: { id: partId } }).then((p: any) => p?.warehouseId || '');
  }

  async setStatus(id: string, statusId: string, by: JwtPayload) {
    const old = await this.get(id);
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.workOrder.update({ where: { id }, data: { statusId, updatedAt: jalaliNow(), updatedBy: by.username, ...(statusId === 'st-close' ? { closedAt: jalaliNow() } : statusId === 'st-comp' ? { completedAt: jalaliNow() } : {}) } });
      await tx.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'status', entity: 'WorkOrder', ref: old.number, details: 'تغییر وضعیت', oldVal: old.statusId, newVal: statusId } });
      return saved;
    });
  }

  async softDelete(id: string, by: JwtPayload) {
    const old = await this.get(id);
    await this.prisma.workOrder.update({ where: { id }, data: { archived: true, statusId: 'st-cancel' } });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'delete', entity: 'WorkOrder', ref: old.number, at: jalaliNow(), details: 'لغو/حذف نرم دستور کار' });
    return { ok: true };
  }
}

@ApiTags('work-orders')
@ApiBearerAuth()
@Controller('work-orders')
export class WorkOrdersController {
  constructor(private svc: WorkOrdersService) {}

  @Get()
  @RequirePerm('wo.view')
  @ApiOperation({ summary: 'فهرست دستور کارها', description: 'فیلترها: from, to, type (PM|EM|CM), statusId, unitId, equipmentId, technicianId, archived' })
  list(@Query() q: Record<string, string>) { return this.svc.list(q); }

  @Get(':id')
  @RequirePerm('wo.view')
  get(@Param('id') id: string) { return this.svc.get(id); }

  @Post()
  @RequirePerm('wo.create')
  @ApiOperation({ summary: 'ایجاد WO (شماره خودکار) + Transaction قطعات هنگام اتمام' })
  create(@Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(row, user); }

  @Put(':id')
  @RequirePerm('wo.edit')
  @ApiOperation({ summary: 'ویرایش/اتمام WO — کسر قطعات و Audit به‌صورت اتمی' })
  update(@Param('id') id: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert({ ...row, id }, user); }

  @Post(':id/status')
  @RequirePerm('wo.edit')
  @ApiOperation({ summary: 'تغییر وضعیت (با Audit)' })
  status(@Param('id') id: string, @Body('statusId') statusId: string, @CurrentUser() user: JwtPayload) { return this.svc.setStatus(id, statusId, user); }

  @Delete(':id')
  @RequirePerm('wo.close')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) { return this.svc.softDelete(id, user); }
}

@Module({ controllers: [WorkOrdersController], providers: [WorkOrdersService, AuditService], exports: [WorkOrdersService] })
export class WorkOrdersModule {}
