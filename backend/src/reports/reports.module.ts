/* گزارش‌ها و داشبورد — محاسبات KPI سمت سرور (MTBF, MTTR, PM Compliance, ...) */
import { Controller, Get, Injectable, Module, Query, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm } from '../common/common';

const DONE = ['st-comp', 'st-close'];
const OPEN = ['st-sub', 'st-app', 'st-assign', 'st-prog', 'st-wpart', 'st-wprod', 'st-hold'];

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  private async wos(from?: string, to?: string, extra: any = {}) {
    return this.prisma.workOrder.findMany({
      where: { ...(from ? { actualDate: { gte: from } } : {}), ...(to ? { actualDate: { lte: to } } : {}), ...extra },
    });
  }

  /** KPIهای داشبورد — مطابق فرمول‌های استاندارد نت */
  async dashboard(from?: string, to?: string) {
    const list = await this.wos(from, to);
    const done = list.filter((w) => DONE.includes(w.statusId));
    const ems = list.filter((w) => w.type === 'EM');
    const emsDone = ems.filter((w) => DONE.includes(w.statusId));
    const pms = list.filter((w) => w.type === 'PM');
    const pmsDone = pms.filter((w) => DONE.includes(w.statusId));
    const downtime = list.reduce((s, w) => s + w.downtimeMin, 0);
    const repairable = list.filter((w) => w.type !== 'PM' && DONE.includes(w.statusId));
    const mttr = repairable.length ? downtime / repairable.length : 0;
    const assets = new Set(ems.map((w) => w.equipmentId)).size;
    const days = from && to ? Math.max(1, diffDays(to, from)) : 90;
    const mtbf = assets && emsDone.length ? ((days * 24 - downtime / 60) / emsDone.length) : 0;
    const onTime = pmsDone.filter((w) => w.actualDate <= w.plannedDate).length;
    const cost = done.reduce((s, w) => s + w.laborCost + w.contractorCost + w.otherCost + ((w.partsUsed as any[]) || []).reduce((a, p) => a + (p.cost || 0), 0), 0);
    return {
      total: list.length, em: ems.length, cm: list.filter((w) => w.type === 'CM').length, pm: pms.length,
      openEM: ems.filter((w) => OPEN.includes(w.statusId)).length,
      backlog: list.filter((w) => OPEN.includes(w.statusId)).length,
      downtimeMin: downtime, mttr, mtbf,
      pmCompliance: pmsDone.length ? Math.round((onTime / pmsDone.length) * 100) : 100,
      emPct: list.length ? Math.round((ems.length / list.length) * 100) : 0,
      cost,
    };
  }

  /** گزارش‌های ردیفی */
  async report(kind: string, f: Record<string, string | undefined>) {
    const list = await this.wos(f.from, f.to, {
      ...(f.type ? { type: f.type as any } : {}),
      ...(f.unitId ? { unitId: f.unitId } : {}),
      ...(f.equipmentId ? { equipmentId: f.equipmentId } : {}),
      ...(f.technicianId ? { technicianId: f.technicianId } : {}),
      ...(f.statusId ? { statusId: f.statusId } : {}),
    });
    switch (kind) {
      case 'wo':
        return { headers: ['شماره', 'نوع', 'تجهیز', 'تاریخ واقعی', 'برنامه', 'وضعیت', 'توقف', 'هزینه'], rows: list.map((w) => [w.number, w.type, w.equipmentId, w.actualDate, w.plannedDate, w.statusId, w.downtimeMin, cost(w)]) };
      case 'downtime': {
        const map = new Map<string, { cnt: number; min: number }>();
        for (const w of list.filter((x) => DONE.includes(x.statusId))) {
          const e = map.get(w.unitId) || { cnt: 0, min: 0 };
          e.cnt++; e.min += w.downtimeMin; map.set(w.unitId, e);
        }
        return { headers: ['واحد', 'تعداد', 'دقیقه', 'ساعت'], rows: [...map.entries()].map(([u, e]) => [u, e.cnt, e.min, +(e.min / 60).toFixed(1)]) };
      }
      case 'pmcomp': {
        const p = list.filter((w) => w.type === 'PM' && DONE.includes(w.statusId));
        const on = p.filter((w) => w.actualDate <= w.plannedDate);
        return { headers: ['شماره', 'تجهیز', 'برنامه', 'واقعی', 'تطابق'], rows: p.map((w) => [w.number, w.equipmentId, w.plannedDate, w.actualDate, w.actualDate <= w.plannedDate ? 'به‌موقع' : 'تأخیر']), summary: { total: p.length, onTime: on.length, pct: p.length ? Math.round((on.length / p.length) * 100) : 100 } };
      }
      case 'breakdown':
        return { headers: ['شماره', 'تجهیز', 'تاریخ', 'علت ریشه‌ای', 'توقف'], rows: list.filter((w) => w.type === 'EM' && DONE.includes(w.statusId)).map((w) => [w.number, w.equipmentId, w.actualDate, w.rootCause || '-', w.downtimeMin]) };
      case 'backlog':
        return { headers: ['شماره', 'نوع', 'تجهیز', 'وضعیت', 'برنامه'], rows: list.filter((w) => OPEN.includes(w.statusId)).map((w) => [w.number, w.type, w.equipmentId, w.statusId, w.plannedDate]) };
      case 'tech': {
        const map = new Map<string, { cnt: number; done: number; min: number }>();
        for (const w of list) {
          if (!w.technicianId) continue;
          const e = map.get(w.technicianId) || { cnt: 0, done: 0, min: 0 };
          e.cnt++; if (DONE.includes(w.statusId)) e.done++; e.min += w.downtimeMin; map.set(w.technicianId, e);
        }
        return { headers: ['تکنسین', 'WO', 'تکمیل', 'دقیقه'], rows: [...map.entries()].map(([t, e]) => [t, e.cnt, e.done, e.min]) };
      }
      case 'audit': {
        const rows = await this.prisma.auditLog.findMany({ take: 500, orderBy: { at: 'desc' } });
        return { headers: ['زمان', 'کاربر', 'عملیات', 'موجودیت', 'مرجع', 'جزئیات'], rows: rows.map((l) => [l.at, l.userName, l.action, l.entity, l.ref || '', l.details || '']) };
      }
      default:
        return { headers: ['شماره', 'نوع', 'تجهیز', 'تاریخ', 'وضعیت'], rows: list.map((w) => [w.number, w.type, w.equipmentId, w.actualDate, w.statusId]) };
    }
  }
}

function cost(w: any): number {
  return w.laborCost + w.contractorCost + w.otherCost + ((w.partsUsed as any[]) || []).reduce((a, p) => a + (p.cost || 0), 0);
}
function diffDays(a: string, b: string): number {
  const pa = a.split('/').map(Number), pb = b.split('/').map(Number);
  const toD = (p: number[]) => new Date(p[0], p[1], p[2]).getTime();
  return Math.round((toD(pa) - toD(pb)) / 86400000);
}

@ApiTags('reports')
@ApiBearerAuth()
@Controller()
@UseInterceptors(AuditInterceptor)
export class ReportsController {
  constructor(private svc: ReportsService) {}

  @Get('dashboard')
  @RequirePerm('dashboard.view')
  @ApiOperation({ summary: 'KPIهای داشبورد (MTBF/MTTR/PM Compliance/هزینه/توقفات)' })
  dashboard(@Query('from') from?: string, @Query('to') to?: string) { return this.svc.dashboard(from, to); }

  @Get('reports/:kind')
  @RequirePerm('reports.view')
  @ApiOperation({ summary: 'گزارش ردیفی', description: 'انواع: wo, downtime, pmcomp, breakdown, backlog, tech, audit — فیلترها: from, to, type, unitId, equipmentId, technicianId, statusId' })
  report(@Query() q: Record<string, string>, @CurrentUser() _u: JwtPayload) {
    const { kind, ...f } = q as any;
    return this.svc.report(q.kind, f);
  }
}

@Module({ controllers: [ReportsController], providers: [ReportsService, AuditService] })
export class ReportsModule {}

/* برای سازگاری نام‌گذاری Nest (متادیتای مسیر) */
export function ReportsRoutesPath() { return 'reports/:kind'; }
