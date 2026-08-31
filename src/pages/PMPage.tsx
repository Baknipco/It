/* ماژول نت پیشگیرانه: برنامه‌ها، تقویم شمسی، Reschedule، اجرا */
import React, { useMemo, useState } from 'react';
import { useStore, pmState } from '../lib/store';
import type { PMPlan } from '../lib/types';
import { cx, faNum, uid } from '../lib/utils';
import { J_MONTHS, J_WEEKDAYS, monthLength, parseJ, todayJ, todayStr, weekdayOf, jStr, formatJ, addMonthsJ } from '../lib/jalali';
import { Badge, Btn, Confirm, DatePick, Empty, Field, Input, Modal, Select, Stat, TextArea } from '../components/ui';
import { IcCal, IcCheck, IcClock, IcEdit, IcPlus, IcTrash, IcWrench } from '../components/icons';

const FREQS: [PMPlan['freq'], string][] = [
  ['daily', 'روزانه'], ['weekly', 'هفتگی'], ['monthly', 'ماهانه'], ['quarterly', 'فصلی'],
  ['semiannual', 'شش‌ماهه'], ['yearly', 'سالانه'], ['hourly', 'ساعت کارکرد'], ['custom', 'سفارشی'],
];

export function PMPage() {
  const { db, can, executePM, savePMPlan, toast, masterName } = useStore();
  const today = todayStr();
  const [formOpen, setFormOpen] = useState<null | { plan?: PMPlan }>(null);
  const [execPlan, setExecPlan] = useState<PMPlan | null>(null);
  const [execDate, setExecDate] = useState(today);
  const [delPlan, setDelPlan] = useState<PMPlan | null>(null);
  const [schedPlan, setSchedPlan] = useState<PMPlan | null>(null);
  const [schedDate, setSchedDate] = useState(today);
  const [selDay, setSelDay] = useState<string>('');

  const t = todayJ();
  const [vy, setVy] = useState(t.jy);
  const [vm, setVm] = useState(t.jm);

  const plans = db.pmPlans.filter((p) => p.active || true);
  const stats = useMemo(() => {
    const states = plans.map((p) => pmState(p));
    return {
      total: plans.length,
      overdue: states.filter((s) => s.state === 'overdue').length,
      due: states.filter((s) => s.state === 'due').length,
      ok: states.filter((s) => s.state === 'ok').length,
    };
  }, [plans]);

  const len = monthLength(vy, vm);
  const firstW = weekdayOf(jStr(vy, vm, 1));
  const dueByDay = useMemo(() => {
    const map: Record<string, PMPlan[]> = {};
    for (const p of plans) {
      if (p.nextDue.startsWith(`${vy}/${String(vm).padStart(2, '0')}`)) {
        (map[p.nextDue] = map[p.nextDue] || []).push(p);
      }
    }
    return map;
  }, [plans, vy, vm]);

  const dayPlans = selDay ? (dueByDay[selDay] || []) : [];

  return (
    <div className="space-y-4">
      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="برنامه‌های فعال" value={faNum(stats.total)} icon={<IcCal size={18} />} tone="#143743" />
        <Stat label="عقب‌افتاده (Overdue)" value={faNum(stats.overdue)} sub="نیازمند اقدام فوری" icon={<IcClock size={18} />} tone="#c23b2e" />
        <Stat label="سررسید تا ۷ روز" value={faNum(stats.due)} icon={<IcWrench size={18} />} tone="#b3820f" />
        <Stat label="در محدوده مجاز" value={faNum(stats.ok)} icon={<IcCheck size={18} />} tone="#3e8e4e" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        {/* تقویم شمسی PM */}
        <div className="rounded-xl border border-line bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => { let m = vm - 1, y = vy; if (m < 1) { m = 12; y--; } setVm(m); setVy(y); }} className="rounded-lg border border-line px-2.5 py-1 text-[12px] font-bold text-ink2 hover:border-brand hover:text-brand">ماه قبل</button>
            <p className="font-display text-lg text-ink">{J_MONTHS[vm - 1]} {faNum(vy)}</p>
            <button onClick={() => { let m = vm + 1, y = vy; if (m > 12) { m = 1; y++; } setVm(m); setVy(y); }} className="rounded-lg border border-line px-2.5 py-1 text-[12px] font-bold text-ink2 hover:border-brand hover:text-brand">ماه بعد</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {J_WEEKDAYS.map((d) => <span key={d} className="py-1 text-[10.5px] font-extrabold text-ink2/70">{d.slice(0, 1)}</span>)}
            {Array.from({ length: firstW }).map((_, i) => <span key={`e${i}`} />)}
            {Array.from({ length: len }).map((_, i) => {
              const d = i + 1;
              const ds = jStr(vy, vm, d);
              const items = dueByDay[ds] || [];
              const hasOver = items.some((p) => pmState(p).state === 'overdue');
              return (
                <button key={d} onClick={() => setSelDay(ds === selDay ? '' : ds)}
                  className={cx('relative rounded-lg border py-2 text-[12.5px] font-bold transition-all',
                    ds === today ? 'border-brand text-brand ring-1 ring-brand' : 'border-transparent text-ink hover:bg-ink/5',
                    selDay === ds && 'bg-petrol text-white')}>
                  {faNum(d)}
                  {items.length > 0 && (
                    <span className={cx('absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5')}>
                      {items.slice(0, 3).map((p) => <span key={p.id} className={cx('h-1.5 w-1.5 rounded-full', pmState(p).state === 'overdue' ? 'bg-bad' : 'bg-warn')} />)}
                    </span>
                  )}
                  {hasOver && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-bad anim-blink" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3 space-y-1.5 border-t border-dashed border-line pt-3">
            <p className="text-[11.5px] font-extrabold text-ink2">{selDay ? `سررسیدهای ${formatJ(selDay)}:` : 'روی روزها کلیک کنید — نقطه‌ها سررسید PM هستند.'}</p>
            {selDay && (dayPlans.length === 0 ? <p className="text-[12px] text-ink2">سررسیدی در این روز نیست.</p> : dayPlans.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg bg-paper/80 px-2.5 py-1.5">
                <span className="text-[12px] font-bold text-ink">{p.name}</span>
                <Badge kind={pmState(p).state === 'overdue' ? 'bad' : 'warn'}>{pmState(p).state === 'overdue' ? 'عقب‌افتاده' : 'سررسید'}</Badge>
              </div>
            )))}
          </div>
        </div>

        {/* جدول برنامه‌ها */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ink">برنامه‌های PM</h2>
            {can('pm.create') && <Btn onClick={() => setFormOpen({})}><IcPlus size={16} /> برنامه جدید</Btn>}
          </div>
          {plans.length === 0 ? <Empty text="برنامه PM تعریف نشده است." /> : (
            <div className="space-y-2">
              {plans.map((p) => {
                const st = pmState(p);
                const a = db.assets.find((x) => x.id === p.equipmentId);
                return (
                  <div key={p.id} className={cx('card-hover rounded-xl border bg-card p-3.5', st.state === 'overdue' ? 'border-bad/40' : st.state === 'due' ? 'border-warn/40' : 'border-line')}>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white', st.state === 'overdue' ? 'bg-bad' : st.state === 'due' ? 'bg-warn' : 'bg-teal')}>
                        <IcCal size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-extrabold text-ink">{p.name} <span className="font-mono text-[11px] font-bold text-ink2">({p.code})</span></p>
                        <p className="mt-0.5 text-[11.5px] text-ink2">
                          {a?.name} — {FREQS.find((f) => f[0] === p.freq)?.[1]} — تکنسین: {db.persons.find((x) => x.id === p.technicianId)?.lastName || '—'}
                          {p.checklistId && <span className="font-bold text-teal"> + چک‌لیست {db.checklists.find((c) => c.id === p.checklistId)?.code}</span>}
                        </p>
                      </div>
                      <div className="text-left">
                        <p className="text-[11px] font-bold text-ink2">سررسید بعدی</p>
                        <p className={cx('text-[13px] font-extrabold', st.state === 'overdue' ? 'text-bad' : 'text-ink')}>{formatJ(p.nextDue)}</p>
                      </div>
                      {st.state === 'overdue' ? <Badge kind="bad">{faNum(st.days)} روز تأخیر</Badge> : st.state === 'due' ? <Badge kind="warn">{faNum(st.days)} روز مانده</Badge> : <Badge kind="ok">{faNum(st.days)} روز مانده</Badge>}
                      <div className="flex items-center gap-1">
                        {can('pm.create') && <Btn size="sm" variant="success" onClick={() => { setExecPlan(p); setExecDate(today); }}><IcWrench size={13} /> اجرا</Btn>}
                        {can('pm.edit') && <Btn size="sm" variant="outline" onClick={() => { setSchedPlan(p); setSchedDate(p.nextDue); }}>Reschedule</Btn>}
                        {can('pm.edit') && <button onClick={() => setFormOpen({ plan: p })} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3" title="ویرایش"><IcEdit size={15} /></button>}
                        {can('pm.edit') && <button onClick={() => setDelPlan(p)} className="rounded-md p-1.5 text-ink2 hover:bg-badsoft hover:text-bad" title="حذف"><IcTrash size={15} /></button>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* اجرای PM */}
      <Modal open={!!execPlan} onClose={() => setExecPlan(null)} title={`اجرای ${execPlan?.name}`} w="max-w-md"
        footer={<><Btn variant="ghost" onClick={() => setExecPlan(null)}>انصراف</Btn><Btn variant="success" onClick={() => {
          if (!execDate) { toast('bad', 'تاریخ اجرا را انتخاب کنید.'); return; }
          const wo = executePM(execPlan!.id, execDate);
          const delay = execPlan!.nextDue < execDate ? ' (با ثبت تأخیر در Audit)' : '';
          toast('ok', `WO با شماره ${wo.number} ایجاد شد و سررسید بعدی محاسبه شد${delay}.`);
          setExecPlan(null);
        }}><IcCheck size={15} /> ثبت اجرا</Btn></>}>
        <div className="space-y-3">
          <p className="rounded-lg bg-tealsoft px-3 py-2 text-[12.5px] font-semibold text-teal">سررسید برنامه‌ریزی‌شده: <b>{formatJ(execPlan?.nextDue || '')}</b></p>
          <Field label="تاریخ واقعی اجرا" hint="اگر PM دیر انجام شده، تاریخ گذشته را انتخاب کنید — تأخیر محاسبه و Audit می‌شود.">
            <DatePick value={execDate} onChange={setExecDate} />
          </Field>
        </div>
      </Modal>

      {/* Reschedule */}
      <Modal open={!!schedPlan} onClose={() => setSchedPlan(null)} title={`تغییر سررسید ${schedPlan?.code}`} w="max-w-md"
        footer={<><Btn variant="ghost" onClick={() => setSchedPlan(null)}>انصراف</Btn><Btn onClick={() => {
          if (!schedDate) { toast('bad', 'تاریخ جدید را انتخاب کنید.'); return; }
          savePMPlan({ ...schedPlan!, nextDue: schedDate }, false);
          toast('ok', `سررسید به ${formatJ(schedDate)} منتقل شد — تاریخ قبلی در Audit حفظ شد.`);
          setSchedPlan(null);
        }}>ذخیره Reschedule</Btn></>}>
        <div className="space-y-3">
          <p className="rounded-lg bg-infosoft px-3 py-2 text-[12.5px] font-semibold text-petrol3">سررسید فعلی: <b>{formatJ(schedPlan?.nextDue || '')}</b> — تاریخ اصلی حذف نمی‌شود و تغییر در Audit ثبت می‌شود.</p>
          <Field label="سررسید جدید"><DatePick value={schedDate} onChange={setSchedDate} /></Field>
        </div>
      </Modal>

      <Confirm open={!!delPlan} onClose={() => setDelPlan(null)} danger title="حذف برنامه PM"
        text={<>آیا از حذف برنامه <b>«{delPlan?.name}»</b> مطمئن هستید؟ سوابق اجراشده حفظ می‌شوند.</>}
        onYes={() => { if (delPlan) { savePMPlan({ ...delPlan, active: false }, false); toast('warn', 'برنامه غیرفعال شد.'); } }} />

      {formOpen && <PMForm initial={formOpen.plan} onClose={() => setFormOpen(null)} onSave={(p, isNew) => { savePMPlan(p, isNew); setFormOpen(null); toast('ok', isNew ? `برنامه ${p.code} تعریف شد.` : 'تغییرات ذخیره شد.'); }} />}
    </div>
  );
}

function PMForm({ initial, onClose, onSave }: { initial?: PMPlan; onClose: () => void; onSave: (p: PMPlan, isNew: boolean) => void }) {
  const { db } = useStore();
  const [f, setF] = useState<PMPlan>(initial ? { ...initial } : {
    id: uid('pm'), code: '', name: '', equipmentId: '', freq: 'monthly', interval: 1,
    startDate: todayStr(), nextDue: addMonthsJ(todayStr(), 1), durationMin: 60,
    priorityId: 'pr-3', active: true, createdAt: '', createdBy: '',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof PMPlan, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'نام برنامه الزامی است.';
    if (!f.equipmentId) e.equipmentId = 'تجهیز را انتخاب کنید.';
    if (!f.nextDue) e.nextDue = 'سررسید الزامی است.';
    setErrs(e);
    if (Object.keys(e).length) return;
    onSave(f, !initial);
  };
  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش ${initial.code}` : 'تعریف برنامه PM جدید'} w="max-w-2xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={submit}>{initial ? 'ذخیره' : 'تعریف برنامه'}</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام برنامه" required error={errs.name}><Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="مثلاً سرویس ماهانه کمپرسور" /></Field>
        <Field label="تجهیز" required error={errs.equipmentId}>
          <Select value={f.equipmentId} onChange={(e) => set('equipmentId', e.target.value)}><option value="">انتخاب کنید…</option>{db.assets.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}</Select>
        </Field>
        <Field label="تناوب (Trigger)" hint="کاملاً پویا — قابل افزودن از مدیریت سیستم">
          <Select value={f.freq} onChange={(e) => set('freq', e.target.value)}>{FREQS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</Select>
        </Field>
        <Field label={f.freq === 'hourly' ? 'هر چند ساعت کارکرد؟' : 'هر چند دوره؟'}><Input type="number" min={1} value={f.interval} onChange={(e) => set('interval', Math.max(1, +e.target.value || 1))} /></Field>
        <Field label="سررسید بعدی" required error={errs.nextDue}><DatePick value={f.nextDue} onChange={(v) => set('nextDue', v)} /></Field>
        <Field label="تاریخ شروع برنامه"><DatePick value={f.startDate} onChange={(v) => set('startDate', v)} /></Field>
        <Field label="چک‌لیست">
          <Select value={f.checklistId || ''} onChange={(e) => set('checklistId', e.target.value || undefined)}><option value="">بدون چک‌لیست</option>{db.checklists.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="تکنسین پیش‌فرض">
          <Select value={f.technicianId || ''} onChange={(e) => set('technicianId', e.target.value || undefined)}><option value="">—</option>{db.persons.filter((p) => p.active && ['technician', 'supervisor', 'contractor'].includes(p.kind)).map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</Select>
        </Field>
        <Field label="تیم">
          <Select value={f.teamId || ''} onChange={(e) => set('teamId', e.target.value || undefined)}><option value="">—</option>{db.masters.teams.filter((t) => !t.archived).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="مدت (دقیقه)"><Input type="number" value={f.durationMin} onChange={(e) => set('durationMin', +e.target.value || 0)} /></Field>
          <Field label="اولویت"><Select value={f.priorityId} onChange={(e) => set('priorityId', e.target.value)}>{db.masters.priorities.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        </div>
        <div className="sm:col-span-2"><Field label="دستورالعمل اجرا و نکات ایمنی"><TextArea value={f.instructions || ''} onChange={(e) => set('instructions', e.target.value)} placeholder="مراحل اجرا، نکات LOTO، ابزار موردنیاز…" /></Field></div>
      </div>
    </Modal>
  );
}
