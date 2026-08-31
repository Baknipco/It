/* ماژول دستور کار — هسته سامانه: WO / EM / CM / PM / درخواست */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, statusMeta, priorityMeta, woCost, WO_OPEN, visibleAssets } from '../lib/store';
import type { WorkOrder, PartUsage, WOType, MaintenanceRequest } from '../lib/types';
import { cx, faNum, faMoney, faMoneyShort, fmtMinutes, minutesBetween, uid } from '../lib/utils';
import { formatJ, todayStr, parseJ } from '../lib/jalali';
import { Badge, Btn, Confirm, DatePick, Drawer, Empty, Field, Input, Modal, Pager, SearchInput, Select, Tbl, Td, TextArea, Tr } from '../components/ui';
import { IcCheck, IcClock, IcEdit, IcPlus, IcWrench, IcX, IcZap, IcTrash, IcArrow } from '../components/icons';

const PAGE = 12;
const TYPE_LABEL: Record<WOType, string> = { PM: 'پیشگیرانه PM', EM: 'اضطراری EM', CM: 'اصلاحی CM', REQ: 'درخواست' };
const TYPE_KIND: Record<WOType, string> = { PM: 'teal', EM: 'bad', CM: 'warn', REQ: 'info' };

export function WorkOrdersPage({ route }: { route: string }) {
  const { db, can, changeWOStatus, convertRequest, toast, masterName, personName, addRequest, deletePerson } = useStore();
  void deletePerson;
  const query = route.split('?')[1] || '';
  const qp = new URLSearchParams(query);
  const [tab, setTab] = useState<string>(qp.get('tab') || 'all');
  const [q, setQ] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fPri, setFPri] = useState('');
  const [fUnit, setFUnit] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [selId, setSelId] = useState<string | null>(qp.get('open'));
  const [formOpen, setFormOpen] = useState<null | { isNew: boolean; wo?: WorkOrder; presetType?: WOType; presetEq?: string }>(
    qp.get('new') ? { isNew: true, presetType: qp.get('new') as WOType, presetEq: qp.get('eq') || '' } : null,
  );
  const [reqOpen, setReqOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<WorkOrder | null>(null);

  useEffect(() => {
    if (qp.get('open')) setSelId(qp.get('open'));
    if (qp.get('new')) setFormOpen({ isNew: true, presetType: qp.get('new') as WOType, presetEq: qp.get('eq') || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const typeFilter = tab === 'all' ? null : tab;
    return db.workOrders
      .filter((w) => w.type !== 'REQ')
      .filter((w) => !typeFilter || w.type === typeFilter)
      .filter((w) => !fStatus || w.statusId === fStatus)
      .filter((w) => !fPri || w.priorityId === fPri)
      .filter((w) => !fUnit || w.unitId === fUnit)
      .filter((w) => !from || w.actualDate >= from)
      .filter((w) => !to || w.actualDate <= to)
      .filter((w) => !s || w.number.toLowerCase().includes(s) || w.description.toLowerCase().includes(s))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [db, tab, q, fStatus, fPri, fUnit, from, to]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const rows = list.slice((page - 1) * PAGE, page * PAGE);
  const sel = db.workOrders.find((w) => w.id === selId);

  const counts = useMemo(() => ({
    all: db.workOrders.filter((w) => w.type !== 'REQ').length,
    EM: db.workOrders.filter((w) => w.type === 'EM').length,
    CM: db.workOrders.filter((w) => w.type === 'CM').length,
    PM: db.workOrders.filter((w) => w.type === 'PM').length,
    req: db.requests.length,
  }), [db]);

  const close = () => { setSelId(null); if (location.hash.includes('?')) location.hash = '#/workorders'; };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-card p-1">
        {[['all', 'همه', counts.all], ['EM', 'اضطراری EM', counts.EM], ['CM', 'اصلاحی CM', counts.CM], ['PM', 'پیشگیرانه PM', counts.PM], ['req', 'درخواست‌های تعمیر', counts.req]].map(([id, label, c]) => (
          <button key={id as string} onClick={() => { setTab(id as string); setPage(1); }}
            className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition-all', tab === id ? 'bg-petrol text-white' : 'text-ink2 hover:bg-ink/5')}>
            {label}<span className={cx('rounded px-1.5 text-[10.5px]', tab === id ? 'bg-white/15' : 'bg-ink/8')}>{faNum(c as number)}</span>
          </button>
        ))}
        <div className="flex-1" />
        {tab === 'req'
          ? (can('requests.create') && <Btn size="sm" onClick={() => setReqOpen(true)}><IcPlus size={15} /> درخواست جدید</Btn>)
          : (can('wo.create') && <Btn size="sm" onClick={() => setFormOpen({ isNew: true })}><IcPlus size={15} /> دستور کار جدید</Btn>)}
      </div>

      {tab === 'req' ? (
        <RequestsPanel onConvert={(id) => { const no = convertRequest(id); toast('ok', `درخواست به دستور کار ${no} تبدیل شد.`); }} onNew={() => setReqOpen(true)} />
      ) : (
        <>
          <div className="no-print flex flex-wrap items-center gap-2">
            <div className="w-56"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="شماره یا شرح…" /></div>
            <div className="w-36"><Select value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">همه وضعیت‌ها</option>{db.masters.statuses.filter((s) => s.extra?.scope === 'wo' && !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div className="w-32"><Select value={fPri} onChange={(e) => setFPri(e.target.value)}><option value="">همه اولویت‌ها</option>{db.masters.priorities.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div className="w-36"><Select value={fUnit} onChange={(e) => setFUnit(e.target.value)}><option value="">همه واحدها</option>{db.masters.units.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
            <div className="w-36"><DatePick value={from} onChange={setFrom} placeholder="از تاریخ…" /></div>
            <div className="w-36"><DatePick value={to} onChange={setTo} placeholder="تا تاریخ…" /></div>
            {(fStatus || fPri || fUnit || from || to || q) && <Btn size="sm" variant="ghost" onClick={() => { setQ(''); setFStatus(''); setFPri(''); setFUnit(''); setFrom(''); setTo(''); }}><IcX size={13} /> پاک کردن فیلترها</Btn>}
          </div>

          {rows.length === 0 ? <Empty text="در این بازه زمانی موردی برای نمایش وجود ندارد." sub="فیلترها را تغییر دهید یا دستور کار جدید ثبت کنید." /> : (
            <>
              <Tbl head={['شماره', 'نوع', 'تجهیز', 'تاریخ واقعی', 'برنامه', 'اولویت', 'وضعیت', 'تکنسین', 'هزینه', '']}>
                {rows.map((w) => {
                  const st = statusMeta(db, w.statusId);
                  const pr = priorityMeta(db, w.priorityId);
                  const cost = woCost(w).total;
                  return (
                    <Tr key={w.id} onClick={() => setSelId(w.id)}>
                      <Td className="font-mono text-[12px] font-extrabold text-brand2">{w.number}{w.archived && <Badge kind="muted" className="mr-1">آرشیو</Badge>}</Td>
                      <Td><Badge kind={TYPE_KIND[w.type]}>{TYPE_LABEL[w.type]}</Badge></Td>
                      <Td><p className="max-w-44 truncate font-bold text-ink">{db.assets.find((a) => a.id === w.equipmentId)?.name || '—'}</p></Td>
                      <Td className="whitespace-nowrap font-semibold">{formatJ(w.actualDate)}</Td>
                      <Td className="whitespace-nowrap text-ink2">{formatJ(w.plannedDate)}{w.type === 'PM' && w.actualDate > w.plannedDate && ['st-comp', 'st-close'].includes(w.statusId) && <Badge kind="warn" className="mr-1">تأخیر</Badge>}</Td>
                      <Td><Badge kind={pr.color === 'muted' ? 'muted' : pr.color === 'info' ? 'info' : pr.color === 'warn' ? 'warn' : 'bad'}>{pr.name}</Badge></Td>
                      <Td><Badge kind={st.kind}>{st.name}</Badge></Td>
                      <Td className="text-[12px] font-semibold text-ink2">{personName(w.technicianId)}</Td>
                      <Td className="whitespace-nowrap text-[12px] font-bold">{cost ? faMoneyShort(cost) : '—'}</Td>
                      <Td>{can('wo.edit') && <button onClick={(e) => { e.stopPropagation(); setFormOpen({ isNew: false, wo: w }); }} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3" title="ویرایش"><IcEdit size={15} /></button>}</Td>
                    </Tr>
                  );
                })}
              </Tbl>
              <Pager page={page} pages={pages} onPage={setPage} total={list.length} />
            </>
          )}
        </>
      )}

      {sel && (
        <WODetail wo={sel} onClose={close} onEdit={() => setFormOpen({ isNew: false, wo: sel })}
          onCancel={() => setConfirmCancel(sel)} />
      )}

      {formOpen && (
        <WOForm isNew={formOpen.isNew} initial={formOpen.wo} presetType={formOpen.presetType} presetEq={formOpen.presetEq}
          onClose={() => { setFormOpen(null); if (location.hash.includes('new=')) location.hash = '#/workorders'; }} />
      )}

      {reqOpen && <RequestForm onClose={() => setReqOpen(false)} onSave={(r) => { addRequest(r, true); setReqOpen(false); toast('ok', `درخواست ${r.number || ''} ثبت شد و در گردش بررسی قرار گرفت.`); }} />}

      <Confirm open={!!confirmCancel} onClose={() => setConfirmCancel(null)} danger title="لغو دستور کار"
        text={<>آیا از لغو دستور کار <b>{confirmCancel?.number}</b> مطمئن هستید؟ این عملیات در Audit ثبت می‌شود.</>}
        onYes={() => { if (confirmCancel) { changeWOStatus(confirmCancel.id, 'st-cancel'); toast('warn', 'دستور کار لغو شد.'); } }} />
    </div>
  );
}

/* ═══════ جزئیات و گردش کار ═══════ */
function WODetail({ wo, onClose, onEdit, onCancel }: { wo: WorkOrder; onClose: () => void; onEdit: () => void; onCancel: () => void }) {
  const { db, can, changeWOStatus, masterName, personName, toast, commit, saveWorkOrder } = useStore();
  const [assignOpen, setAssignOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [whyEdit, setWhyEdit] = useState(false);
  const [whys, setWhys] = useState<string[]>(wo.whys || ['', '', '', '', '']);
  const st = statusMeta(db, wo.statusId);
  const pr = priorityMeta(db, wo.priorityId);
  const cost = woCost(wo);
  const audits = db.auditLogs.filter((l) => l.ref === wo.number).slice(0, 12);
  const asset = db.assets.find((a) => a.id === wo.equipmentId);
  const isOpen = WO_OPEN.includes(wo.statusId);

  const T = (label: string, to: string, variant: 'primary' | 'success' | 'danger' | 'dark' | 'outline', fn?: () => void) => (
    <Btn size="sm" variant={variant} onClick={() => { if (fn) fn(); else { changeWOStatus(wo.id, to); toast('ok', `وضعیت به «${statusMeta(db, to).name}» تغییر کرد.`); } }}>{label}</Btn>
  );

  return (
    <Drawer open onClose={onClose} w="max-w-3xl" title={
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="font-mono text-lg font-extrabold text-ink">{wo.number}</span>
        <Badge kind={TYPE_KIND[wo.type]}>{TYPE_LABEL[wo.type]}</Badge>
        <Badge kind={st.kind}>{st.name}</Badge>
        {wo.actualDate !== wo.createdAt.slice(0, 10) && (
          <span className="text-[10.5px] font-semibold text-ink2">ثبت در سیستم: {wo.createdAt}</span>
        )}
      </div>
    } footer={
      <div className="flex w-full flex-wrap items-center gap-1.5">
        {wo.statusId === 'st-draft' && can('wo.create') && T('ثبت نهایی', 'st-sub', 'primary')}
        {wo.statusId === 'st-sub' && can('wo.approve') && T('تأیید', 'st-app', 'success')}
        {wo.statusId === 'st-sub' && can('wo.approve') && T('رد درخواست', 'st-rej', 'danger')}
        {wo.statusId === 'st-app' && can('wo.assign') && T('تخصیص تکنسین', 'st-assign', 'primary', () => setAssignOpen(true))}
        {wo.statusId === 'st-assign' && (can('wo.start') || can('wo.edit')) && T('شروع کار', 'st-prog', 'dark')}
        {wo.statusId === 'st-prog' && (can('wo.complete') || can('wo.edit')) && T('اتمام و ثبت نتایج', 'st-comp', 'success', () => setCompleteOpen(true))}
        {['st-wpart', 'st-wprod', 'st-hold'].includes(wo.statusId) && can('wo.edit') && T('ادامه کار', 'st-prog', 'dark')}
        {wo.statusId === 'st-prog' && can('wo.edit') && T('انتظار قطعه', 'st-wpart', 'outline')}
        {wo.statusId === 'st-prog' && can('wo.edit') && T('انتظار تولید', 'st-wprod', 'outline')}
        {wo.statusId === 'st-prog' && can('wo.edit') && T('تعلیق', 'st-hold', 'outline')}
        {wo.statusId === 'st-comp' && can('wo.close') && T('بستن نهایی', 'st-close', 'dark')}
        {isOpen && wo.statusId !== 'st-draft' && can('wo.approve') && <Btn size="sm" variant="ghost" onClick={onCancel}><IcX size={13} /> لغو</Btn>}
        <div className="flex-1" />
        {can('wo.edit') && isOpen && <Btn size="sm" variant="outline" onClick={onEdit}><IcEdit size={14} /> ویرایش</Btn>}
      </div>
    }>
      <div className="space-y-4">
        {/* اطلاعات پایه */}
        <div className="rounded-xl border border-line bg-card p-4">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px] sm:grid-cols-3">
            <KV k="تجهیز" v={asset?.name || '—'} />
            <KV k="واحد" v={masterName('units', wo.unitId)} />
            <KV k="اولویت" v={pr.name} />
            <KV k="تاریخ واقعی" v={formatJ(wo.actualDate)} />
            <KV k="تاریخ برنامه" v={formatJ(wo.plannedDate)} />
            <KV k="تاریخ ثبت سیستم" v={wo.createdAt} />
            <KV k="تکنسین" v={personName(wo.technicianId)} />
            <KV k="تیم" v={masterName('teams', wo.teamId)} />
            <KV k="شیفت" v={masterName('shifts', wo.shiftId)} />
            <KV k="درخواست‌کننده" v={personName(wo.requesterId)} />
            <KV k="نوع تعمیر" v={masterName('maintenanceTypes', wo.subtypeId)} />
            <KV k="ایجادکننده" v={personName(wo.creatorId)} />
          </div>
          <div className="mt-3 border-t border-dashed border-line pt-3">
            <p className="text-[11px] font-bold text-ink2">شرح مشکل / کار</p>
            <p className="mt-1 text-[13px] leading-6 text-ink">{wo.description}</p>
          </div>
        </div>

        {/* خرابی و RCA */}
        {wo.type !== 'PM' && (
          <div className="rounded-xl border border-line bg-card p-4">
            <p className="mb-2 text-[13px] font-extrabold text-ink">اطلاعات خرابی و تحلیل ریشه‌ای (RCA)</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px] sm:grid-cols-3">
              <KV k="نوع خرابی" v={masterName('failureTypes', wo.failureTypeId)} />
              <KV k="حالت خرابی" v={masterName('failureModes', wo.failureModeId)} />
              <KV k="علت خرابی" v={masterName('failureCauses', wo.failureCauseId)} />
            </div>
            {wo.rootCause && <p className="mt-2 rounded-lg bg-badsoft/60 px-3 py-2 text-[12.5px] font-semibold text-bad">علت ریشه‌ای: {wo.rootCause}</p>}
            <div className="mt-3">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-extrabold text-ink2">تحلیل ۵ چرا</p>
                {(can('wo.edit') || can('wo.complete')) && isOpen && (
                  <Btn size="sm" variant="ghost" onClick={() => {
                    if (whyEdit) {
                      const clean = whys.map((w) => w.trim()).filter(Boolean);
                      saveWorkOrder({ ...wo, whys: clean.length ? whys : undefined }, false);
                      toast('ok', 'تحلیل ۵ چرا ذخیره شد و در Audit ثبت گردید.');
                    }
                    setWhyEdit(!whyEdit);
                  }}>{whyEdit ? 'ذخیره' : 'ویرایش'}</Btn>
                )}
              </div>
              <div className="mt-2 space-y-1.5">
                {whys.map((w, i) => whyEdit ? (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-14 shrink-0 text-[11.5px] font-extrabold text-brand2">چرای {faNum(i + 1)}</span>
                    <Input value={w} onChange={(e) => setWhys((p) => p.map((x, j) => (j === i ? e.target.value : x)))} placeholder="…" />
                  </div>
                ) : w ? (
                  <div key={i} className="flex items-center gap-2 rounded-lg bg-paper/80 px-3 py-1.5">
                    <span className="text-[11.5px] font-extrabold text-brand2">چرای {faNum(i + 1)}</span>
                    <span className="text-[12.5px] text-ink">{w}</span>
                  </div>
                ) : null)}
                {!whyEdit && !whys.filter((w) => w.trim()).length && <p className="text-[12px] text-ink2">تحلیل ۵ چرا ثبت نشده است.</p>}
              </div>
            </div>
          </div>
        )}

        {/* اجرا و توقف */}
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="mb-2 text-[13px] font-extrabold text-ink">اجرا، توقف و نتایج</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12.5px] sm:grid-cols-4">
            <KV k="شروع تعمیر" v={wo.startTime || '—'} />
            <KV k="پایان تعمیر" v={wo.endTime || '—'} />
            <KV k="مدت توقف" v={fmtMinutes(wo.downtimeMin)} />
            <KV k="تأثیر بر تولید" v={wo.lostProduction || '—'} />
          </div>
          {wo.action && <p className="mt-2 text-[12.5px]"><span className="font-extrabold text-ink2">اقدام انجام‌شده: </span><span className="text-ink">{wo.action}</span></p>}
          {wo.result && <p className="mt-1 text-[12.5px]"><span className="font-extrabold text-ink2">نتیجه: </span><span className="text-ink">{wo.result}</span></p>}
        </div>

        {/* قطعات و هزینه */}
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="mb-2 text-[13px] font-extrabold text-ink">قطعات مصرفی و هزینه</p>
          {wo.partsUsed.length > 0 && (
            <div className="mb-3 overflow-hidden rounded-lg border border-linesoft">
              <table className="w-full text-[12px]">
                <thead><tr className="bg-paper text-right text-[11px] font-extrabold text-ink2"><th className="px-3 py-1.5">قطعه</th><th className="px-3 py-1.5">تعداد</th><th className="px-3 py-1.5">هزینه</th></tr></thead>
                <tbody className="divide-y divide-linesoft">
                  {wo.partsUsed.map((pu, i) => (
                    <tr key={i}><td className="px-3 py-1.5 font-bold">{db.parts.find((p) => p.id === pu.partId)?.name || '—'}</td><td className="px-3 py-1.5">{faNum(pu.qty)}</td><td className="px-3 py-1.5">{faMoney(pu.cost)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <CostCell label="قطعات" v={cost.parts} />
            <CostCell label="نیروی انسانی" v={cost.labor} />
            <CostCell label="پیمانکار" v={cost.contractor} />
            <CostCell label="سایر" v={cost.other} />
            <CostCell label="جمع کل" v={cost.total} strong />
          </div>
        </div>

        {/* ردپای Audit این WO */}
        <div className="rounded-xl border border-line bg-card p-4">
          <p className="mb-2 text-[13px] font-extrabold text-ink">ردپای رویدادها (Audit Trail)</p>
          <div className="space-y-1">
            {audits.map((a) => (
              <div key={a.id} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-[12px] hover:bg-paper/70">
                <IcClock size={13} className="mt-0.5 shrink-0 text-brand" />
                <p className="text-ink"><b>{a.userName}</b> — {a.details}{a.oldVal && a.newVal ? <span className="text-ink2"> ({a.oldVal} ← {a.newVal})</span> : null}</p>
                <span className="mr-auto whitespace-nowrap text-[10.5px] text-ink2">{a.at}</span>
              </div>
            ))}
            {audits.length === 0 && <p className="text-[12px] text-ink2">رویدادی ثبت نشده است.</p>}
          </div>
        </div>
      </div>

      {assignOpen && <AssignModal wo={wo} onClose={() => setAssignOpen(false)} />}
      {completeOpen && <CompleteModal wo={wo} onClose={() => setCompleteOpen(false)} />}
    </Drawer>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return <div><p className="text-[11px] font-semibold text-ink2">{k}</p><p className="font-bold text-ink">{v}</p></div>;
}
function CostCell({ label, v, strong }: { label: string; v: number; strong?: boolean }) {
  return (
    <div className={cx('rounded-lg px-2.5 py-2 text-center', strong ? 'bg-petrol text-white' : 'bg-paper')}>
      <p className={cx('text-[10.5px] font-bold', strong ? 'text-white/70' : 'text-ink2')}>{label}</p>
      <p className={cx('mt-0.5 text-[11.5px] font-extrabold', strong ? 'text-white' : 'text-ink')}>{v ? faMoneyShort(v) : '—'}</p>
    </div>
  );
}

/* ═══════ تخصیص ═══════ */
function AssignModal({ wo, onClose }: { wo: WorkOrder; onClose: () => void }) {
  const { db, changeWOStatus, toast } = useStore();
  const [tech, setTech] = useState(wo.technicianId || '');
  const [team, setTeam] = useState(wo.teamId || '');
  const [date, setDate] = useState(wo.plannedDate);
  return (
    <Modal open onClose={onClose} title={`تخصیص ${wo.number}`} w="max-w-md"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={() => {
        if (!tech) { toast('bad', 'تکنسین مسئول را انتخاب کنید.'); return; }
        wo.technicianId = tech; wo.teamId = team; wo.plannedDate = date;
        changeWOStatus(wo.id, 'st-assign');
        toast('ok', 'دستور کار تخصیص یافت.');
        onClose();
      }}><IcCheck size={15} /> تخصیص</Btn></>}>
      <div className="space-y-3">
        <Field label="تکنسین مسئول" required>
          <Select value={tech} onChange={(e) => setTech(e.target.value)}>
            <option value="">انتخاب کنید…</option>
            {db.persons.filter((p) => p.active && ['technician', 'supervisor', 'contractor'].includes(p.kind)).map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName} — {db.masters.positions.find((x) => x.id === p.positionId)?.name}</option>)}
          </Select>
        </Field>
        <Field label="تیم"><Select value={team} onChange={(e) => setTeam(e.target.value)}><option value="">—</option>{db.masters.teams.filter((t) => !t.archived).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
        <Field label="تاریخ برنامه" hint="تاریخ گذشته مجاز است"><DatePick value={date} onChange={setDate} /></Field>
      </div>
    </Modal>
  );
}

/* ═══════ اتمام کار ═══════ */
function CompleteModal({ wo, onClose }: { wo: WorkOrder; onClose: () => void }) {
  const { db, completeWO, toast } = useStore();
  const [f, setF] = useState({
    startTime: wo.startTime || '08:30', endTime: wo.endTime || '', action: wo.action || '', result: wo.result || '',
    failureTypeId: wo.failureTypeId || '', failureModeId: wo.failureModeId || '', failureCauseId: wo.failureCauseId || '',
    rootCause: wo.rootCause || '', lostProduction: wo.lostProduction || '',
    laborCost: wo.laborCost || 0, contractorCost: wo.contractorCost || 0, otherCost: wo.otherCost || 0,
  });
  const [parts, setParts] = useState<PartUsage[]>(wo.partsUsed.length ? [...wo.partsUsed] : []);
  const [err, setErr] = useState('');
  const downtime = minutesBetween(f.startTime, f.endTime);

  const addPart = () => setParts((p) => [...p, { partId: db.parts[0]?.id || '', qty: 1, cost: db.parts[0]?.price || 0 }]);
  const setPart = (i: number, patch: Partial<PartUsage>) => setParts((p) => p.map((x, j) => {
    if (j !== i) return x;
    const nx = { ...x, ...patch };
    if (patch.partId || patch.qty !== undefined) {
      const part = db.parts.find((pp) => pp.id === (patch.partId || nx.partId));
      if (part) nx.cost = (patch.qty ?? nx.qty) * part.price;
    }
    return nx;
  }));

  const submit = () => {
    if (!f.endTime) { setErr('زمان پایان را وارد کنید تا مدت توقف محاسبه شود.'); return; }
    const over = parts.filter((p) => {
      const part = db.parts.find((x) => x.id === p.partId);
      return part && p.qty > part.stock;
    });
    if (over.length) { setErr(`موجودی قطعه «${db.parts.find((x) => x.id === over[0].partId)?.name}» کافی نیست.`); return; }
    completeWO(wo.id, { ...f, laborCost: +f.laborCost || 0, contractorCost: +f.contractorCost || 0, otherCost: +f.otherCost || 0, partsUsed: parts.filter((p) => p.partId && p.qty > 0), downtimeMin: downtime });
    toast('ok', `کار تکمیل شد — توقف: ${fmtMinutes(downtime)}${parts.length ? ' — قطعات از انبار کسر شد' : ''}.`);
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`اتمام کار ${wo.number}`} w="max-w-2xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn variant="success" onClick={submit}><IcCheck size={15} /> ثبت اتمام کار</Btn></>}>
      <div className="space-y-4">
        {err && <p className="rounded-lg border border-bad/25 bg-badsoft px-3 py-2 text-[12.5px] font-bold text-bad anim-fadein">{err}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="شروع (HH:MM)"><Input type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></Field>
          <Field label="پایان (HH:MM)"><Input type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></Field>
          <div className="rounded-lg bg-warnsoft px-3 py-2 text-center">
            <p className="text-[10.5px] font-bold text-warn">توقف محاسبه‌شده</p>
            <p className="font-display text-lg text-warn">{fmtMinutes(downtime)}</p>
          </div>
          <Field label="تلفات تولید"><Input value={f.lostProduction} onChange={(e) => setF({ ...f, lostProduction: e.target.value })} placeholder="مثلاً ۴۵ قطعه" /></Field>
        </div>

        {wo.type !== 'PM' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="نوع خرابی"><Select value={f.failureTypeId} onChange={(e) => setF({ ...f, failureTypeId: e.target.value })}><option value="">—</option>{db.masters.failureTypes.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label="حالت خرابی"><Select value={f.failureModeId} onChange={(e) => setF({ ...f, failureModeId: e.target.value })}><option value="">—</option>{db.masters.failureModes.filter((x) => !x.archived && (!f.failureTypeId || x.parentId === f.failureTypeId)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label="علت خرابی"><Select value={f.failureCauseId} onChange={(e) => setF({ ...f, failureCauseId: e.target.value })}><option value="">—</option>{db.masters.failureCauses.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <div className="sm:col-span-3"><Field label="علت ریشه‌ای"><Input value={f.rootCause} onChange={(e) => setF({ ...f, rootCause: e.target.value })} placeholder="مثلاً عدم روانکاری طبق برنامه" /></Field></div>
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[12.5px] font-extrabold text-ink">قطعات مصرفی (کسر از انبار با ثبت اتمام)</p>
            <Btn size="sm" variant="outline" onClick={addPart}><IcPlus size={13} /> افزودن قطعه</Btn>
          </div>
          {parts.length === 0 && <p className="rounded-lg bg-paper px-3 py-2 text-[12px] text-ink2">قطعه‌ای ثبت نشده است.</p>}
          <div className="space-y-2">
            {parts.map((p, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-linesoft bg-paper/70 p-2">
                <Select className="flex-1" value={p.partId} onChange={(e) => setPart(i, { partId: e.target.value })}>
                  {db.parts.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name} (موجودی: {faNum(x.stock)})</option>)}
                </Select>
                <Input type="number" className="w-20" value={p.qty} min={1} onChange={(e) => setPart(i, { qty: Math.max(1, +e.target.value || 1) })} />
                <span className="w-28 whitespace-nowrap text-[11.5px] font-bold text-ink2">{faMoney(p.cost)}</span>
                <button onClick={() => setParts((pp) => pp.filter((_, j) => j !== i))} className="rounded p-1 text-ink2 hover:text-bad" aria-label="حذف"><IcTrash size={15} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Field label="هزینه نیروی انسانی (ریال)"><Input type="number" value={f.laborCost || ''} onChange={(e) => setF({ ...f, laborCost: +e.target.value || 0 })} /></Field>
          <Field label="هزینه پیمانکار"><Input type="number" value={f.contractorCost || ''} onChange={(e) => setF({ ...f, contractorCost: +e.target.value || 0 })} /></Field>
          <Field label="سایر هزینه‌ها"><Input type="number" value={f.otherCost || ''} onChange={(e) => setF({ ...f, otherCost: +e.target.value || 0 })} /></Field>
        </div>

        <Field label="اقدام انجام‌شده"><TextArea value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })} placeholder="شرح کامل اقدام…" /></Field>
        <Field label="نتیجه"><Input value={f.result} onChange={(e) => setF({ ...f, result: e.target.value })} placeholder="مثلاً تجهیز به مدار بازگشت" /></Field>
      </div>
    </Modal>
  );
}

/* ═══════ فرم دستور کار (ایجاد/ویرایش + AutoSave برای پیش‌نویس) ═══════ */
function WOForm({ isNew, initial, presetType, presetEq, onClose }: { isNew: boolean; initial?: WorkOrder; presetType?: WOType; presetEq?: string; onClose: () => void }) {
  const { db, saveWorkOrder, toast, person } = useStore();
  const [f, setF] = useState<WorkOrder>(initial ? { ...initial } : {
    id: uid('wo'), number: '', type: presetType || 'CM', equipmentId: presetEq || '', unitId: db.assets.find((a) => a.id === presetEq)?.unitId || '',
    creatorId: person?.id || 'p-08', priorityId: 'pr-3', statusId: 'st-draft',
    plannedDate: todayStr(), actualDate: todayStr(), downtimeMin: 0, description: '',
    partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0, createdAt: '', createdBy: '',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState('');
  const set = (k: keyof WorkOrder, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const isDraftExisting = !isNew && initial?.statusId === 'st-draft';

  /* Auto Save برای فرم‌های پیش‌نویس */
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!isDraftExisting) return;
    const t = setTimeout(() => {
      saveWorkOrder({ ...f }, false);
      setSavedAt(`${new Date().getHours()}:${String(new Date().getMinutes()).padStart(2, '0')}:${String(new Date().getSeconds()).padStart(2, '0')}`);
    }, 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f]);

  const submit = (asDraft: boolean) => {
    const e: Record<string, string> = {};
    if (!f.equipmentId) e.equipmentId = 'تجهیز را انتخاب کنید.';
    if (!f.actualDate) e.actualDate = 'تاریخ واقعی الزامی است.';
    if (!asDraft && !f.description.trim()) e.description = 'شرح کار الزامی است.';
    setErrs(e);
    if (Object.keys(e).length) { toast('bad', 'فرم دارای خطا است — موارد قرمز را بررسی کنید.'); return; }
    const wo = { ...f, statusId: asDraft ? 'st-draft' : (f.statusId === 'st-draft' ? 'st-sub' : f.statusId) };
    saveWorkOrder(wo, isNew);
    toast('ok', asDraft ? 'پیش‌نویس ذخیره شد — اطلاعات پاک نخواهد شد.' : `${wo.type === 'EM' ? 'تعمیر اضطراری' : 'دستور کار'} با شماره ${wo.number || ''} ثبت شد. تاریخ واقعی ${formatJ(wo.actualDate)} و تاریخ ثبت سیستم جدا نگهداری شد.`);
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={isNew ? `ثبت ${TYPE_LABEL[f.type]} جدید` : `ویرایش ${f.number}`} w="max-w-3xl"
      footer={<>
        {isDraftExisting && savedAt && <span className="text-[11px] font-bold text-ok anim-fadein">✓ ذخیره خودکار: {savedAt}</span>}
        <div className="flex-1" />
        <Btn variant="ghost" onClick={onClose}>انصراف</Btn>
        <Btn variant="outline" onClick={() => submit(true)}>ذخیره پیش‌نویس</Btn>
        <Btn onClick={() => submit(false)}>{isNew ? 'ثبت و ارسال' : 'ذخیره تغییرات'}</Btn>
      </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نوع" required>
          <Select value={f.type} onChange={(e) => set('type', e.target.value)} disabled={!isNew}>
            <option value="EM">EM — تعمیر اضطراری</option><option value="CM">CM — تعمیر اصلاحی</option><option value="PM">PM — پیشگیرانه</option>
          </Select>
        </Field>
        <Field label="زیرنوع تعمیر"><Select value={f.subtypeId || ''} onChange={(e) => set('subtypeId', e.target.value)}><option value="">—</option>{db.masters.maintenanceTypes.filter((m) => !m.archived && (!f.type || m.extra?.parent === f.type)).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="تجهیز" required error={errs.equipmentId}>
          <Select value={f.equipmentId} onChange={(e) => { set('equipmentId', e.target.value); const a = db.assets.find((x) => x.id === e.target.value); if (a) set('unitId', a.unitId); }}>
            <option value="">انتخاب کنید…</option>
            {visibleAssets(db, null).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
          </Select>
        </Field>
        <Field label="واحد"><Select value={f.unitId} onChange={(e) => set('unitId', e.target.value)}><option value="">—</option>{db.masters.units.filter((u) => !u.archived).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></Field>
        <Field label="تاریخ واقعی (خرابی/انجام)" required error={errs.actualDate} hint="انتخاب تاریخ گذشته آزاد است — جدا از تاریخ ثبت سیستم نگهداری می‌شود">
          <DatePick value={f.actualDate} onChange={(v) => set('actualDate', v)} />
        </Field>
        <Field label="تاریخ برنامه"><DatePick value={f.plannedDate} onChange={(v) => set('plannedDate', v)} /></Field>
        <Field label="اولویت"><Select value={f.priorityId} onChange={(e) => set('priorityId', e.target.value)}>{db.masters.priorities.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="شیفت"><Select value={f.shiftId || ''} onChange={(e) => set('shiftId', e.target.value)}><option value="">—</option>{db.masters.shifts.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.extra?.from}–{s.extra?.to})</option>)}</Select></Field>
        {f.type !== 'PM' && (
          <>
            <Field label="نوع خرابی"><Select value={f.failureTypeId || ''} onChange={(e) => set('failureTypeId', e.target.value)}><option value="">—</option>{db.masters.failureTypes.filter((x) => !x.archived).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
            <Field label="حالت خرابی"><Select value={f.failureModeId || ''} onChange={(e) => set('failureModeId', e.target.value)}><option value="">—</option>{db.masters.failureModes.filter((x) => !x.archived && (!f.failureTypeId || x.parentId === f.failureTypeId)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
          </>
        )}
        <div className="sm:col-span-2">
          <Field label="شرح مشکل / کار" required error={errs.description}>
            <TextArea value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="شرح کامل مشکل، محل مشاهده و شرایط تجهیز…" />
          </Field>
        </div>
        <div className="sm:col-span-2 rounded-lg border border-dashed border-line bg-paper/60 px-3 py-2 text-[11.5px] leading-5 text-ink2">
          <b className="text-petrol3">یادآوری:</b> تاریخ ثبت در سیستم به‌صورت خودکار «امروز» درج می‌شود و تاریخ واقعی بدون هیچ محدودیتی (گذشته/امروز/آینده) قابل انتخاب است — این دو تاریخ مستقل از هم نگهداری می‌شوند.
        </div>
      </div>
    </Modal>
  );
}

/* ═══════ درخواست‌های تعمیر ═══════ */
function RequestsPanel({ onConvert, onNew }: { onConvert: (id: string) => void; onNew: () => void }) {
  const { db, can, addRequest, masterName, personName, changeWOStatus } = useStore();
  void changeWOStatus;
  const [confirmConv, setConfirmConv] = useState<MaintenanceRequest | null>(null);
  return (
    <div className="space-y-3">
      {db.requests.length === 0 ? <Empty text="درخواستی ثبت نشده است." sub="اپراتورها و سرپرستان می‌توانند از اینجا درخواست تعمیر ثبت کنند." /> : (
        <Tbl head={['شماره', 'تاریخ', 'درخواست‌کننده', 'تجهیز', 'شرح', 'اولویت', 'وضعیت', 'عملیات']}>
          {db.requests.map((r) => {
            const st = statusMeta(db, r.statusId);
            const pr = priorityMeta(db, r.priorityId);
            return (
              <Tr key={r.id}>
                <Td className="font-mono text-[12px] font-extrabold text-brand2">{r.number}</Td>
                <Td className="whitespace-nowrap">{formatJ(r.date)}</Td>
                <Td>{personName(r.requesterId)}</Td>
                <Td className="font-bold">{db.assets.find((a) => a.id === r.equipmentId)?.name || '—'}</Td>
                <Td><p className="max-w-56 truncate text-[12px] text-ink2">{r.description}</p>{r.photoNames.length > 0 && <span className="text-[10.5px] font-bold text-petrol3">{faNum(r.photoNames.length)} پیوست تصویری</span>}</Td>
                <Td><Badge kind={pr.color === 'muted' ? 'muted' : pr.color === 'info' ? 'info' : pr.color === 'warn' ? 'warn' : 'bad'}>{pr.name}</Badge></Td>
                <Td><Badge kind={st.kind}>{st.name}</Badge></Td>
                <Td>
                  <div className="flex items-center gap-1">
                    {r.statusId === 'st-sub' && can('wo.approve') && (
                      <Btn size="sm" variant="success" onClick={() => { addRequest({ ...r, statusId: 'st-app' }, false); }}>بررسی ✓</Btn>
                    )}
                    {(r.statusId === 'st-app') && can('wo.create') && (
                      <Btn size="sm" onClick={() => setConfirmConv(r)}><IcArrow size={13} /> تبدیل به WO</Btn>
                    )}
                    {r.woId && <a href={`#/workorders?open=${r.woId}`} className="text-[11.5px] font-bold text-brand hover:underline">مشاهده WO</a>}
                  </div>
                </Td>
              </Tr>
            );
          })}
        </Tbl>
      )}
      <Confirm open={!!confirmConv} onClose={() => setConfirmConv(null)} title="تبدیل درخواست به دستور کار"
        text={<>درخواست <b>{confirmConv?.number}</b> به یک دستور کار CM تبدیل شود؟ شماره WO جدید به درخواست لینک می‌شود.</>}
        onYes={() => { if (confirmConv) onConvert(confirmConv.id); }} />
    </div>
  );
}

function RequestForm({ onClose, onSave }: { onClose: () => void; onSave: (r: MaintenanceRequest) => void }) {
  const { db, person } = useStore();
  const [f, setF] = useState<MaintenanceRequest>({
    id: uid('rq'), number: '', date: todayStr(), requesterId: person?.id || '', unitId: '',
    equipmentId: '', description: '', priorityId: 'pr-3', statusId: 'st-sub', photoNames: [],
    createdAt: '', createdBy: '',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof MaintenanceRequest, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.equipmentId) e.equipmentId = 'تجهیز الزامی است.';
    if (!f.description.trim()) e.description = 'شرح مشکل الزامی است.';
    setErrs(e);
    if (Object.keys(e).length) return;
    onSave(f);
  };
  return (
    <Modal open onClose={onClose} title="ثبت درخواست تعمیر" w="max-w-xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={submit}><IcCheck size={15} /> ثبت درخواست</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="تاریخ" hint="گذشته مجاز است"><DatePick value={f.date} onChange={(v) => set('date', v)} /></Field>
        <Field label="اولویت"><Select value={f.priorityId} onChange={(e) => set('priorityId', e.target.value)}>{db.masters.priorities.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="تجهیز" required error={errs.equipmentId}>
          <Select value={f.equipmentId} onChange={(e) => { set('equipmentId', e.target.value); const a = db.assets.find((x) => x.id === e.target.value); if (a) set('unitId', a.unitId); }}>
            <option value="">انتخاب کنید…</option>{db.assets.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
          </Select>
        </Field>
        <Field label="محل"><Input value={f.location || ''} onChange={(e) => set('location', e.target.value)} placeholder="سالن، خط، ایستگاه…" /></Field>
        <div className="sm:col-span-2">
          <Field label="شرح مشکل" required error={errs.description}><TextArea value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="پیوست تصویر (نام فایل)" hint="در نسخه تبلت، دوربین مستقیم باز می‌شود.">
            <div className="flex gap-2">
              <Input id="photo-name" placeholder="مثلاً IMG-2240.jpg" />
              <Btn variant="outline" size="sm" onClick={() => {
                const el = document.getElementById('photo-name') as HTMLInputElement;
                if (el.value.trim()) { set('photoNames', [...f.photoNames, el.value.trim()]); el.value = ''; }
              }}><IcPlus size={13} /> افزودن</Btn>
            </div>
          </Field>
          {f.photoNames.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {f.photoNames.map((n, i) => (
                <Badge key={i} kind="info">{n}<button onClick={() => set('photoNames', f.photoNames.filter((_, j) => j !== i))} className="mr-1 text-bad">×</button></Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
