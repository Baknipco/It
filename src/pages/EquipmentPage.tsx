/* ماژول تجهیزات: فهرست، پرونده ۳۶۰، QR، تاریخچه، کنتور، اسناد */
import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { useStore, equipmentHealth, statusMeta, visibleAssets, woCost, WO_OPEN } from '../lib/store';
import type { Asset, MeterReading, MasterKey } from '../lib/types';
import { cx, faNum, faMoneyShort, fmtMinutes, uid } from '../lib/utils';
import { formatJ, todayStr } from '../lib/jalali';
import { Badge, Btn, Confirm, CritBadge, DatePick, Drawer, Empty, Field, Gauge, Input, Modal, Pager, SearchInput, Select, Tbl, Td, Tr, TextArea } from '../components/ui';
import { IcCheck, IcClipboard, IcDoc, IcDown, IcEdit, IcGear, IcPlus, IcQr, IcScan, IcTrash, IcUp, IcWrench } from '../components/icons';

const PAGE = 9;

export function EquipmentPage({ route }: { route: string }) {
  const { db, can, saveAsset, deleteAsset, toast, masterName, addMeterReading } = useStore();
  const [q, setQ] = useState('');
  const [fUnit, setFUnit] = useState('');
  const [fGroup, setFGroup] = useState('');
  const [fCrit, setFCrit] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanCode, setScanCode] = useState('');
  const [confirmDel, setConfirmDel] = useState<Asset | null>(null);

  const openId = route.includes('/') ? route.split('/')[2]?.split('?')[0] : '';
  const [selId, setSelId] = useState<string>(openId || '');
  useEffect(() => { if (openId) setSelId(openId); }, [openId]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return visibleAssets(db, null).filter((a) =>
      (!fUnit || a.unitId === fUnit) && (!fGroup || a.groupId === fGroup) && (!fCrit || a.criticality === fCrit) &&
      (!s || a.name.toLowerCase().includes(s) || a.code.toLowerCase().includes(s) || (a.serialNo || '').toLowerCase().includes(s)),
    );
  }, [db, q, fUnit, fGroup, fCrit]);

  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const rows = list.slice((page - 1) * PAGE, page * PAGE);
  const sel = db.assets.find((a) => a.id === selId);

  const doScan = () => {
    const a = db.assets.find((x) => x.code.toLowerCase() === scanCode.trim().toLowerCase() || x.serialNo?.toLowerCase() === scanCode.trim().toLowerCase());
    if (!a) { toast('bad', 'تجهیزی با این کد یافت نشد.'); return; }
    setSelId(a.id);
    setScanOpen(false);
    setScanCode('');
    toast('ok', `تجهیز «${a.name}» پیدا شد.`);
  };

  return (
    <div className="space-y-4">
      {/* نوار ابزار */}
      <div className="no-print flex flex-wrap items-center gap-2">
        <div className="w-64"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="نام، کد، سریال…" /></div>
        <div className="w-44"><Select value={fUnit} onChange={(e) => { setFUnit(e.target.value); setPage(1); }}><option value="">همه واحدها</option>{db.masters.units.filter((u) => !u.archived).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></div>
        <div className="w-44"><Select value={fGroup} onChange={(e) => { setFGroup(e.target.value); setPage(1); }}><option value="">همه گروه‌ها</option>{db.masters.equipmentGroups.filter((u) => !u.archived).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select></div>
        <div className="w-36"><Select value={fCrit} onChange={(e) => { setFCrit(e.target.value); setPage(1); }}><option value="">همه بحرانی‌ت‌ها</option><option value="A">A — بحرانی</option><option value="B">B — مهم</option><option value="C">C — عادی</option></Select></div>
        <div className="flex-1" />
        <Btn variant="dark" onClick={() => setScanOpen(true)}><IcScan size={16} /> اسکن / ورود کد</Btn>
        {can('equipment.create') && <Btn onClick={() => { setEditing(null); setFormOpen(true); }}><IcPlus size={16} /> تجهیز جدید</Btn>}
      </div>

      {rows.length === 0 ? <Empty text="تجهیزی با این فیلترها یافت نشد." sub="فیلترها را تغییر دهید یا تجهیز جدید ثبت کنید." /> : (
        <>
          <Tbl head={['کد', 'نام تجهیز', 'واحد', 'گروه', 'بحرانی‌ت', 'وضعیت', 'سلامت', 'WO باز', '']}>
            {rows.map((a) => {
              const h = equipmentHealth(db, a.id);
              const open = db.workOrders.filter((w) => w.equipmentId === a.id && !w.archived && WO_OPEN.includes(w.statusId)).length;
              const st = statusMeta(db, a.statusId);
              return (
                <Tr key={a.id} onClick={() => setSelId(a.id)}>
                  <Td className="font-mono text-[12px] font-bold text-brand2">{a.code}</Td>
                  <Td><p className="font-bold text-ink">{a.name}</p>{a.serialNo && <p className="text-[10.5px] text-ink2">S/N: {a.serialNo}</p>}</Td>
                  <Td>{masterName('units', a.unitId)}</Td>
                  <Td>{masterName('equipmentGroups', a.groupId)}</Td>
                  <Td><CritBadge c={a.criticality} /></Td>
                  <Td><Badge kind={st.kind}>{st.name}</Badge></Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-16 overflow-hidden rounded-full bg-ink/8"><div className="h-full rounded-full" style={{ width: `${h.score}%`, background: h.color }} /></div>
                      <span className="text-[11px] font-bold" style={{ color: h.color }}>{faNum(h.score)}</span>
                    </div>
                  </Td>
                  <Td>{open > 0 ? <Badge kind="warn">{faNum(open)}</Badge> : <span className="text-[11.5px] text-ink2">—</span>}</Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      {can('equipment.edit') && <button onClick={(e) => { e.stopPropagation(); setEditing(a); setFormOpen(true); }} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3" title="ویرایش"><IcEdit size={15} /></button>}
                      {can('equipment.edit') && <button onClick={(e) => { e.stopPropagation(); setConfirmDel(a); }} className="rounded-md p-1.5 text-ink2 hover:bg-badsoft hover:text-bad" title="حذف"><IcTrash size={15} /></button>}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbl>
          <Pager page={page} pages={pages} onPage={setPage} total={list.length} />
        </>
      )}

      {sel && <Asset360 asset={sel} onClose={() => { setSelId(''); if (location.hash.includes('/equipment/')) location.hash = '#/equipment'; }} addMeterReading={addMeterReading} />}

      {(formOpen) && <AssetForm initial={editing} onClose={() => setFormOpen(false)} onSave={(a, isNew) => { saveAsset(a, isNew); setFormOpen(false); toast('ok', isNew ? `تجهیز «${a.name}» با کد ${a.code} ثبت شد.` : 'تغییرات ذخیره شد.'); }} />}

      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title="اسکن کد تجهیز" w="max-w-sm"
        footer={<><Btn variant="ghost" onClick={() => setScanOpen(false)}>انصراف</Btn><Btn onClick={doScan}><IcScan size={15} /> یافتن تجهیز</Btn></>}>
        <Field label="کد تجهیز یا سریال" hint="در نسخه تبلت، دوربین بارکد مستقیماً فعال می‌شود؛ اینجا کد را وارد کنید (مثلاً EQ-1001).">
          <Input value={scanCode} onChange={(e) => setScanCode(e.target.value)} autoFocus placeholder="EQ-1001" onKeyDown={(e) => e.key === 'Enter' && doScan()} />
        </Field>
      </Modal>

      <Confirm open={!!confirmDel} onClose={() => setConfirmDel(null)} danger
        title="حذف تجهیز"
        text={<>آیا از حذف تجهیز <b>«{confirmDel?.name}»</b> مطمئن هستید؟ حذف به‌صورت Soft Delete انجام می‌شود و تاریخچه حفظ خواهد شد.</>}
        onYes={() => { if (confirmDel) { deleteAsset(confirmDel.id); toast('warn', `تجهیز «${confirmDel.name}» از رده خارج شد (Soft Delete).`); } }} />
    </div>
  );
}

/* ═══════ پرونده ۳۶۰ درجه تجهیز ═══════ */
function Asset360({ asset, onClose, addMeterReading }: { asset: Asset; onClose: () => void; addMeterReading: (r: Omit<MeterReading, 'id'>) => void }) {
  const { db, masterName, personName, can, toast } = useStore();
  const [tab, setTab] = useState<'overview' | 'history' | 'meter' | 'docs'>('overview');
  const [qrOpen, setQrOpen] = useState(false);
  const [clOpen, setClOpen] = useState(false);
  const h = equipmentHealth(db, asset.id);
  const wos = db.workOrders.filter((w) => w.equipmentId === asset.id && !w.archived).sort((a, b) => (a.actualDate < b.actualDate ? 1 : -1));
  const readings = db.meterReadings.filter((r) => r.assetId === asset.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const docs = db.attachments.filter((d) => d.assetId === asset.id);
  const totalCost = wos.reduce((s, w) => s + woCost(w).total, 0);
  const totalDown = wos.reduce((s, w) => s + w.downtimeMin, 0);
  const st = statusMeta(db, asset.statusId);

  const timeline = useMemo(() => {
    const items: { date: string; title: string; sub: string; kind: string }[] = [];
    for (const w of wos.slice(0, 40)) items.push({ date: w.actualDate, title: `${w.number} — ${w.type}`, sub: w.description, kind: w.type });
    for (const r of readings.slice(0, 15)) items.push({ date: r.date, title: `قرائت کنتور: ${faNum(r.value)} ${asset.meterUnit || ''}`, sub: `ثبت: ${personName(r.by)}`, kind: 'METER' });
    return items.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
  }, [wos, readings, asset.meterUnit, personName]);

  const [mVal, setMVal] = useState('');
  const [mDate, setMDate] = useState(todayStr());

  const TABS = [
    { id: 'overview', label: 'نمای کلی' },
    { id: 'history', label: `تاریخچه (${faNum(wos.length)})` },
    ...(asset.meterEnabled ? [{ id: 'meter', label: 'کنتور' }] : []),
    { id: 'docs', label: `اسناد (${faNum(docs.length)})` },
  ] as const;

  return (
    <Drawer open onClose={onClose} w="max-w-3xl" title={
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-petrol text-white"><IcGear size={20} /></span>
        <div>
          <p className="font-display text-xl leading-6">{asset.name}</p>
          <p className="text-[11.5px] font-mono text-ink2">{asset.code} — {asset.assetNo || asset.serialNo || ''}</p>
        </div>
        <Badge kind={st.kind} className="mr-1">{st.name}</Badge>
      </div>
    } footer={
      <>
        <Btn variant="dark" onClick={() => setQrOpen(true)}><IcQr size={16} /> نمایش QR / بارکد</Btn>
        {can('wo.create') && <Btn variant="outline" onClick={() => setClOpen(true)}><IcClipboard size={15} /> کنترل روزانه / چک‌لیست</Btn>}
        <a href={`#/workorders?new=EM&eq=${asset.id}`}><Btn variant="danger"><IcWrench size={15} /> ثبت EM برای این تجهیز</Btn></a>
        <div className="flex-1" />
        <Btn variant="ghost" onClick={onClose}>بستن</Btn>
      </>
    }>
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl border border-line bg-card p-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id as typeof tab)}
            className={cx('rounded-lg px-3.5 py-1.5 text-[12.5px] font-bold transition-all', tab === t.id ? 'bg-brand text-white' : 'text-ink2 hover:bg-ink/5')}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-line bg-card p-4">
            <Gauge score={h.score} color={h.color} label={`سلامت: ${h.level}`} />
            <div className="grid w-full grid-cols-2 gap-2 text-center">
              <div className="rounded-lg bg-paper px-2 py-1.5"><p className="text-[10.5px] text-ink2">WO کل</p><p className="font-display text-lg">{faNum(wos.length)}</p></div>
              <div className="rounded-lg bg-paper px-2 py-1.5"><p className="text-[10.5px] text-ink2">هزینه کل</p><p className="text-[11.5px] font-extrabold text-ink">{faMoneyShort(totalCost)}</p></div>
              <div className="col-span-2 rounded-lg bg-paper px-2 py-1.5"><p className="text-[10.5px] text-ink2">مجموع توقف</p><p className="text-[12px] font-extrabold text-bad">{fmtMinutes(totalDown)}</p></div>
            </div>
            <CritBadge c={asset.criticality} />
          </div>
          <div className="rounded-xl border border-line bg-card p-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
              <KV k="واحد" v={masterName('units', asset.unitId)} />
              <KV k="گروه تجهیز" v={masterName('equipmentGroups', asset.groupId)} />
              <KV k="نوع تجهیز" v={masterName('equipmentTypes', asset.typeId)} />
              <KV k="محل نصب" v={asset.location || '—'} />
              <KV k="سازنده" v={asset.manufacturer || '—'} />
              <KV k="مدل" v={asset.model || '—'} />
              <KV k="ظرفیت" v={asset.capacity || '—'} />
              <KV k="تأمین‌کننده" v={asset.supplier || '—'} />
              <KV k="تاریخ نصب" v={asset.installDate ? formatJ(asset.installDate) : '—'} />
              <KV k="تاریخ بهره‌برداری" v={asset.commissionDate ? formatJ(asset.commissionDate) : '—'} />
              <KV k="کنتور" v={asset.meterEnabled ? `${asset.meterUnit} (فعال)` : 'غیرفعال'} />
              <KV k="آخرین قرائت" v={readings[0] ? `${faNum(readings[0].value)} — ${formatJ(readings[0].date)}` : '—'} />
            </div>
            {asset.customFields && Object.keys(asset.customFields).length > 0 && (
              <>
                <p className="mb-1.5 mt-3 border-t border-dashed border-line pt-3 text-[11.5px] font-extrabold text-brand2">فیلدهای سفارشی (Custom Fields)</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">
                  {Object.entries(asset.customFields).map(([k, v]) => <KV key={k} k={k} v={v} />)}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-xl border border-line bg-card p-4">
          {timeline.length === 0 ? <Empty text="تاریخچه‌ای برای این تجهیز ثبت نشده است." /> : (
            <div className="relative space-y-3 pr-5 before:absolute before:bottom-2 before:right-[7px] before:top-2 before:w-0.5 before:bg-line">
              {timeline.map((it, i) => (
                <div key={i} className="relative anim-fadeup" style={{ animationDelay: `${Math.min(i * 30, 400)}ms` }}>
                  <span className={cx('absolute -right-5 top-1.5 h-3 w-3 rounded-full border-2 border-card',
                    it.kind === 'EM' ? 'bg-bad' : it.kind === 'CM' ? 'bg-warn' : it.kind === 'PM' ? 'bg-teal' : 'bg-petrol3')} />
                  <div className="rounded-lg border border-linesoft bg-paper/70 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12.5px] font-extrabold text-ink">{it.title}</p>
                      <span className="whitespace-nowrap text-[11px] font-bold text-ink2">{formatJ(it.date)}</span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-5 text-ink2">{it.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'meter' && (
        <div className="space-y-4">
          {can('wo.create') && (
            <div className="rounded-xl border border-line bg-card p-4">
              <p className="mb-2 text-[13px] font-extrabold text-ink">ثبت قرائت کنتور جدید ({asset.meterUnit})</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="w-36"><Field label="مقدار"><Input type="number" value={mVal} onChange={(e) => setMVal(e.target.value)} /></Field></div>
                <div className="w-44"><Field label="تاریخ قرائت" hint="گذشته مجاز است"><DatePick value={mDate} onChange={setMDate} /></Field></div>
                <Btn onClick={() => {
                  const v = parseFloat(mVal);
                  if (isNaN(v) || v < 0) { toast('bad', 'مقدار کنتور نامعتبر است.'); return; }
                  if (!mDate) { toast('bad', 'تاریخ قرائت را انتخاب کنید.'); return; }
                  addMeterReading({ assetId: asset.id, date: mDate, value: v, by: 'me' });
                  setMVal(''); toast('ok', 'قرائت کنتور ثبت شد.');
                }}><IcPlus size={15} /> ثبت قرائت</Btn>
              </div>
            </div>
          )}
          <div className="rounded-xl border border-line bg-card p-4">
            <p className="mb-2 text-[13px] font-extrabold text-ink">سابقه قرائت‌ها</p>
            <div className="space-y-1.5">
              {readings.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg bg-paper/70 px-3 py-2 text-[12.5px]">
                  <span className="font-extrabold text-ink">{faNum(r.value)} {asset.meterUnit}</span>
                  <span className="text-ink2">{formatJ(r.date)} — {personName(r.by)}</span>
                </div>
              ))}
              {readings.length === 0 && <Empty text="قرائتی ثبت نشده است." />}
            </div>
          </div>
        </div>
      )}

      {tab === 'docs' && (
        <div className="rounded-xl border border-line bg-card p-4">
          {docs.length === 0 ? <Empty text="سندی برای این تجهیز بارگذاری نشده است." /> : (
            <div className="space-y-2">
              {docs.map((d) => (
                <div key={d.id} className="flex items-center gap-3 rounded-lg border border-linesoft bg-paper/70 px-3 py-2.5">
                  <span className="rounded-lg bg-petrol/8 p-2 text-petrol"><IcDoc size={17} /></span>
                  <div className="flex-1"><p className="text-[13px] font-bold text-ink">{d.name}</p><p className="text-[11px] text-ink2">{d.kind} — {d.uploadedAt}</p></div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="شناسه تجهیز — QR / بارکد" w="max-w-xs">
        <div className="flex flex-col items-center gap-3">
          <QRView text={`${asset.code}|${asset.serialNo || ''}`} />
          <p className="font-mono text-sm font-extrabold tracking-widest text-ink">{asset.code}</p>
          <p className="text-center text-[11.5px] leading-5 text-ink2">با اسکن این کد، مستقیماً به پرونده تجهیز، کنترل روزانه، PM، EM و تاریخچه دسترسی پیدا می‌کنید.</p>
        </div>
      </Modal>

      {clOpen && <ChecklistRunModal asset={asset} onClose={() => setClOpen(false)} />}
    </Drawer>
  );
}

/* ═══════ اجرای چک‌لیست / کنترل روزانه ═══════ */
function ChecklistRunModal({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { db, addChecklistResult, toast, person } = useStore();
  const [clId, setClId] = useState(db.checklists[0]?.id || '');
  const [date, setDate] = useState(todayStr());
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const items = db.checklistItems.filter((i) => i.checklistId === clId).sort((a, b) => a.order - b.order);

  const numericState = (it: { min?: number; max?: number; normalMax?: number; warnMax?: number }, v: string) => {
    const n = parseFloat(v);
    if (v === '' || isNaN(n)) return 'empty';
    if ((it.min !== undefined && n < it.min) || (it.max !== undefined && n > it.max)) return 'bad';
    if (it.warnMax !== undefined && n > it.warnMax) return 'warn';
    return 'ok';
  };

  const submit = () => {
    const missing = items.filter((it) => it.mandatory && !answers[it.id]);
    if (missing.length) { setErr(`اقلام الزامی پاسخ‌داده‌نشده: ${missing.map((m) => m.title).join('، ')}`); return; }
    let nok = 0;
    for (const it of items) {
      const v = answers[it.id] || '';
      if (v === 'NOK' || v === 'رد') nok++;
      if (it.type === 'numeric' && numericState(it, v) === 'bad') nok++;
    }
    const woNo = addChecklistResult({
      id: '', checklistId: clId, assetId: asset.id, date, byId: person?.id || 'p-07',
      answers, nokCount: nok, createdAt: '',
    });
    if (woNo) toast('warn', `نتیجه دارای ${nok} مورد NOK است — دستور کار ${woNo} به‌صورت خودکار ایجاد شد (Business Rule).`);
    else toast('ok', 'نتیجه چک‌لیست ثبت شد — همه اقلام سالم هستند.');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={`اجرای چک‌لیست — ${asset.name}`} w="max-w-2xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn variant="success" onClick={submit}><IcCheck size={15} /> ثبت نتیجه</Btn></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="چک‌لیست"><Select value={clId} onChange={(e) => { setClId(e.target.value); setAnswers({}); }}>{db.checklists.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="تاریخ انجام" hint="گذشته مجاز است"><DatePick value={date} onChange={setDate} /></Field>
        </div>
        {err && <p className="rounded-lg border border-bad/25 bg-badsoft px-3 py-2 text-[12.5px] font-bold text-bad anim-fadein">{err}</p>}
        <div className="space-y-2">
          {items.map((it) => (
            <div key={it.id} className="rounded-lg border border-linesoft bg-paper/70 p-3">
              <p className="mb-2 text-[12.5px] font-extrabold text-ink">
                {faNum(it.order)}. {it.title}
                {it.mandatory && <span className="text-bad"> *</span>}
                {it.unit && <span className="mr-1 text-[10.5px] font-bold text-ink2">({it.unit})</span>}
              </p>
              {it.type === 'numeric' ? (
                <div className="flex items-center gap-2">
                  <Input dir="ltr" type="number" className={cx('w-32', numericState(it, answers[it.id] || '') === 'bad' && 'border-bad text-bad', numericState(it, answers[it.id] || '') === 'warn' && 'border-warn text-warn')}
                    value={answers[it.id] || ''} onChange={(e) => setAnswers({ ...answers, [it.id]: e.target.value })} placeholder="مقدار…" />
                  <span className="text-[11px] leading-4 text-ink2">
                    محدوده مجاز: {it.min !== undefined && `${faNum(it.min)} تا `}{it.max !== undefined && faNum(it.max)}
                    {it.normalMax !== undefined && <> — نرمال تا {faNum(it.normalMax)}</>}
                    {it.warnMax !== undefined && <> — هشدار از {faNum(it.warnMax)}</>}
                  </span>
                </div>
              ) : it.type === 'text' ? (
                <Input value={answers[it.id] || ''} onChange={(e) => setAnswers({ ...answers, [it.id]: e.target.value })} placeholder="توضیح…" />
              ) : it.type === 'date' ? (
                <DatePick value={answers[it.id] || ''} onChange={(v) => setAnswers({ ...answers, [it.id]: v })} />
              ) : (
                <div className="flex gap-1.5">
                  {(it.type === 'oknok' ? [['OK', 'OK'], ['NOK', 'NOK']] : it.type === 'yesno' ? [['بله', 'بله'], ['خیر', 'خیر']] : [['قبول', 'قبول'], ['رد', 'رد']]).map(([label, val]) => {
                    const on = answers[it.id] === val;
                    const isNeg = val === 'NOK' || val === 'رد';
                    return (
                      <button key={val} onClick={() => setAnswers({ ...answers, [it.id]: val })}
                        className={cx('rounded-lg border px-4 py-1.5 text-[12.5px] font-extrabold transition-all',
                          on && !isNeg && 'border-ok bg-ok text-white',
                          on && isNeg && 'border-bad bg-bad text-white',
                          !on && 'border-line bg-card text-ink2 hover:border-ink/30')}>
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
        <p className="rounded-lg bg-infosoft px-3 py-2 text-[11.5px] font-semibold leading-5 text-petrol3">
          Business Rule: اگر هر قلم NOK یا خارج از محدوده مجاز ثبت شود، سامانه به‌صورت خودکار یک دستور کار CM برای این تجهیز ایجاد می‌کند.
        </p>
      </div>
    </Modal>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div><p className="text-[11px] font-semibold text-ink2">{k}</p><p className="font-bold text-ink">{v}</p></div>
  );
}

function QRView({ text }: { text: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    QRCode.toDataURL(text, { width: 220, margin: 1, color: { dark: '#0c222b', light: '#ffffff' } }).then(setUrl).catch(() => setUrl(''));
  }, [text]);
  return url ? <img src={url} alt="QR کد تجهیز" className="rounded-xl border-4 border-petrol bg-white p-2" width={200} height={200} /> : <div className="h-[200px] w-[200px] animate-pulse rounded-xl bg-ink/8" />;
}

/* ═══════ فرم تجهیز ═══════ */
function AssetForm({ initial, onClose, onSave }: { initial: Asset | null; onClose: () => void; onSave: (a: Asset, isNew: boolean) => void }) {
  const { db } = useStore();
  const [f, setF] = useState<Asset>(initial ? { ...initial } : {
    id: uid('a'), code: '', name: '', groupId: '', typeId: '', unitId: '', criticality: 'B', statusId: 'eq-op',
    meterEnabled: false, installDate: todayStr(), createdAt: '', createdBy: '', customFields: { 'توان موتور': '' },
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof Asset, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const opts = (k: MasterKey) => db.masters[k].filter((m) => !m.archived);

  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'نام تجهیز الزامی است.';
    if (!f.groupId) e.groupId = 'گروه تجهیز را انتخاب کنید.';
    if (!f.typeId) e.typeId = 'نوع تجهیز را انتخاب کنید.';
    if (!f.unitId) e.unitId = 'واحد محل نصب را انتخاب کنید.';
    setErrs(e);
    if (Object.keys(e).length) return;
    const cf = { ...(f.customFields || {}) };
    if (!cf['توان موتور']) delete cf['توان موتور'];
    onSave({ ...f, customFields: cf }, !initial);
  };

  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش تجهیز ${initial.code}` : 'ثبت تجهیز جدید'} w="max-w-3xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={submit}>{initial ? 'ذخیره تغییرات' : 'ثبت تجهیز'}</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام تجهیز" required error={errs.name}><Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="مثلاً پرس هیدرولیک ۲۰۰۰ تن" /></Field>
        <Field label="کد تجهیز" hint="خالی بگذارید تا خودکار شماره‌گذاری شود"><Input value={f.code} onChange={(e) => set('code', e.target.value)} placeholder="EQ-1019" dir="ltr" /></Field>
        <Field label="گروه تجهیز" required error={errs.groupId}><Select value={f.groupId} onChange={(e) => set('groupId', e.target.value)}><option value="">انتخاب کنید…</option>{opts('equipmentGroups').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="نوع تجهیز" required error={errs.typeId}><Select value={f.typeId} onChange={(e) => set('typeId', e.target.value)}><option value="">انتخاب کنید…</option>{opts('equipmentTypes').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="واحد / محل سازمانی" required error={errs.unitId}><Select value={f.unitId} onChange={(e) => set('unitId', e.target.value)}><option value="">انتخاب کنید…</option>{opts('units').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="بحرانی‌ت"><Select value={f.criticality} onChange={(e) => set('criticality', e.target.value)}><option value="A">A — بحرانی</option><option value="B">B — مهم</option><option value="C">C — عادی</option></Select></Field>
        <Field label="سازنده"><Input value={f.manufacturer || ''} onChange={(e) => set('manufacturer', e.target.value)} /></Field>
        <Field label="مدل"><Input value={f.model || ''} onChange={(e) => set('model', e.target.value)} /></Field>
        <Field label="شماره سریال"><Input value={f.serialNo || ''} onChange={(e) => set('serialNo', e.target.value)} dir="ltr" /></Field>
        <Field label="شماره اموال"><Input value={f.assetNo || ''} onChange={(e) => set('assetNo', e.target.value)} dir="ltr" /></Field>
        <Field label="ظرفیت"><Input value={f.capacity || ''} onChange={(e) => set('capacity', e.target.value)} /></Field>
        <Field label="محل نصب"><Input value={f.location || ''} onChange={(e) => set('location', e.target.value)} /></Field>
        <Field label="تاریخ نصب" hint="تاریخ گذشته آزاد است"><DatePick value={f.installDate || ''} onChange={(v) => set('installDate', v)} /></Field>
        <Field label="تأمین‌کننده"><Input value={f.supplier || ''} onChange={(e) => set('supplier', e.target.value)} /></Field>
        <Field label="فیلد سفارشی: توان موتور" hint="نمونه Custom Field بدون تغییر ساختار دیتابیس"><Input value={(f.customFields || {})['توان موتور'] || ''} onChange={(e) => set('customFields', { ...(f.customFields || {}), 'توان موتور': e.target.value })} placeholder="مثلاً ۷۵ کیلووات" /></Field>
        <div className="flex items-end pb-1.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
            <input type="checkbox" checked={f.meterEnabled} onChange={(e) => set('meterEnabled', e.target.checked)} className="h-4.5 w-4.5 accent-[#e05a10]" />
            کنتور این تجهیز فعال باشد
          </label>
        </div>
        {f.meterEnabled && (
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <Field label="نوع کنتور"><Select value={f.meterType || 'hour'} onChange={(e) => set('meterType', e.target.value)}><option value="hour">ساعت کارکرد</option><option value="km">کیلومتر</option><option value="cycle">سیکل</option><option value="production">تعداد تولید</option></Select></Field>
            <Field label="واحد اندازه‌گیری"><Input value={f.meterUnit || ''} onChange={(e) => set('meterUnit', e.target.value)} placeholder="ساعت کارکرد" /></Field>
          </div>
        )}
      </div>
    </Modal>
  );
}
