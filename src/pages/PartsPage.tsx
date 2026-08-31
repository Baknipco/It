/* ماژول قطعات و انبار — موجودی فقط با تراکنش تغییر می‌کند */
import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import type { Part, StockTx, TxKind } from '../lib/types';
import { cx, downloadCSV, faMoney, faMoneyShort, faNum, uid } from '../lib/utils';
import { formatJ, todayStr } from '../lib/jalali';
import { Badge, Btn, DatePick, Empty, Field, Input, Modal, Pager, SearchInput, Select, Tbl, Td, Tabs, Tr } from '../components/ui';
import { IcBox, IcDown, IcEdit, IcFilter, IcPlus, IcRefresh, IcTruck, IcUp } from '../components/icons';

const PAGE = 10;
const TX_LABEL: Record<TxKind, string> = { receipt: 'رسید', issue: 'حواله', consume: 'مصرف در WO', reserve: 'رزرو', return: 'برگشت', adjust: 'اصلاح موجودی', transfer: 'انتقال' };
const TX_KIND: Record<TxKind, string> = { receipt: 'ok', issue: 'warn', consume: 'brand', reserve: 'info', return: 'teal', adjust: 'muted', transfer: 'petrol' };

export function PartsPage() {
  const { db, can, stockMove, savePart, toast, masterName, personName } = useStore();
  const [tab, setTab] = useState('parts');
  const [q, setQ] = useState('');
  const [fWh, setFWh] = useState('');
  const [page, setPage] = useState(1);
  const [txPart, setTxPart] = useState<Part | null>(null);
  const [formOpen, setFormOpen] = useState<null | { part?: Part }>(null);
  const [fTxKind, setFTxKind] = useState<'' | TxKind>('');

  const parts = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.parts.filter((p) => !p.archived)
      .filter((p) => !fWh || p.warehouseId === fWh)
      .filter((p) => !s || p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s) || (p.brand || '').toLowerCase().includes(s));
  }, [db, q, fWh]);

  const pages = Math.max(1, Math.ceil(parts.length / PAGE));
  const rows = parts.slice((page - 1) * PAGE, page * PAGE);
  const lowCount = db.parts.filter((p) => !p.archived && p.stock <= p.reorderPoint).length;
  const txs = db.stockTx.filter((t) => !fTxKind || t.kind === fTxKind);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <Tabs active={tab} onChange={setTab} tabs={[
          { id: 'parts', label: 'قطعات', count: parts.length },
          { id: 'tx', label: 'تراکنش‌های انبار', count: db.stockTx.length },
          { id: 'low', label: 'کم‌موجود / اتمام', count: lowCount },
        ]} />
        {can('parts.create') && tab === 'parts' && <Btn onClick={() => setFormOpen({})}><IcPlus size={16} /> قطعه جدید</Btn>}
      </div>

      {tab === 'parts' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-64"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="نام، کد، برند…" /></div>
            <div className="w-48"><Select value={fWh} onChange={(e) => setFWh(e.target.value)}><option value="">همه انبارها</option>{db.masters.warehouses.filter((w) => !w.archived).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></div>
            <div className="flex-1" />
            <Btn variant="outline" size="sm" onClick={() => {
              downloadCSV('nipco-inventory', ['کد', 'نام', 'گروه', 'انبار', 'موجودی', 'رزرو', 'قابل تخصیص', 'نقطه سفارش', 'قیمت (ریال)'],
                parts.map((p) => [p.code, p.name, masterName('partGroups', p.groupId), masterName('warehouses', p.warehouseId), p.stock, p.reserved, p.stock - p.reserved, p.reorderPoint, p.price]));
              toast('ok', 'خروجی Excel/CSV از موجودی انبار دانلود شد.');
            }}><IcDown size={14} /> خروجی Excel</Btn>
          </div>
          <Tbl head={['کد', 'نام قطعه', 'گروه', 'انبار / قفسه', 'موجودی', 'رزرو', 'قابل تخصیص', 'نقطه سفارش', 'قیمت واحد', 'عملیات']}>
            {rows.map((p) => {
              const avail = p.stock - p.reserved;
              const low = p.stock <= p.reorderPoint;
              return (
                <Tr key={p.id}>
                  <Td className="font-mono text-[12px] font-extrabold text-brand2">{p.code}</Td>
                  <Td><p className="font-bold text-ink">{p.name}</p><p className="text-[10.5px] text-ink2">{p.brand ? `${p.brand} — ` : ''}{p.mpn || ''}</p></Td>
                  <Td>{masterName('partGroups', p.groupId)}</Td>
                  <Td>{masterName('warehouses', p.warehouseId)}<span className="block text-[10.5px] text-ink2">{p.bin || ''}</span></Td>
                  <Td>
                    <span className={cx('font-extrabold', p.stock === 0 ? 'text-bad' : low ? 'text-warn' : 'text-ok')}>{faNum(p.stock)}</span>
                    <span className="text-[10.5px] text-ink2"> {p.unit}</span>
                    {low && <Badge kind={p.stock === 0 ? 'bad' : 'warn'} className="mr-1.5">{p.stock === 0 ? 'اتمام' : 'کم'}</Badge>}
                  </Td>
                  <Td>{faNum(p.reserved)}</Td>
                  <Td className="font-bold">{faNum(avail)}</Td>
                  <Td className="text-ink2">{faNum(p.reorderPoint)}</Td>
                  <Td className="whitespace-nowrap text-[12px] font-bold">{faMoneyShort(p.price)}</Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      {can('parts.stock') && <Btn size="sm" variant="outline" onClick={() => setTxPart(p)}><IcRefresh size={13} /> تراکنش</Btn>}
                      {can('parts.edit') && <button onClick={() => setFormOpen({ part: p })} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3" title="ویرایش"><IcEdit size={15} /></button>}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbl>
          <Pager page={page} pages={pages} onPage={setPage} total={parts.length} />
        </>
      )}

      {tab === 'tx' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44"><Select value={fTxKind} onChange={(e) => setFTxKind(e.target.value as '' | TxKind)}><option value="">همه انواع</option>{(Object.keys(TX_LABEL) as TxKind[]).map((k) => <option key={k} value={k}>{TX_LABEL[k]}</option>)}</Select></div>
            <div className="flex-1" />
            <Btn variant="outline" size="sm" onClick={() => {
              downloadCSV('nipco-stock-transactions', ['تاریخ', 'قطعه', 'نوع', 'تعداد', 'مرجع', 'ثبت‌کننده'],
                txs.map((t) => [t.date, db.parts.find((p) => p.id === t.partId)?.name || '', TX_LABEL[t.kind], t.qty, t.ref || '', personName(t.byId)]));
              toast('ok', 'خروجی تراکنش‌ها دانلود شد.');
            }}><IcDown size={14} /> خروجی Excel</Btn>
          </div>
          <Tbl head={['تاریخ', 'قطعه', 'نوع تراکنش', 'تعداد', 'مرجع / سند', 'ثبت‌کننده', 'یادداشت']}>
            {txs.slice(0, 40).map((t) => {
              const p = db.parts.find((x) => x.id === t.partId);
              return (
                <Tr key={t.id}>
                  <Td className="whitespace-nowrap">{formatJ(t.date)}</Td>
                  <Td className="font-bold">{p?.name || '—'}</Td>
                  <Td><Badge kind={TX_KIND[t.kind]}>{TX_LABEL[t.kind]}</Badge></Td>
                  <Td className={cx('font-extrabold', t.qty < 0 ? 'text-bad' : 'text-ok')}>{t.qty < 0 ? `−${faNum(-t.qty)}` : `+${faNum(t.qty)}`}</Td>
                  <Td className="font-mono text-[11.5px] text-ink2">{t.ref || '—'}</Td>
                  <Td>{personName(t.byId)}</Td>
                  <Td className="max-w-40 truncate text-[11.5px] text-ink2">{t.note || ''}</Td>
                </Tr>
              );
            })}
          </Tbl>
          {txs.length === 0 && <Empty text="تراکنشی با این فیلتر ثبت نشده است." />}
        </>
      )}

      {tab === 'low' && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {db.parts.filter((p) => !p.archived && p.stock <= p.reorderPoint).map((p) => (
            <div key={p.id} className={cx('card-hover rounded-xl border bg-card p-4', p.stock === 0 ? 'border-bad/40' : 'border-warn/40')}>
              <div className="flex items-start gap-3">
                <span className={cx('rounded-lg p-2.5 text-white', p.stock === 0 ? 'bg-bad' : 'bg-warn')}><IcBox size={18} /></span>
                <div className="flex-1">
                  <p className="text-[13.5px] font-extrabold text-ink">{p.name}</p>
                  <p className="text-[11px] text-ink2">{p.code} — {masterName('warehouses', p.warehouseId)}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge kind={p.stock === 0 ? 'bad' : 'warn'}>موجودی: {faNum(p.stock)} {p.unit}</Badge>
                    <span className="text-[11px] font-bold text-ink2">نقطه سفارش: {faNum(p.reorderPoint)}</span>
                  </div>
                </div>
              </div>
              {can('parts.stock') && <Btn size="sm" className="mt-3 w-full" variant="outline" onClick={() => setTxPart(p)}><IcTruck size={14} /> ثبت رسید خرید</Btn>}
            </div>
          ))}
          {lowCount === 0 && <div className="md:col-span-3"><Empty text="همه قطعات بالاتر از نقطه سفارش هستند." sub="وضعیت موجودی سالم است." /></div>}
        </div>
      )}

      {txPart && <TxModal part={txPart} onClose={() => setTxPart(null)} onDone={(tx) => {
        const err = stockMove(tx);
        if (err) { toast('bad', err); return false; }
        toast('ok', `تراکنش «${TX_LABEL[tx.kind]}» برای ${txPart.name} ثبت شد.`);
        setTxPart(null);
        return true;
      }} />}

      {formOpen && <PartForm initial={formOpen.part} onClose={() => setFormOpen(null)} onSave={(p, isNew) => { savePart(p, isNew); setFormOpen(null); toast('ok', isNew ? `قطعه ${p.code} ثبت شد.` : 'تغییرات قطعه ذخیره شد.'); }} />}
    </div>
  );
}

function TxModal({ part, onClose, onDone }: { part: Part; onClose: () => void; onDone: (tx: Omit<StockTx, 'id' | 'createdAt'>) => boolean }) {
  const { db } = useStore();
  const [kind, setKind] = useState<TxKind>('receipt');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(todayStr());
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [wh, setWh] = useState(part.warehouseId);
  const [err, setErr] = useState('');

  return (
    <Modal open onClose={onClose} title={`تراکنش انبار — ${part.name}`} w="max-w-md"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={() => {
        const qn = parseFloat(qty);
        if (kind !== 'adjust' && (isNaN(qn) || qn <= 0)) { setErr('تعداد باید بزرگ‌تر از صفر باشد.'); return; }
        if (kind === 'adjust' && (isNaN(qn) || qn < 0)) { setErr('مقدار اصلاح نامعتبر است.'); return; }
        if (!date) { setErr('تاریخ تراکنش الزامی است.'); return; }
        const ok = onDone({ partId: part.id, warehouseId: wh, kind, qty: kind === 'issue' || kind === 'consume' ? qn : qn, ref, date, byId: 'p-09', note });
        if (!ok) setErr('تراکنش ناموفق بود — موجودی کافی نیست.');
      }}><IcCheckIcon /> ثبت تراکنش</Btn></>}>
      <div className="space-y-3">
        <p className="rounded-lg bg-paper px-3 py-2 text-[12.5px]"><b>موجودی فعلی:</b> {faNum(part.stock)} {part.unit} — <b>رزرو:</b> {faNum(part.reserved)}</p>
        {err && <p className="rounded-lg border border-bad/25 bg-badsoft px-3 py-2 text-[12.5px] font-bold text-bad anim-fadein">{err}</p>}
        <Field label="نوع تراکنش">
          <Select value={kind} onChange={(e) => { setKind(e.target.value as TxKind); setErr(''); }}>
            <option value="receipt">رسید (ورود به انبار)</option>
            <option value="issue">حواله (خروج دستی)</option>
            <option value="consume">مصرف</option>
            <option value="return">برگشت به انبار</option>
            <option value="reserve">رزرو برای WO</option>
            <option value="transfer">انتقال بین انبار</option>
            <option value="adjust">اصلاح موجودی (شمارش)</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={kind === 'adjust' ? 'موجودی صحیح' : 'تعداد'}><Input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
          <Field label="تاریخ" hint="گذشته مجاز است"><DatePick value={date} onChange={setDate} /></Field>
        </div>
        {kind === 'transfer' && (
          <Field label="انبار مقصد"><Select value={wh} onChange={(e) => setWh(e.target.value)}>{db.masters.warehouses.filter((w) => !w.archived && w.id !== part.warehouseId).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>
        )}
        <Field label="مرجع / شماره سند"><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="مثلاً WO-1404-0023 یا فاکتور خرید" dir="ltr" /></Field>
        <Field label="یادداشت"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
function IcCheckIcon() {
  return <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>;
}

function PartForm({ initial, onClose, onSave }: { initial?: Part; onClose: () => void; onSave: (p: Part, isNew: boolean) => void }) {
  const { db } = useStore();
  const [f, setF] = useState<Part>(initial ? { ...initial } : {
    id: uid('pt'), code: '', name: '', groupId: '', unit: 'عدد', warehouseId: db.masters.warehouses[0]?.id || '',
    min: 2, max: 8, reorderPoint: 3, stock: 0, reserved: 0, price: 0, createdAt: '', createdBy: '',
  });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof Part, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'نام قطعه الزامی است.';
    if (!f.groupId) e.groupId = 'گروه قطعه را انتخاب کنید.';
    if (f.reorderPoint > f.max) e.reorderPoint = 'نقطه سفارش نمی‌تواند از حداکثر بیشتر باشد.';
    setErrs(e);
    if (Object.keys(e).length) return;
    onSave(f, !initial);
  };
  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش ${initial.code}` : 'ثبت قطعه جدید'} w="max-w-2xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={submit}>{initial ? 'ذخیره' : 'ثبت قطعه'}</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام قطعه" required error={errs.name}><Input value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="کد" hint="خالی = شماره‌گذاری خودکار"><Input value={f.code} onChange={(e) => set('code', e.target.value)} dir="ltr" /></Field>
        <Field label="گروه قطعه" required error={errs.groupId}><Select value={f.groupId} onChange={(e) => set('groupId', e.target.value)}><option value="">انتخاب کنید…</option>{db.masters.partGroups.filter((g) => !g.archived).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></Field>
        <Field label="انبار"><Select value={f.warehouseId} onChange={(e) => set('warehouseId', e.target.value)}>{db.masters.warehouses.filter((w) => !w.archived).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>
        <Field label="برند"><Input value={f.brand || ''} onChange={(e) => set('brand', e.target.value)} /></Field>
        <Field label="شماره فنی (MPN)"><Input value={f.mpn || ''} onChange={(e) => set('mpn', e.target.value)} dir="ltr" /></Field>
        <Field label="واحد اندازه‌گیری"><Input value={f.unit} onChange={(e) => set('unit', e.target.value)} /></Field>
        <Field label="قفسه (Bin)"><Input value={f.bin || ''} onChange={(e) => set('bin', e.target.value)} dir="ltr" /></Field>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <Field label="حداقل"><Input type="number" value={f.min} onChange={(e) => set('min', +e.target.value || 0)} /></Field>
          <Field label="نقطه سفارش" error={errs.reorderPoint}><Input type="number" value={f.reorderPoint} onChange={(e) => set('reorderPoint', +e.target.value || 0)} /></Field>
          <Field label="حداکثر"><Input type="number" value={f.max} onChange={(e) => set('max', +e.target.value || 0)} /></Field>
        </div>
        {!initial && <Field label="موجودی اولیه" hint="به‌عنوان تراکنش «رسید ابتدای دوره» ثبت می‌شود"><Input type="number" value={f.stock} onChange={(e) => set('stock', +e.target.value || 0)} /></Field>}
        <Field label="قیمت واحد (ریال)"><Input type="number" value={f.price || ''} onChange={(e) => set('price', +e.target.value || 0)} /></Field>
        <Field label="تأمین‌کننده"><Input value={f.supplier || ''} onChange={(e) => set('supplier', e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
