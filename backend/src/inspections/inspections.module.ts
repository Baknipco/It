/* بازرسی و کنترل روزانه — Business Rule: NOK → ایجاد خودکار Work Order (داخل Transaction) */
import { Body, Controller, Get, Injectable, Module, Param, Post, Put, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';
import { WorkOrdersModule, WorkOrdersService } from '../workorders/workorders.module';

@Injectable()
export class InspectionsService {
  constructor(private prisma: PrismaService, private audit: AuditService, private wo: WorkOrdersService) {}

  list(assetId?: string) {
    return this.prisma.inspection.findMany({
      where: assetId ? { assetId } : {},
      include: { results: true },
      orderBy: { date: 'desc' },
      take: 300,
    });
  }

  /** ثبت/ویرایش بازرسی + ذخیره پاسخ‌ها به‌صورت ردیفی */
  async upsert(row: {
    id: string; checklistId: string; assetId: string; date: string; byId: string;
    answers: Record<string, string>; nokCount: number; woId?: string; createdAt?: string;
  }, by: JwtPayload) {
    return this.prisma.$transaction(async (tx) => {
      const saved = await tx.inspection.upsert({
        where: { id: row.id },
        update: { date: row.date, nokCount: row.nokCount, woId: row.woId },
        create: {
          id: row.id, checklistId: row.checklistId, assetId: row.assetId, date: row.date,
          byId: row.byId, nokCount: row.nokCount, createdAt: row.createdAt || jalaliNow(),
        },
      });
      await tx.inspectionResult.deleteMany({ where: { inspectionId: saved.id } });
      for (const [itemId, value] of Object.entries(row.answers || {})) {
        await tx.inspectionResult.create({ data: { inspectionId: saved.id, itemId, value } });
      }
      await tx.auditLog.create({
        data: { at: jalaliNow(), userId: by.sub, userName: by.username, action: 'create', entity: 'Inspection', ref: saved.id, details: `ثبت بازرسی — اقلام NOK: ${row.nokCount}` },
      });
      return saved;
    });
  }

  /** تکمیل بازرسی — اگر NOK وجود داشته باشد، دستور کار CM خودکار ایجاد می‌شود */
  async complete(id: string, by: JwtPayload) {
    const insp = await this.prisma.inspection.findUnique({ where: { id }, include: { results: true } });
    if (!insp) return { ok: false, reason: 'بازرسی یافت نشد.' };
    if (insp.nokCount <= 0 || insp.woId) return { ok: true, woId: insp.woId, created: false };

    const asset = await this.prisma.equipment.findUnique({ where: { id: insp.assetId } });
    const checklist = await this.prisma.checklist.findUnique({ where: { id: insp.checklistId } });
    const nokItems = insp.results.filter((r) => ['NOK', 'رد'].includes(r.value));
    const wo = await this.wo.upsert({
      id: undefined,
      number: '', type: 'CM', subtypeId: undefined,
      equipmentId: insp.assetId, unitId: asset?.unitId || '',
      creatorId: by.sub, priorityId: 'pr-2', statusId: 'st-sub',
      plannedDate: insp.date, actualDate: insp.date, downtimeMin: 0,
      description: `رفع موارد NOK بازرسی «${checklist?.name || ''}»: ${nokItems.map((n) => n.itemId).join('، ') || 'ارجاع به چک‌لیست'}`,
      partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
      inspectionId: insp.id, createdAt: jalaliNow(), createdBy: by.username,
    }, by);
    await this.prisma.inspection.update({ where: { id }, data: { woId: wo.id } });
    await this.audit.log({
      userId: by.sub, userName: by.username, action: 'create', entity: 'WorkOrder', ref: wo.number,
      at: jalaliNow(), details: 'ایجاد خودکار WO طبق Business Rule (نتیجه NOK بازرسی)',
    });
    return { ok: true, woId: wo.id, woNumber: wo.number, created: true };
  }
}

@ApiTags('inspections')
@ApiBearerAuth()
@Controller('inspections')
@UseInterceptors(AuditInterceptor)
export class InspectionsController {
  constructor(private svc: InspectionsService) {}

  @Get()
  @RequirePerm('equipment.view')
  @ApiOperation({ summary: 'فهرست بازرسی‌ها', description: 'فیلتر: assetId' })
  list(@Query('assetId') assetId?: string) { return this.svc.list(assetId); }

  @Put(':id')
  @RequirePerm('wo.create')
  @ApiOperation({ summary: 'ثبت/ویرایش بازرسی (Upsert با پاسخ‌ها)' })
  upsert(@Param('id') _id: string, @Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(row, user); }

  @Post()
  @RequirePerm('wo.create')
  create(@Body() row: any, @CurrentUser() user: JwtPayload) { return this.svc.upsert(row, user); }

  @Post(':id/complete')
  @RequirePerm('wo.create')
  @ApiOperation({ summary: 'تکمیل بازرسی — در صورت NOK، دستور کار CM خودکار ایجاد می‌شود (Business Rule)' })
  complete(@Param('id') id: string, @CurrentUser() user: JwtPayload) { return this.svc.complete(id, user); }
}

@Module({
  controllers: [InspectionsController],
  providers: [InspectionsService, AuditService],
  imports: [WorkOrdersModule],
  exports: [InspectionsService],
})
export class InspectionsModule {}
