/* انبار و قطعات — موجودی فقط از طریق تراکنش (StockMovement) تغییر می‌کند؛ همه‌چیز داخل Transaction */
import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  inventory(warehouseId?: string) {
    return this.prisma.inventory.findMany({
      where: warehouseId ? { warehouseId } : {},
      include: { part: true },
      orderBy: { partId: 'asc' },
    });
  }

  movements(partId?: string, kind?: string, limit = 200) {
    return this.prisma.stockMovement.findMany({
      where: { ...(partId ? { partId } : {}), ...(kind ? { kind: kind as any } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /** تراکنش انبار: رسید/حواله/مصرف/رزرو/برگشت/اصلاح/انتقال — با Transaction و اعتبارسنجی موجودی */
  async move(tx: { id?: string; partId: string; warehouseId: string; kind: string; qty: number; ref?: string; date: string; byId?: string; note?: string }, by: JwtPayload) {
    const part = await this.prisma.sparePart.findUnique({ where: { id: tx.partId } });
    if (!part) throw new NotFoundException('قطعه یافت نشد.');

    return this.prisma.$transaction(async (t) => {
      let inv = await t.inventory.findFirst({ where: { partId: tx.partId, warehouseId: tx.warehouseId } });
      if (!inv) inv = await t.inventory.create({ data: { partId: tx.partId, warehouseId: tx.warehouseId, stock: 0 } });

      const dir = (k: string, q: number) => (['receipt', 'return'].includes(k) ? Math.abs(q) : ['issue', 'consume', 'transfer'].includes(k) ? -Math.abs(q) : 0);
      let delta = dir(tx.kind, tx.qty);
      if (tx.kind === 'adjust') delta = tx.qty - inv.stock; // qty = موجودی صحیح
      if (tx.kind === 'reserve') {
        if (tx.qty > inv.stock) throw new BadRequestException('موجودی برای رزرو کافی نیست.');
        await t.sparePart.update({ where: { id: tx.partId }, data: { reserved: part.reserved + tx.qty } });
        delta = 0;
      }
      if (delta < 0 && inv.stock + delta < 0) {
        throw new BadRequestException(`موجودی کافی نیست (موجودی: ${inv.stock}) — عملیات Rollback شد.`);
      }
      if (delta !== 0) await t.inventory.update({ where: { id: inv.id }, data: { stock: inv.stock + delta } });
      const mv = await t.stockMovement.upsert({
        where: { id: tx.id || '' },
        update: {},
        create: {
          id: tx.id, partId: tx.partId, warehouseId: tx.warehouseId, kind: tx.kind as any,
          qty: delta || tx.qty, ref: tx.ref, date: tx.date, byId: tx.byId || by.sub, note: tx.note, createdAt: jalaliNow(),
        },
      }).catch(async () => t.stockMovement.create({
        data: { partId: tx.partId, warehouseId: tx.warehouseId, kind: tx.kind as any, qty: delta || tx.qty, ref: tx.ref, date: tx.date, byId: tx.byId || by.sub, note: tx.note, createdAt: jalaliNow() },
      }));
      await t.auditLog.create({
        data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'stock', entity: 'Stock', ref: part.code, details: `تراکنش ${tx.kind} — ${delta || tx.qty} ${part.unit}`, oldVal: String(inv.stock), newVal: String(inv.stock + delta) },
      });
      return mv;
    });
  }

  parts(q?: string) {
    return this.prisma.sparePart.findMany({
      where: { archived: false, ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { code: { contains: q, mode: 'insensitive' } }] } : {}) },
      include: { inventory: true },
      orderBy: { code: 'asc' },
    });
  }

  async upsertPart(row: any, by: JwtPayload) {
    const existing = row.id ? await this.prisma.sparePart.findUnique({ where: { id: row.id } }).catch(() => null) : null;
    const { stock, inventory: _inv, ...data } = row;
    return this.prisma.$transaction(async (t) => {
      const saved = await t.sparePart.upsert({
        where: { id: row.id },
        update: data,
        create: { ...data, createdAt: jalaliNow(), createdBy: by.username },
      });
      // موجودی اولیه فقط به‌صورت تراکنش «رسید ابتدای دوره» ثبت می‌شود
      if (!existing && typeof stock === 'number' && stock > 0) {
        await t.inventory.upsert({
          where: { partId_warehouseId: { partId: saved.id, warehouseId: saved.warehouseId } },
          update: { stock },
          create: { partId: saved.id, warehouseId: saved.warehouseId, stock },
        });
        await t.stockMovement.create({ data: { partId: saved.id, warehouseId: saved.warehouseId, kind: 'receipt', qty: stock, ref: 'موجودی ابتدای دوره', date: jalaliNow().slice(0, 10), byId: by.sub, createdAt: jalaliNow() } });
      }
      await t.auditLog.create({ data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: existing ? 'edit' : 'create', entity: 'Part', ref: saved.code, details: existing ? `ویرایش «${saved.name}»` : `ثبت قطعه «${saved.name}»` } });
      return saved;
    });
  }
}

@ApiTags('inventory')
@ApiBearerAuth()
@Controller()
@UseInterceptors(AuditInterceptor)
export class InventoryController {
  constructor(private svc: InventoryService) {}

  @Get('inventory')
  @RequirePerm('parts.view')
  @ApiOperation({ summary: 'موجودی انبار (فیلتر: warehouseId)' })
  inventory(@Query('warehouseId') warehouseId?: string) { return this.svc.inventory(warehouseId); }

  @Get('stock-movements')
  @RequirePerm('parts.view')
  @ApiOperation({ summary: 'گردش انبار (فیلتر: partId, kind)' })
  movements(@Query('partId') partId?: string, @Query('kind') kind?: string) { return this.svc.movements(partId, kind); }

  @Post('stock-movements')
  @RequirePerm('parts.stock')
  @ApiOperation({ summary: 'ثبت تراکنش انبار (Transaction واقعی + کسر/افزودن موجودی + Audit)', description: 'Permission: parts.stock — در صورت کمبود موجودی کل عملیات Rollback می‌شود.' })
  move(@Body() body: any, @CurrentUser() user: JwtPayload) { return this.svc.move(body, user); }

  @Get('spare-parts')
  @RequirePerm('parts.view')
  parts(@Query('q') q?: string) { return this.svc.parts(q); }

  @Post('spare-parts')
  @RequirePerm('parts.create')
  @ApiOperation({ summary: 'ثبت/ویرایش قطعه (Upsert) — موجودی اولیه با تراکنش رسید ثبت می‌شود' })
  upsertPart(@Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsertPart(row, user); }

  @Put('spare-parts/:id')
  @RequirePerm('parts.edit')
  updatePart(@Param('id') id: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsertPart({ ...row, id }, user); }
}

@Module({ controllers: [InventoryController], providers: [InventoryService, AuditService], exports: [InventoryService] })
export class InventoryModule {}
