/* مرکز گزارش‌ها — ۲۰ گزارش با فیلتر کامل، خروجی Excel/CSV، چاپ/PDF */
import React, { useMemo, useState } from 'react';
import { useStore, woCost, statusMeta, priorityMeta, computeKPIs, equipmentHealth } from '../lib/store';
import type { DB } from '../lib/types';
import { cx, downloadCSV, faMoney, faMoneyShort, faNum, fmtMinutes } from '../lib/utils';
import { addMonthsJ, diffDays, formatJ, todayStr } from '../lib/jalali';
import { Badge, Btn, DatePick, Empty, Field, SearchInput, Select, Tbl, Td, Tr } from '../components/ui';
import { IcChart, IcDown, IcFilter, IcPrint } from '../components/icons';

interface Filters {
  from: string; to: string; unit: string; group: string; asset: string; tech: string; status: string; pri: string; archived: boolean;
}

const REPORTS: { id: string; label: string; group: string }[] = [
  { id: 'wo', label: '۱. جامع دستور کارها', group: 'تعمیرات' },
  { id: 'em', label: '۲. تعمیرات اضطراری EM', group: 'تعمیرات' },
  { id: 'cm', label: '۳. تعمیرات اصلاحی CM', group: 'تعمیرات' },
  { id: 'pm', label: '۴. نت پیشگیرانه PM', group: 'تعمیرات' },
  { id: 'breakdown', label: '۵. خرابی‌ها (Breakdown)', group: 'تعمیرات' },
  { id: 'downtime', label: '۶. توقفات به تفکیک واحد', group: 'تعمیرات' },
  { id: 'cost', label: '۷. هزینه‌های نت', group: 'مالی' },
  { id: 'partsuse', label: '۸. قطعات مصرفی', group: 'انبار' },
  { id: 'inventory', label: '۹. موجودی انبار', group: 'انبار' },
  { id: 'pmcomp', label: '۱۰. تطابق برنامه PM', group: 'شاخص‌ها' },
  { id: 'mtbf', label: '۱۱. MTBF / MTTR تجهیزات', group: 'شاخص‌ها' },
  { id: 'tech', label: '۱۲. فعالیت تکنسین‌ها', group: 'نیروی انسانی' },
  { id: 'repeat', label: '۱۳. خرابی‌های تکراری (Top)', group: 'شاخص‌ها' },
  { id: 'backlog', label: '۱۴. کارهای معوق (Backlog)', group: 'تعمیرات' },
  { id: 'eqhist', label: '۱۵. سابقه تجهیز', group: 'تجهیزات' },
  { id: 'requests', label: '۱۶. درخواست‌های تعمیر', group: 'تعمیرات' },
  { id: 'audit', label: '۱۷. گزارش Audit', group: 'سیستم' },
  { id: 'assets', label: '۱۸. فهرست تجهیزات', group: 'تجهیزات' },
  { id: 'partslist', label: '۱۹. فهرست قطعات', group: 'انبار' },
  { id: 'summary', label: '۲۰. خلاصه مدیریتی', group: 'شاخص‌ها' },
];

export function ReportsPage() {
  const { db, masterName, personName, toast, audit, commit } = useStore();
  const today = todayStr();
  const [report, setReport] = useState('wo');
  const [f, setF] = useState<Filters>({ from: addMonthsJ(today, -3), to: today, unit: '', group: '', asset: '', tech: '', status: '', pri: '', archived: false });
  const set = (k: keyof Filters, v: unknown) => setF((p) => ({ ...p, [k]: v }));

  const built = useMemo(() => buildReport(report, db, f, masterName, personName), [report, db, f, masterName, personName]);

  const exportCSV = () => {
    downloadCSV(`nipco-${report}-${today.replace(/\//g, '')}`, built.headers, built.rows);
    audit('export', 'Report', report, `خروجی Excel/CSV گزارش «${REPORTS.find((r) => r.id === report)?.label}» با ${faNum(built.rows.length)} رکورد`);
    commit();
    toast('ok', 'فایل Excel/CSV مطابق فیلترهای فعلی دانلود شد.');
  };
  const printPdf = () => {
    audit('export', 'Report', report, 'چاپ / PDF گزارش');
    commit();
    window.print();
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[250px_1fr]">
      {/* فهرست گزارش‌ها */}
      <aside className="no-print h-fit rounded-xl border border-line bg-card p-3 xl:sticky xl:top-20">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-[12.5px] font-extrabold text-ink"><IcChart size={15} className="text-brand" /> انتخاب گزارش</p>
        {['تعمیرات', 'مالی', 'انبار', 'شاخص‌ها', 'نیروی انسانی', 'تجهیزات', 'سیستم'].map((g) => (
          <div key={g} className="mb-1.5">
            <p className="px-1 py-1 text-[10.5px] font-extrabold text-ink2/70">{g}</p>
            {REPORTS.filter((r) => r.group === g).map((r) => (
              <button key={r.id} onClick={() => setReport(r.id)}
                className={cx('mb-0.5 block w-full rounded-lg px-2.5 py-1.5 text-right text-[12px] font-bold transition-all',
                  report === r.id ? 'bg-petrol text-white shadow-sm' : 'text-ink2 hover:bg-ink/5 hover:text-ink')}>
                {r.label}
              </button>
            ))}
          </div>
        ))}
      </aside>

      <div className="min-w-0 space-y-4">
        {/* فیلترها */}
        <div className="no-print rounded-xl border border-line bg-card p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink"><IcFilter size={14} className="text-brand" /> فیلترهای گزارش — بازه دلخواه و گذشته مجاز است</p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-36"><Field label="از تاریخ"><DatePick value={f.from} onChange={(v) => set('from', v)} /></Field></div>
            <div className="w-36"><Field label="تا تاریخ"><DatePick value={f.to} onChange={(v) => set('to', v)} /></Field></div>
            <div className="w-36"><Field label="واحد"><Select value={f.unit} onChange={(e) => set('unit', e.target.value)}><option value="">همه</option>{db.masters.units.filter((u) => !u.archived).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field></div>
            <div className="w-36"><Field label="گروه تجهیز"><Select value={f.group} onChange={(e) => set('group', e.target.value)}><option value="">همه</option>{db.masters.equipmentGroups.filter((u) => !u.archived).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field></div>
            <div className="w-40"><Field label="تجهیز"><Select value={f.asset} onChange={(e) => set('asset', e.target.value)}><option value="">همه</option>{db.assets.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field></div>
            <div className="w-36"><Field label="تکنسین"><Select value={f.tech} onChange={(e) => set('tech', e.target.value)}><option value="">همه</option>{db.persons.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</Select></Field></div>
            <div className="w-32"><Field label="وضعیت"><Select value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">همه</option>{db.masters.statuses.filter((s) => s.extra?.scope === 'wo' && !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field></div>
            <div className="w-32"><Field label="اولویت"><Select value={f.pri} onChange={(e) => set('pri', e.target.value)}><option value="">همه</option>{db.masters.priorities.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field></div>
            <label className="mb-1.5 flex cursor-pointer items-center gap-1.5 text-[11.5px] font-bold text-ink2">
              <input type="checkbox" checked={f.archived} onChange={(e) => set('archived', e.target.checked)} className="h-4 w-4 accent-[#e05a10]" />
              شامل آرشیو سال‌های قبل
            </label>
          </div>
        </div>

        {/* نتیجه */}
        <div className="print-area rounded-xl border border-line bg-card">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-linesoft px-4 py-3">
            <div>
              <h2 className="font-display text-lg text-ink">{REPORTS.find((r) => r.id === report)?.label}</h2>
              <p className="text-[11.5px] text-ink2">{faNum(built.rows.length)} رکورد — بازه: {formatJ(f.from)} تا {formatJ(f.to)} — نیپکو</p>
            </div>
            <div className="flex items-center gap-1.5">
              <Btn size="sm" variant="outline" onClick={exportCSV}><IcDown size={14} /> Excel / CSV</Btn>
              <Btn size="sm" variant="dark" onClick={printPdf}><IcPrint size={14} /> چاپ / PDF</Btn>
            </div>
          </div>
          <div className="print-header hidden px-4 pt-4 print:block">
            <h2 className="font-display text-xl text-ink">گزارش: {REPORTS.find((r) => r.id === report)?.label} — شرکت صنعتی نیپکو</h2>
            <p className="text-[12px] text-ink2">بازه: {formatJ(f.from)} تا {formatJ(f.to)} — تاریخ چاپ: {formatJ(today)}</p>
          </div>
          {built.rows.length === 0 ? <div className="p-4"><Empty text="در این بازه زمانی موردی برای نمایش وجود ندارد." sub="بازه تاریخی یا فیلترها را تغییر دهید — گزارش‌گیری از سال‌های گذشته (مثلاً ۱۴۰۳) نیز امکان‌پذیر است." /></div> : (
            <div className="p-3">
              <Tbl head={built.headers}>
                {built.rows.slice(0, 60).map((r, i) => (
                  <Tr key={i}>{r.map((c, j) => <Td key={j} className="whitespace-nowrap">{String(c)}</Td>)}</Tr>
                ))}
              </Tbl>
              {built.rows.length > 60 && <p className="mt-2 text-center text-[11.5px] text-ink2">نمایش ۶۰ رکورد نخست — برای کل رکوردها خروجی Excel بگیرید.</p>}
            </div>
          )}
          {built.summary && (
            <div className="flex flex-wrap gap-2 border-t border-linesoft px-4 py-3">
              {built.summary.map((s, i) => (
                <div key={i} className="rounded-lg bg-paper px-3 py-1.5 text-[12px] font-bold text-ink">{s[0]}: <span className="text-brand2">{s[1]}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── سازنده گزارش‌ها ── */
function buildReport(id: string, db: DB, f: Filters, masterName: (k: never, i?: string) => string, personName: (i?: string) => string): { headers: string[]; rows: (string | number)[][]; summary?: [string, string][] } {
  const mn = (k: Parameters<typeof masterName>[0], i?: string) => masterName(k, i);
  const assetName = (aid: string) => db.assets.find((a) => a.id === aid)?.name || '—';
  const assetOf = (aid: string) => db.assets.find((a) => a.id === aid);

  const wos = db.workOrders
    .filter((w) => (f.archived ? true : !w.archived))
    .filter((w) => (!f.from || w.actualDate >= f.from) && (!f.to || w.actualDate <= f.to))
    .filter((w) => !f.unit || w.unitId === f.unit)
    .filter((w) => !f.group || assetOf(w.equipmentId)?.groupId === f.group)
    .filter((w) => !f.asset || w.equipmentId === f.asset)
    .filter((w) => !f.tech || w.technicianId === f.tech)
    .filter((w) => !f.status || w.statusId === f.status)
    .filter((w) => !f.pri || w.priorityId === f.pri)
    .sort((a, b) => (a.actualDate < b.actualDate ? 1 : -1));

  const done = (w: typeof wos[0]) => ['st-comp', 'st-close'].includes(w.statusId);

  switch (id) {
    case 'wo':
      return {
        headers: ['شماره', 'نوع', 'تجهیز', 'واحد', 'تاریخ واقعی', 'برنامه', 'تکنسین', 'وضعیت', 'توقف (دقیقه)', 'هزینه (ریال)'],
        rows: wos.map((w) => [w.number, w.type, assetName(w.equipmentId), mn('units' as never, w.unitId), formatJ(w.actualDate), formatJ(w.plannedDate), personName(w.technicianId), statusMeta(db, w.statusId).name, w.downtimeMin || '', done(w) ? woCost(w).total : '']),
        summary: [['تعداد', faNum(wos.length)], ['جمع توقف', fmtMinutes(wos.reduce((s, w) => s + w.downtimeMin, 0))], ['جمع هزینه', faMoneyShort(wos.filter(done).reduce((s, w) => s + woCost(w).total, 0))]],
      };
    case 'em': case 'cm': case 'pm': {
      const list = wos.filter((w) => w.type === id.toUpperCase());
      return {
        headers: ['شماره', 'تجهیز', 'تاریخ واقعی', 'ثبت سیستم', 'شروع', 'پایان', 'توقف (دقیقه)', 'علت', 'وضعیت', 'هزینه'],
        rows: list.map((w) => [w.number, assetName(w.equipmentId), formatJ(w.actualDate), w.createdAt, w.startTime || '', w.endTime || '', w.downtimeMin || '', mn('failureCauses' as never, w.failureCauseId), statusMeta(db, w.statusId).name, done(w) ? woCost(w).total : '']),
        summary: [['تعداد', faNum(list.length)], ['جمع توقف', fmtMinutes(list.reduce((s, w) => s + w.downtimeMin, 0))]],
      };
    }
    case 'breakdown': {
      const list = wos.filter((w) => w.type === 'EM' && done(w));
      return {
        headers: ['شماره', 'تجهیز', 'تاریخ', 'نوع خرابی', 'حالت', 'علت', 'علت ریشه‌ای', 'توقف', 'تلفات تولید'],
        rows: list.map((w) => [w.number, assetName(w.equipmentId), formatJ(w.actualDate), mn('failureTypes' as never, w.failureTypeId), mn('failureModes' as never, w.failureModeId), mn('failureCauses' as never, w.failureCauseId), w.rootCause || '', fmtMinutes(w.downtimeMin), w.lostProduction || '—']),
        summary: [['خرابی‌ها', faNum(list.length)], ['کل توقف', fmtMinutes(list.reduce((s, w) => s + w.downtimeMin, 0))]],
      };
    }
    case 'downtime': {
      const map = new Map<string, { cnt: number; min: number }>();
      for (const w of wos.filter(done)) {
        const e = map.get(w.unitId) || { cnt: 0, min: 0 };
        e.cnt += 1; e.min += w.downtimeMin;
        map.set(w.unitId, e);
      }
      const rows = [...map.entries()].map(([u, e]) => [mn('units' as never, u), e.cnt, e.min, (e.min / 60).toFixed(1)]).sort((a, b) => +b[2] - +a[2]);
      return { headers: ['واحد', 'تعداد توقف', 'دقیقه', 'ساعت'], rows, summary: [['کل توقف', fmtMinutes(wos.reduce((s, w) => s + w.downtimeMin, 0))]] };
    }
    case 'cost': {
      const map = new Map<string, { parts: number; labor: number; contractor: number; other: number; total: number }>();
      for (const w of wos.filter(done)) {
        const c = woCost(w);
        const e = map.get(w.unitId) || { parts: 0, labor: 0, contractor: 0, other: 0, total: 0 };
        e.parts += c.parts; e.labor += c.labor; e.contractor += c.contractor; e.other += c.other; e.total += c.total;
        map.set(w.unitId, e);
      }
      const rows = [...map.entries()].map(([u, e]) => [mn('units' as never, u), e.parts, e.labor, e.contractor, e.other, e.total]).sort((a, b) => +b[5] - +a[5]);
      return { headers: ['واحد', 'قطعات', 'نیروی انسانی', 'پیمانکار', 'سایر', 'جمع (ریال)'], rows, summary: [['جمع کل', faMoney(wos.filter(done).reduce((s, w) => s + woCost(w).total, 0))]] };
    }
    case 'partsuse': {
      const map = new Map<string, { qty: number; cost: number }>();
      for (const w of wos.filter(done)) for (const pu of w.partsUsed) {
        const e = map.get(pu.partId) || { qty: 0, cost: 0 };
        e.qty += pu.qty; e.cost += pu.cost; map.set(pu.partId, e);
      }
      const rows = [...map.entries()].map(([pid, e]) => { const p = db.parts.find((x) => x.id === pid); return [p?.code || '', p?.name || '—', e.qty, p?.unit || '', e.cost]; }).sort((a, b) => +b[4] - +a[4]);
      return { headers: ['کد', 'قطعه', 'مصرف', 'واحد', 'هزینه (ریال)'], rows };
    }
    case 'inventory':
      return {
        headers: ['کد', 'قطعه', 'گروه', 'انبار', 'موجودی', 'رزرو', 'قابل تخصیص', 'نقطه سفارش', 'قیمت'],
        rows: db.parts.filter((p) => !p.archived).filter((p) => !f.group || p.groupId === f.group).map((p) => [p.code, p.name, mn('partGroups' as never, p.groupId), mn('warehouses' as never, p.warehouseId), p.stock, p.reserved, p.stock - p.reserved, p.reorderPoint, p.price]),
        summary: [['ارزش موجودی', faMoney(db.parts.reduce((s, p) => s + p.stock * p.price, 0))]],
      };
    case 'pmcomp': {
      const pms = wos.filter((w) => w.type === 'PM' && done(w));
      const onTime = pms.filter((w) => w.actualDate <= w.plannedDate);
      return {
        headers: ['شماره', 'تجهیز', 'برنامه', 'انجام واقعی', 'وضعیت تطابق', 'تأخیر (روز)'],
        rows: pms.map((w) => [w.number, assetName(w.equipmentId), formatJ(w.plannedDate), formatJ(w.actualDate), w.actualDate <= w.plannedDate ? 'به‌موقع' : 'با تأخیر', w.actualDate > w.plannedDate ? diff(w.actualDate, w.plannedDate) : 0]),
        summary: [['انجام‌شده', faNum(pms.length)], ['به‌موقع', faNum(onTime.length)], ['PM Compliance', `${faNum(pms.length ? Math.round((onTime.length / pms.length) * 100) : 100)}٪`]],
      };
    }
    case 'mtbf': {
      const rows = db.assets.filter((a) => !a.archived).filter((a) => !f.asset || a.id === f.asset).map((a) => {
        const list = wos.filter((w) => w.equipmentId === a.id && done(w) && (w.type === 'EM' || w.type === 'CM'));
        const ems = list.filter((w) => w.type === 'EM').length;
        const down = list.reduce((s, w) => s + w.downtimeMin, 0);
        const days = f.from && f.to ? Math.max(1, diff(f.to, f.from)) : 90;
        return [a.code, a.name, list.length, ems, (down / 60).toFixed(1), list.length ? (down / list.length / 60).toFixed(1) : '—', ems ? ((days * 24 - down / 60) / ems).toFixed(1) : '—'] as (string | number)[];
      }).filter((r) => +r[2] > 0 || f.asset);
      return { headers: ['کد', 'تجهیز', 'تعمیرات', 'EM', 'توقف (ساعت)', 'MTTR (ساعت)', 'MTBF (روز)'], rows };
    }
    case 'tech': {
      const rows = db.persons.filter((p) => p.active && ['technician', 'supervisor', 'contractor'].includes(p.kind)).map((p) => {
        const list = wos.filter((w) => w.technicianId === p.id);
        return [p.personnelCode, `${p.firstName} ${p.lastName}`, list.length, list.filter((w) => done(w)).length, list.reduce((s, w) => s + w.downtimeMin, 0)] as (string | number)[];
      }).filter((r) => +r[2] > 0).sort((a, b) => +b[2] - +a[2]);
      return { headers: ['کد پرسنلی', 'تکنسین', 'WO محوله', 'تکمیل‌شده', 'دقیقه توقف رفع‌شده'], rows };
    }
    case 'repeat': {
      const map = new Map<string, { cnt: number; min: number; last: string }>();
      for (const w of wos.filter((x) => x.type !== 'PM')) {
        const key = `${w.equipmentId}|${w.failureModeId || ''}`;
        const e = map.get(key) || { cnt: 0, min: 0, last: '' };
        e.cnt += 1; e.min += w.downtimeMin; if (w.actualDate > e.last) e.last = w.actualDate;
        map.set(key, e);
      }
      const rows = [...map.entries()].filter(([, e]) => e.cnt >= 2).map(([k, e]) => {
        const [aid, fm] = k.split('|');
        return [assetName(aid), mn('failureModes' as never, fm || undefined), e.cnt, fmtMinutes(e.min), formatJ(e.last)] as (string | number)[];
      }).sort((a, b) => +b[2] - +a[2]);
      return { headers: ['تجهیز', 'حالت خرابی', 'تکرار', 'مجموع توقف', 'آخرین وقوع'], rows };
    }
    case 'backlog': {
      const open = db.workOrders.filter((w) => !w.archived && ['st-sub', 'st-app', 'st-assign', 'st-prog', 'st-wpart', 'st-wprod', 'st-hold'].includes(w.statusId));
      return {
        headers: ['شماره', 'نوع', 'تجهیز', 'اولویت', 'وضعیت', 'برنامه', 'روز معوق'],
        rows: open.map((w) => [w.number, w.type, assetName(w.equipmentId), priorityMeta(db, w.priorityId).name, statusMeta(db, w.statusId).name, formatJ(w.plannedDate), Math.max(0, diff(todayStr(), w.plannedDate))]).sort((a, b) => +b[6] - +a[6]),
        summary: [['Backlog کل', faNum(open.length)]],
      };
    }
    case 'eqhist': {
      const aid = f.asset || db.assets[0]?.id;
      const list = db.workOrders.filter((w) => w.equipmentId === aid && (f.archived ? true : !w.archived)).sort((a, b) => (a.actualDate < b.actualDate ? 1 : -1));
      return {
        headers: ['تاریخ', 'شماره', 'نوع', 'شرح', 'توقف', 'هزینه', 'وضعیت'],
        rows: list.map((w) => [formatJ(w.actualDate), w.number, w.type, w.description.slice(0, 60), fmtMinutes(w.downtimeMin), done(w) ? woCost(w).total : '', statusMeta(db, w.statusId).name]),
        summary: [['تجهیز', assetName(aid || '')], ['سوابق', faNum(list.length)]],
      };
    }
    case 'requests':
      return {
        headers: ['شماره', 'تاریخ', 'درخواست‌کننده', 'تجهیز', 'اولویت', 'وضعیت'],
        rows: db.requests.map((r) => [r.number, formatJ(r.date), personName(r.requesterId), assetName(r.equipmentId), priorityMeta(db, r.priorityId).name, statusMeta(db, r.statusId).name]),
      };
    case 'audit':
      return {
        headers: ['زمان', 'کاربر', 'عملیات', 'موجودیت', 'مرجع', 'جزئیات', 'قدیم ← جدید'],
        rows: db.auditLogs.map((l) => [l.at, l.userName, l.action, l.entity, l.ref || '', l.details || '', l.oldVal && l.newVal ? `${l.oldVal} ← ${l.newVal}` : '']),
      };
    case 'assets':
      return {
        headers: ['کد', 'نام', 'گروه', 'نوع', 'واحد', 'بحرانی‌ت', 'وضعیت', 'سلامت', 'نصب'],
        rows: db.assets.filter((a) => !a.archived).map((a) => {
          const h = equipmentHealth(db, a.id);
          return [a.code, a.name, mn('equipmentGroups' as never, a.groupId), mn('equipmentTypes' as never, a.typeId), mn('units' as never, a.unitId), a.criticality, statusMeta(db, a.statusId).name, `${h.score} — ${h.level}`, a.installDate ? formatJ(a.installDate) : '—'];
        }),
      };
    case 'partslist':
      return {
        headers: ['کد', 'نام', 'گروه', 'برند', 'انبار', 'موجودی', 'نقطه سفارش', 'قیمت'],
        rows: db.parts.filter((p) => !p.archived).map((p) => [p.code, p.name, mn('partGroups' as never, p.groupId), p.brand || '—', mn('warehouses' as never, p.warehouseId), p.stock, p.reorderPoint, p.price]),
      };
    case 'summary': {
      const kpi = computeKPIs(db, f.from || addMonthsJ(todayStr(), -1), f.to || todayStr());
      return {
        headers: ['شاخص', 'مقدار'],
        rows: [
          ['کل دستور کارها', kpi.total], ['EM اضطراری', kpi.em], ['CM اصلاحی', kpi.cm], ['PM پیشگیرانه', kpi.pm],
          ['Backlog', kpi.backlog], ['مجموع توقف (ساعت)', (kpi.downtimeMin / 60).toFixed(1)],
          ['MTTR (ساعت)', (kpi.mttr / 60).toFixed(1)], ['MTBF (روز)', kpi.mtbf.toFixed(1)],
          ['PM Compliance', `${kpi.pmCompliance}٪`], ['سهم EM', `${kpi.emPct}٪`], ['هزینه نت (ریال)', kpi.cost],
        ],
      };
    }
    default:
      return { headers: [], rows: [] };
  }
}

function diff(a: string, b: string) {
  return diffDays(a, b);
}
