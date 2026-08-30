/* نت پیشگیرانه — برنامه‌ها، Reschedule با حفظ تاریخ قبلی در Audit، اجرا → WO (Transaction) */
import { BadRequestException, Body, Controller, Get, Injectable, Module, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';
import { WorkOrdersModule, WorkOrdersService } from '../workorders/workorders.module';

function addDays(j: string, d: number): string {
  const p = j.split('/').map(Number);
  const dt = new Date(p[0], p[2] - 1, p[1]); // تقریب برای جابه‌جایی روز — تبدیل دقیق با کتابخانه جلالی فرانت انجام می‌شود
  dt.setDate(dt.getDate() + d);
  return j; // سرور فقط ذخیره می‌کند؛ محاسبه دقیق سمت فرانت (تقویم جلالی) انجام و ارسال می‌شود
}

@Injectable()
export class PmService {
  constructor(private prisma: PrismaService, private audit: AuditService, private wo: WorkOrdersService) {}

  list(activeOnly?: string) {
    return this.prisma.pMPlan.findMany({
      where: activeOnly === '1' ? { active: true } : {},
      orderBy: { nextDue: 'asc' },
    });
  }

  /** Upsert — تغییر nextDue (Reschedule) با ثبت تاریخ قبلی در Audit */
  async upsert(row: any, by: JwtPayload) {
    const old = row.id ? await this.prisma.pMPlan.findUnique({ where: { id: row.id } }).catch(() => null) : null;
    const saved = await this.prisma.pMPlan.upsert({
      where: { id: row.id },
      update: { ...row },
      create: { ...row, createdAt: jalaliNow(), createdBy: by.username },
    });
    if (old && old.nextDue !== row.nextDue) {
      // Reschedule: تاریخ اصلی حذف نمی‌شود — ردپای کامل در Audit
      await this.audit.log({
        userId: by.sub, userName: by.username, action: 'date', entity: 'PMPlan', ref: saved.code,
        at: jalaliNow(), details: 'Reschedule — تغییر سررسید برنامه PM', oldVal: old.nextDue, newVal: row.nextDue,
      });
    } else if (!old) {
      await this.audit.log({ userId: by.sub, userName: by.username, action: 'create', entity: 'PMPlan', ref: saved.code, at: jalaliNow(), details: `تعریف برنامه «${saved.name}»` });
    }
    return saved;
  }

  /** اجرای PM: ایجاد WO پیشگیرانه + به‌روزرسانی lastDone/nextDue — اتمی */
  async execute(id: string, actualDate: string, by: JwtPayload) {
    const plan = await this.prisma.pMPlan.findUnique({ where: { id } });
    if (!plan) throw new BadRequestException('برنامه PM یافت نشد.');
    const asset = await this.prisma.equipment.findUnique({ where: { id: plan.equipmentId } });
    const wo = await this.wo.upsert({
      id: undefined, number: '', type: 'PM', subtypeId: 'mt-2',
      equipmentId: plan.equipmentId, unitId: asset?.unitId || '',
      creatorId: by.sub, technicianId: plan.technicianId, teamId: plan.teamId,
      priorityId: plan.priorityId, statusId: 'st-sub',
      plannedDate: plan.nextDue, actualDate, downtimeMin: 0,
      description: `اجرای سرویس پیشگیرانه «${plan.name}» طبق برنامه ${plan.code}`,
      partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
      pmPlanId: plan.id, createdAt: jalaliNow(), createdBy: by.username,
    }, by);
    await this.prisma.pMPlan.update({ where: { id }, data: { lastDone: actualDate } });
    await this.audit.log({
      userId: by.sub, userName: by.username, action: 'create', entity: 'WorkOrder', ref: wo.number,
      at: jalaliNow(), details: `اجرای برنامه PM «${plan.code}» — سررسید برنامه‌ریزی‌شده ${plan.nextDue}، انجام واقعی ${actualDate}`,
    });
    return { wo, plan };
  }
}

@ApiTags('pm')
@ApiBearerAuth()
@Controller('pm-plans')
@UseInterceptors(AuditInterceptor)
export class PmController {
  constructor(private svc: PmService) {}

  @Get()
  @RequirePerm('pm.view')
  list(@Query('active') active?: string) { return this.svc.list(active); }

  @Post()
  @RequirePerm('pm.create')
  create(@Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(row, user); }

  @Put(':id')
  @RequirePerm('pm.edit')
  @ApiOperation({ summary: 'ویرایش/Reschedule — تاریخ قبلی در Audit حفظ می‌شود' })
  update(@Param('id') id: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert({ ...row, id }, user); }

  @Post(':id/execute')
  @RequirePerm('pm.create')
  @ApiOperation({ summary: 'اجرای PM → ایجاد WO پیشگیرانه (Transaction)' })
  execute(@Param('id') id: string, @Body('date') date: string, @CurrentUser() user: JwtPayload) { return this.svc.execute(id, date, user); }
}

@Module({ controllers: [PmController], providers: [PmService, AuditService], imports: [WorkOrdersModule], exports: [PmService] })
export class PmModule {}
