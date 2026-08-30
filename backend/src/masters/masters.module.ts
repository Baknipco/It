/* Master Data پویا — CRUD عمومی برای همه فهرست‌های پایه
 * بدون تغییر کد: واحد/شیفت/گروه/نوع خرابی/... از طریق همین API اضافه می‌شود. */
import { Body, BadRequestException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';

/** نگاشت collection فرانت‌اند → مدل دیتابیس */
export const MASTER_MAP: Record<string, { delegate: string; category?: string }> = {
  companies: { delegate: 'company' },
  sites: { delegate: 'site' },
  departments: { delegate: 'department' },
  units: { delegate: 'location' },
  positions: { delegate: 'position' },
  skills: { delegate: 'skill' },
  teams: { delegate: 'team' },
  shifts: { delegate: 'shift' },
  equipmentGroups: { delegate: 'equipmentGroup' },
  equipmentTypes: { delegate: 'equipmentType' },
  warehouses: { delegate: 'warehouse' },
  partGroups: { delegate: 'masterItem', category: 'partGroup' },
  failureTypes: { delegate: 'masterItem', category: 'failureType' },
  failureModes: { delegate: 'masterItem', category: 'failureMode' },
  failureCauses: { delegate: 'masterItem', category: 'failureCause' },
  priorities: { delegate: 'masterItem', category: 'priority' },
  statuses: { delegate: 'masterItem', category: 'status' },
  maintenanceTypes: { delegate: 'masterItem', category: 'maintenanceType' },
  contractors: { delegate: 'masterItem', category: 'contractor' },
};

@Injectable()
export class MastersService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private d(entity: string) {
    const map = MASTER_MAP[entity];
    if (!map) throw new BadRequestException(`Master Data ناشناخته: ${entity}`);
    return { map, delegate: (this.prisma as any)[map.delegate] };
  }

  async list(entity: string, q?: string) {
    const { map, delegate } = this.d(entity);
    const where: any = map.category ? { category: map.category } : {};
    const rows = await delegate.findMany({ where, orderBy: { sortOrder: 'asc' } });
    const norm = (r: any) => { const { category, ...rest } = r; return rest; };
    const out = rows.map(norm);
    if (!q) return out;
    const s = q.trim().toLowerCase();
    return out.filter((r: any) => (r.name || '').toLowerCase().includes(s) || (r.code || '').toLowerCase().includes(s));
  }

  async upsert(entity: string, row: any, by: JwtPayload) {
    const { map, delegate } = this.d(entity);
    if (!row.id) throw new BadRequestException('شناسه رکورد الزامی است.');
    if (map.category) row = { ...row, category: map.category };
    const existing = await delegate.findUnique({ where: { id: row.id } }).catch(() => null);
    const saved = await delegate.upsert({
      where: { id: row.id },
      update: { ...row, updatedAt: undefined },
      create: { ...row, createdAt: row.createdAt || jalaliNow(), createdBy: row.createdBy || by.username },
    });
    await this.audit.log({
      userId: by.sub, userName: by.username, action: existing ? 'edit' : 'create',
      entity: `Master:${entity}`, ref: row.code, at: jalaliNow(),
      details: existing ? `ویرایش «${row.name}»` : `ایجاد «${row.name}» — بلافاصله در همه فرم‌ها فعال است`,
    });
    const { category, ...rest } = saved;
    return rest;
  }

  async softDelete(entity: string, id: string, by: JwtPayload) {
    const { delegate } = this.d(entity);
    const existing = await delegate.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('رکورد یافت نشد.');
    // Soft Delete — سوابق مرتبط حفظ می‌شود
    await delegate.update({ where: { id }, data: { archived: true, active: false } });
    await this.audit.log({
      userId: by.sub, userName: by.username, action: 'delete', entity: `Master:${entity}`,
      ref: existing.code, at: jalaliNow(), details: `حذف نرم «${existing.name}»`,
    });
    return { ok: true };
  }
}

@ApiTags('master-data')
@ApiBearerAuth()
@Controller()
@UseInterceptors(AuditInterceptor)
export class MastersController {
  constructor(private svc: MastersService) {}

  @Get('master/:entity')
  @RequirePerm('dashboard.view')
  @ApiOperation({ summary: 'فهرست یک Master Data (پویا)', description: 'نمونه: GET /api/master/units — بدون تغییر کد، همه فهرست‌ها' })
  list(@Param('entity') entity: string, @Query('q') q?: string) { return this.svc.list(entity, q); }

  @Post('master/:entity')
  @RequirePerm('settings.manage')
  @ApiOperation({ summary: 'ایجاد/به‌روزرسانی رکورد Master (Upsert)' })
  upsert(@Param('entity') entity: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(entity, row, user); }

  @Delete('master/:entity/:id')
  @RequirePerm('settings.manage')
  @ApiOperation({ summary: 'حذف نرم (Soft Delete)' })
  remove(@Param('entity') entity: string, @Param('id') id: string, @CurrentUser() user: JwtPayload) { return this.svc.softDelete(entity, id, user); }

  /* Endpointهای صریح مطابق مستندات API */
  @Get('equipment-groups') listGroups() { return this.svc.list('equipmentGroups'); }
  @Post('equipment-groups') saveGroup(@Body() row: any, @CurrentUser() u: JwtPayload) { return this.svc.upsert('equipmentGroups', row, u); }
  @Get('units') listUnits() { return this.svc.list('units'); }
  @Post('units') saveUnit(@Body() row: any, @CurrentUser() u: JwtPayload) { return this.svc.upsert('units', row, u); }
}

@Module({ controllers: [MastersController], providers: [MastersService, AuditService], exports: [MastersService] })
export class MastersModule {}
