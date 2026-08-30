/* داشبورد مدیریت — کاملاً قابل سفارشی‌سازی */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { useStore, computeKPIs, monthTrend, pmState, equipmentHealth, woCost, WO_OPEN } from '../lib/store';
import { cx, faNum, faMoneyShort, fmtHours } from '../lib/utils';
import { addDaysJ, addMonthsJ, formatJ, jStr, parseJ, todayStr } from '../lib/jalali';
import { Badge, Btn, Empty, Gauge, Modal, SectionTitle, Stat } from '../components/ui';
import { IcAlert, IcBox, IcCheck, IcChevD, IcChevP, IcClipboard, IcClock, IcGear, IcHist, IcWrench, IcZap } from '../components/icons';

const WIDGET_LABELS: Record<string, string> = {
  trend: 'روند ۱۲ ماهه تعمیرات',
  typeMix: 'ترکیب انواع تعمیرات',
  downtime: 'توقفات به تفکیک واحد',
  pmDue: 'سررسیدهای PM',
  health: 'سلامت تجهیزات بحرانی',
  lowstock: 'هشدار موجودی انبار',
  activity: 'آخرین رویدادها (Audit)',
};

function useCountUp(target: number, decimals = 0) {
  const [v, setV] = useState(0);
  const ref = useRef(target);
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setV(target); return; }
    const from = ref.current * 0;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - p, 3);
      setV(from + (target - from) * e);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  ref.current = v;
  return decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-US');
}

function KpiNum({ value, decimals }: { value: number; decimals?: number }) {
  const s = useCountUp(value, decimals || 0);
  return <>{faNum(s)}</>;
}

export function DashboardPage() {
  const { db, can, executePM, setLayout, toast } = useStore();
  const today = todayStr();
  const [range, setRange] = useState<'m' | '3m' | '12m'>('3m');
  const [settings, setSettings] = useState(false);

  const from = range === 'm' ? jStr(parseJ(today)!.jy, parseJ(today)!.jm, 1)
    : range === '3m' ? addMonthsJ(jStr(parseJ(today)!.jy, parseJ(today)!.jm, 1), -2)
    : addMonthsJ(jStr(parseJ(today)!.jy, parseJ(today)!.jm, 1), -11);

  const kpi = useMemo(() => computeKPIs(db, from, today), [db, from, today]);
  const trend = useMemo(() => monthTrend(db, 12), [db]);

  const layout = db.dashboardLayout;
  const widgets = layout.order.filter((w) => layout.visible.includes(w) && w !== 'kpis');

  const downtimeByUnit = useMemo(() => {
    const map: Record<string, number> = {};
    for (const w of db.workOrders) {
      if (w.archived || w.actualDate < from || w.actualDate > today) continue;
      map[w.unitId] = (map[w.unitId] || 0) + w.downtimeMin;
    }
    return Object.entries(map).map(([unitId, min]) => ({
      name: db.masters.units.find((u) => u.id === unitId)?.name || '—',
      value: +(min / 60).toFixed(1),
    })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [db, from, today]);

  const typeMix = [
    { name: 'PM', value: kpi.pm, color: '#17706a' },
    { name: 'CM', value: kpi.cm, color: '#b3820f' },
    { name: 'EM', value: kpi.em, color: '#c23b2e' },
  ].filter((x) => x.value > 0);

  const pmDueList = db.pmPlans.filter((p) => p.active).map((p) => ({ p, st: pmState(p) }))
    .sort((a, b) => (a.st.state === 'overdue' ? -1 : 1) - (b.st.state === 'overdue' ? -1 : 1) || b.st.days - a.st.days)
    .slice(0, 6);

  const healthList = db.assets.filter((a) => !a.archived && a.criticality === 'A')
    .map((a) => ({ a, h: equipmentHealth(db, a.id) }))
    .sort((x, y) => x.h.score - y.h.score).slice(0, 6);

  const lowParts = db.parts.filter((p) => !p.archived && p.stock <= p.reorderPoint);
  const openEMs = db.workOrders.filter((w) => w.type === 'EM' && !w.archived && WO_OPEN.includes(w.statusId));

  const move = (id: string, dir: -1 | 1) => {
    const order = [...layout.order];
    const i = order.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setLayout({ ...layout, order });
  };

  const W: Record<string, React.ReactNode> = {
    trend: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>روند تعمیرات — ۱۲ ماه اخیر</SectionTitle>
        <div dir="ltr" className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} barSize={13}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0dcd0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10.5, fontFamily: 'Vazirmatn' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fontFamily: 'Vazirmatn' }} axisLine={false} tickLine={false} width={26} />
              <Tooltip formatter={(v: number | string, n: string) => [faNum(v), n]} contentStyle={{ fontFamily: 'Vazirmatn', fontSize: 12, borderRadius: 10, border: '1px solid #e0dcd0' }} cursor={{ fill: 'rgba(12,34,43,0.05)' }} />
              <Bar dataKey="PM" stackId="a" fill="#17706a" name="PM" />
              <Bar dataKey="CM" stackId="a" fill="#b3820f" name="CM" />
              <Bar dataKey="EM" stackId="a" fill="#c23b2e" name="EM" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    ),
    typeMix: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>ترکیب انواع تعمیرات</SectionTitle>
        {typeMix.length === 0 ? <Empty text="در این بازه موردی ثبت نشده است." /> : (
          <div className="flex items-center gap-2">
            <div dir="ltr" className="h-48 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={typeMix} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} strokeWidth={0}>
                    {typeMix.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: number | string, n: string) => [faNum(v), n]} contentStyle={{ fontFamily: 'Vazirmatn', fontSize: 12, borderRadius: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 pl-2">
              {typeMix.map((t) => (
                <div key={t.name} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ background: t.color }} />
                  <span className="text-[12.5px] font-bold text-ink">{t.name}</span>
                  <span className="text-[12px] text-ink2">{faNum(t.value)} مورد ({faNum(kpi.total ? Math.round((t.value / kpi.total) * 100) : 0)}٪)</span>
                </div>
              ))}
              <p className="pt-1 text-[11px] text-ink2">سهم EM: <b className="text-bad">{faNum(kpi.emPct)}٪</b></p>
            </div>
          </div>
        )}
      </div>
    ),
    downtime: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>بیشترین توقفات — به تفکیک واحد</SectionTitle>
        {downtimeByUnit.length === 0 ? <Empty text="در این بازه زمانی موردی برای نمایش وجود ندارد." /> : (
          <div className="space-y-3 pt-1">
            {downtimeByUnit.map((u, i) => {
              const max = downtimeByUnit[0].value || 1;
              return (
                <div key={i}>
                  <div className="mb-1 flex items-center justify-between text-[12px]">
                    <span className="font-bold text-ink">{u.name}</span>
                    <span className="font-semibold text-ink2">{faNum(u.value)} ساعت</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-ink/6">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(u.value / max) * 100}%`, background: i === 0 ? '#c23b2e' : i === 1 ? '#b3820f' : '#17706a' }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    ),
    pmDue: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle action={<a href="#/pm" className="text-[12px] font-bold text-brand hover:underline">مشاهده همه ←</a>}>سررسیدهای PM</SectionTitle>
        <div className="space-y-2">
          {pmDueList.map(({ p, st }) => (
            <div key={p.id} className="flex items-center gap-2.5 rounded-lg border border-linesoft bg-paper/60 px-3 py-2">
              <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', st.state === 'overdue' ? 'bg-bad anim-blink' : st.state === 'due' ? 'bg-warn' : 'bg-ok')} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold text-ink">{p.name}</p>
                <p className="text-[11px] text-ink2">{db.assets.find((a) => a.id === p.equipmentId)?.name} — سررسید: {formatJ(p.nextDue)}</p>
              </div>
              {st.state === 'overdue' ? <Badge kind="bad">{faNum(st.days)} روز تأخیر</Badge> : st.state === 'due' ? <Badge kind="warn">{faNum(st.days)} روز مانده</Badge> : <Badge kind="ok">{faNum(st.days)} روز مانده</Badge>}
              {can('pm.create') && (
                <Btn size="sm" variant="success" onClick={() => { executePM(p.id, todayStr()); toast('ok', `WO برای «${p.name}» ایجاد و سررسید بعدی محاسبه شد.`); }}>اجرا</Btn>
              )}
            </div>
          ))}
        </div>
      </div>
    ),
    health: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>سلامت تجهیزات بحرانی (A)</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {healthList.map(({ a, h }) => (
            <a key={a.id} href={`#/equipment/${a.id}`} className="card-hover flex flex-col items-center rounded-lg border border-linesoft bg-paper/60 p-2.5 text-center">
              <Gauge score={h.score} color={h.color} label={h.level} />
              <p className="mt-1 line-clamp-1 w-full text-[11.5px] font-bold text-ink">{a.name}</p>
            </a>
          ))}
        </div>
      </div>
    ),
    lowstock: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>هشدار موجودی — نقطه سفارش</SectionTitle>
        {lowParts.length === 0 ? <Empty text="موجودی همه قطعات در محدوده مجاز است." /> : (
          <div className="space-y-1.5">
            {lowParts.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-linesoft bg-paper/60 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={cx('rounded-md p-1.5', p.stock === 0 ? 'bg-badsoft text-bad' : 'bg-warnsoft text-warn')}><IcBox size={14} /></span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-bold text-ink">{p.name}</p>
                    <p className="text-[10.5px] text-ink2">{p.code} — نقطه سفارش: {faNum(p.reorderPoint)}</p>
                  </div>
                </div>
                <Badge kind={p.stock === 0 ? 'bad' : 'warn'}>{p.stock === 0 ? 'اتمام موجودی' : `موجودی: ${faNum(p.stock)}`}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    activity: (
      <div className="rounded-xl border border-line bg-card p-4">
        <SectionTitle>آخرین رویدادها (Audit)</SectionTitle>
        <div className="space-y-0.5">
          {db.auditLogs.slice(0, 8).map((l) => (
            <div key={l.id} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-paper/70">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand/70" />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold leading-5 text-ink">
                  <b>{l.userName}</b> — {l.details || l.action}
                  {l.ref && <span className="font-mono text-[11px] text-ink2"> ({l.ref})</span>}
                </p>
                <p className="text-[10.5px] text-ink2">{l.at}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
  };

  return (
    <div className="space-y-5">
      {/* نوار کنترل */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {([['m', 'این ماه'], ['3m', '۳ ماه اخیر'], ['12m', '۱۲ ماه اخیر']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setRange(id)}
              className={cx('rounded-lg px-3.5 py-1.5 text-[12.5px] font-bold transition-all', range === id ? 'bg-petrol text-white shadow-sm' : 'border border-line bg-card text-ink2 hover:text-ink')}>
              {label}
            </button>
          ))}
        </div>
        <Btn variant="outline" size="sm" onClick={() => setSettings(true)}>
          <IcGear size={15} /> سفارشی‌سازی داشبورد
        </Btn>
      </div>

      {/* KPIها */}
      <div className="stagger grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <Stat label="کل دستور کارها" value={<KpiNum value={kpi.total} />} sub={`بازه: ${formatJ(from)} تا امروز`} icon={<IcWrench size={18} />} tone="#143743" />
        <Stat label="EM اضطراری" value={<KpiNum value={kpi.em} />} sub={`${faNum(kpi.emPct)}٪ از کل`} icon={<IcZap size={18} />} tone="#c23b2e" />
        <Stat label="EM باز (فعال)" value={<KpiNum value={kpi.openEM} />} sub="نیازمند اقدام فوری" icon={<IcAlert size={18} />} tone="#e05a10" />
        <Stat label="Backlog" value={<KpiNum value={kpi.backlog} />} sub="دستور کارهای باز" icon={<IcClipboard size={18} />} tone="#b3820f" />
        <Stat label="کل توقفات" value={<KpiNum value={kpi.downtimeMin / 60} decimals={1} />} sub="ساعت" icon={<IcClock size={18} />} tone="#8a4baf" />
        <Stat label="MTTR" value={<KpiNum value={kpi.mttr / 60} decimals={1} />} sub="ساعت / تعمیر" icon={<IcHist size={18} />} tone="#17706a" />
        <Stat label="MTBF" value={<KpiNum value={kpi.mtbf} decimals={1} />} sub="روز بین خرابی‌ها" icon={<IcCheck size={18} />} tone="#3e8e4e" />
        <Stat label="PM Compliance" value={<>{faNum(kpi.pmCompliance)}٪</>} sub={`هزینه: ${faMoneyShort(kpi.cost)}`} icon={<IcClipboard size={18} />} tone="#1d4a59" />
      </div>

      {/* ویجت‌ها */}
      <div className="grid gap-4 lg:grid-cols-2">
        {widgets.map((w) => <React.Fragment key={w}>{W[w]}</React.Fragment>)}
      </div>

      {/* EMهای باز */}
      {openEMs.length > 0 && (
        <div className="rounded-xl border border-bad/30 bg-badsoft/50 p-4 anim-fadeup">
          <SectionTitle>تعمیرات اضطراری باز — {faNum(openEMs.length)} مورد</SectionTitle>
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {openEMs.slice(0, 6).map((w) => (
              <a key={w.id} href={`#/workorders?open=${w.id}`} className="card-hover flex items-center gap-3 rounded-lg border border-line bg-card px-3 py-2.5">
                <span className="rounded-lg bg-bad p-2 text-white"><IcZap size={16} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[12px] font-extrabold text-ink">{w.number}</p>
                  <p className="truncate text-[11.5px] text-ink2">{db.assets.find((a) => a.id === w.equipmentId)?.name} — {formatJ(w.actualDate)}</p>
                </div>
                <Badge kind="bad">{faNum(Math.max(0, dayDiff(today, w.actualDate)))} روز فعال</Badge>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* مودال سفارشی‌سازی */}
      <Modal open={settings} onClose={() => setSettings(false)} title="سفارشی‌سازی داشبورد" w="max-w-md"
        footer={<Btn onClick={() => setSettings(false)}>ذخیره و بستن</Btn>}>
        <p className="mb-3 text-[12.5px] text-ink2">ویجت‌ها را فعال/غیرفعال کنید یا جابه‌جا کنید. چیدمان برای شما ذخیره می‌شود.</p>
        <div className="space-y-2">
          {layout.order.filter((w) => w !== 'kpis').map((w) => {
            const vis = layout.visible.includes(w);
            return (
              <div key={w} className="flex items-center gap-2 rounded-lg border border-linesoft bg-paper/60 px-3 py-2">
                <button
                  onClick={() => setLayout({ ...layout, visible: vis ? layout.visible.filter((x) => x !== w) : [...layout.visible, w] })}
                  className={cx('flex h-5.5 w-10 items-center rounded-full p-0.5 transition-colors', vis ? 'bg-ok' : 'bg-ink/20')}>
                  <span className={cx('h-4.5 w-4.5 rounded-full bg-white shadow transition-transform', vis ? '-translate-x-4.5' : 'translate-x-0')} />
                </button>
                <span className={cx('flex-1 text-[13px] font-bold', !vis && 'text-ink2 line-through')}>{WIDGET_LABELS[w]}</span>
                <button onClick={() => move(w, -1)} className="rounded p-1 text-ink2 hover:bg-ink/8" aria-label="بالا"><IcChevP size={15} className="rotate-90" /></button>
                <button onClick={() => move(w, 1)} className="rounded p-1 text-ink2 hover:bg-ink/8" aria-label="پایین"><IcChevD size={15} className="rotate-90" /></button>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

import { diffDays as dayDiff } from '../lib/jalali';
