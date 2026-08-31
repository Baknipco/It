/* ماژول تجهیزات — CRUD + تاریخچه ۳۶۰ درجه */
import { Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';

@Injectable()
export class EquipmentService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  list(q?: string, unitId?: string, groupId?: string, includeArchived?: boolean) {
    return this.prisma.equipment.findMany({
      where: {
        ...(includeArchived ? {} : { archived: false }),
        ...(unitId ? { unitId } : {}),
        ...(groupId ? { groupId } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { code: { contains: q, mode: 'insensitive' } }] } : {}),
      },
      orderBy: { code: 'asc' },
    });
  }

  async get(id: string) {
    const a = await this.prisma.equipment.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('تجهیز یافت نشد.');
    return a;
  }

  /** تاریخچه ۳۶۰: WOها، توقفات، کنتور، بازرسی‌ها، مصرف قطعات، اسناد */
  async history(id: string) {
    const [workOrders, meter, inspections, attachments] = await Promise.all([
      this.prisma.workOrder.findMany({ where: { equipmentId: id }, orderBy: { actualDate: 'desc' }, take: 200 }),
      this.prisma.meterReading.findMany({ where: { assetId: id }, orderBy: { date: 'desc' }, take: 60 }),
      this.prisma.inspection.findMany({ where: { assetId: id }, orderBy: { date: 'desc' }, take: 60 }),
      this.prisma.attachment.findMany({ where: { assetId: id } }),
    ]);
    return { workOrders, meter, inspections, attachments };
  }

  async upsert(row: any, by: JwtPayload) {
    if (!row.id) row.id = undefined;
    const existing = row.id ? await this.prisma.equipment.findUnique({ where: { id: row.id } }).catch(() => null) : null;
    const saved = await this.prisma.equipment.upsert({
      where: { id: row.id },
      update: { ...row, updatedAt: jalaliNow(), updatedBy: by.username },
      create: { ...row, createdAt: row.createdAt || jalaliNow(), createdBy: by.username },
    });
    await this.audit.log({
      userId: by.sub, userName: by.username, action: existing ? 'edit' : 'create', entity: 'Asset', ref: saved.code,
      at: jalaliNow(), details: existing ? `ویرایش تجهیز «${saved.name}»` : `ثبت تجهیز «${saved.name}»`,
    });
    return saved;
  }

  async softDelete(id: string, by: JwtPayload) {
    const a = await this.prisma.equipment.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('تجهیز یافت نشد.');
    await this.prisma.equipment.update({ where: { id }, data: { archived: true, statusId: 'eq-out', updatedAt: jalaliNow(), updatedBy: by.username } });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'delete', entity: 'Asset', ref: a.code, at: jalaliNow(), details: `خروج «${a.name}» از رده (Soft Delete)` });
    return { ok: true };
  }
}

@ApiTags('equipment')
@ApiBearerAuth()
@Controller('equipment')
@UseInterceptors(AuditInterceptor)
export class EquipmentController {
  constructor(private svc: EquipmentService) {}

  @Get()
  @RequirePerm('equipment.view')
  @ApiOperation({ summary: 'فهرست تجهیزات (فیلتر: q, unitId, groupId)', description: 'Permission: equipment.view' })
  list(@Query('q') q?: string, @Query('unitId') unitId?: string, @Query('groupId') groupId?: string, @Query('archived') archived?: string) {
    return this.svc.list(q, unitId, groupId, archived === '1');
  }

  @Get(':id')
  @RequirePerm('equipment.view')
  @ApiOperation({ summary: 'جزئیات تجهیز' })
  get(@Param('id') id: string) { return this.svc.get(id); }

  @Get(':id/history')
  @RequirePerm('equipment.view')
  @ApiOperation({ summary: 'تاریخچه ۳۶۰ درجه تجهیز (WO، کنتور، بازرسی، اسناد)' })
  history(@Param('id') id: string) { return this.svc.history(id); }

  @Post()
  @RequirePerm('equipment.create')
  @ApiOperation({ summary: 'ثبت/ویرایش تجهیز (Upsert)', description: 'Permission: equipment.create / equipment.edit' })
  upsert(@Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(row, user); }

  @Put(':id')
  @RequirePerm('equipment.edit')
  update(@Param('id') id: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert({ ...row, id }, user); }

  @Delete(':id')
  @RequirePerm('equipment.delete')
  @ApiOperation({ summary: 'خروج از رده (Soft Delete)' })
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) { return this.svc.softDelete(id, user); }
}

@Module({ controllers: [EquipmentController], providers: [EquipmentService, AuditService], exports: [EquipmentService] })
export class EquipmentModule {}
