/* مدیریت سیستم: Master Data پویا، اشخاص، کاربران، چک‌لیست‌ساز، شماره‌گذاری، Audit، پشتیبان‌گیری، Import */
import React, { useMemo, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import type { MasterItem, MasterKey, Person, ChecklistItem, ItemType } from '../lib/types';
import { cx, downloadCSV, faNum, uid, normalizeFa } from '../lib/utils';
import { formatJ, todayStr, parseJ } from '../lib/jalali';
import { Badge, Btn, Confirm, Empty, Field, Input, Modal, SearchInput, Select, Tbl, Td, Tr } from '../components/ui';
import { IcCheck, IcDown, IcEdit, IcPlus, IcSave, IcShield, IcTrash, IcUp, IcRefresh } from '../components/icons';

interface MDef {
  key: MasterKey; label: string; group: string;
  hasParent?: MasterKey; parentLabel?: string;
  extra?: { f: string; label: string; select?: string[]; placeholder?: string }[];
}
const DEFS: MDef[] = [
  { key: 'companies', label: 'شرکت‌ها', group: 'سازمان' },
  { key: 'sites', label: 'سایت‌ها', group: 'سازمان', hasParent: 'companies', parentLabel: 'شرکت' },
  { key: 'departments', label: 'دپارتمان‌ها', group: 'سازمان', hasParent: 'sites', parentLabel: 'سایت' },
  { key: 'units', label: 'واحدها', group: 'سازمان', hasParent: 'departments', parentLabel: 'دپارتمان' },
  { key: 'positions', label: 'سمت‌ها', group: 'منابع انسانی' },
  { key: 'skills', label: 'تخصص و مهارت‌ها', group: 'منابع انسانی' },
  { key: 'teams', label: 'گروه‌های کاری', group: 'منابع انسانی' },
  { key: 'shifts', label: 'شیفت‌ها', group: 'منابع انسانی', extra: [{ f: 'from', label: 'ساعت شروع', placeholder: '06:00' }, { f: 'to', label: 'ساعت پایان', placeholder: '14:00' }] },
  { key: 'equipmentGroups', label: 'گروه‌های تجهیزات', group: 'تجهیزات' },
  { key: 'equipmentTypes', label: 'انواع تجهیزات', group: 'تجهیزات', hasParent: 'equipmentGroups', parentLabel: 'گروه' },
  { key: 'partGroups', label: 'گروه‌های قطعات', group: 'انبار' },
  { key: 'warehouses', label: 'انبارها', group: 'انبار' },
  { key: 'failureTypes', label: 'انواع خرابی', group: 'خرابی' },
  { key: 'failureModes', label: 'حالت‌های خرابی', group: 'خرابی', hasParent: 'failureTypes', parentLabel: 'نوع خرابی' },
  { key: 'failureCauses', label: 'علل خرابی', group: 'خرابی' },
  { key: 'maintenanceTypes', label: 'انواع تعمیر', group: 'تعمیرات', extra: [{ f: 'parent', label: 'دسته اصلی', select: ['PM', 'EM', 'CM'] }] },
  { key: 'priorities', label: 'اولویت‌ها', group: 'تعمیرات', extra: [{ f: 'rank', label: 'رتبه', placeholder: '1' }, { f: 'color', label: 'رنگ', select: ['bad', 'warn', 'info', 'muted'] }] },
  { key: 'statuses', label: 'وضعیت‌ها', group: 'تعمیرات', extra: [{ f: 'kind', label: 'رنگ', select: ['ok', 'ok2', 'warn', 'bad', 'info', 'teal', 'petrol', 'muted', 'brand'] }, { f: 'scope', label: 'محدوده کاربرد', select: ['wo', 'req', 'asset'] }] },
  { key: 'contractors', label: 'پیمانکاران', group: 'سایر' },
];

export function AdminPage({ route }: { route: string }) {
  const qp = new URLSearchParams(route.split('?')[1] || '');
  const [tab, setTab] = useState(qp.get('tab') || 'master');
  const tabs = [
    ['master', 'Master Data پویا'], ['persons', 'اشخاص و پرسنل'], ['users', 'کاربران و نقش‌ها'],
    ['checklists', 'چک‌لیست‌ساز'], ['numbering', 'شماره‌گذاری'], ['audit', 'گزارش Audit'], ['system', 'پشتیبان‌گیری و سیستم'],
  ] as const;
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap gap-1 rounded-xl border border-line bg-card p-1">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={cx('rounded-lg px-3 py-1.5 text-[12.5px] font-bold transition-all', tab === id ? 'bg-petrol text-white' : 'text-ink2 hover:bg-ink/5')}>{label}</button>
        ))}
      </div>
      {tab === 'master' && <MasterDataPanel />}
      {tab === 'persons' && <PersonsPanel />}
      {tab === 'users' && <UsersPanel />}
      {tab === 'checklists' && <ChecklistsPanel />}
      {tab === 'numbering' && <NumberingPanel />}
      {tab === 'audit' && <AuditPanel />}
      {tab === 'system' && <SystemPanel />}
    </div>
  );
}

/* ═══════ Master Data ═══════ */
function MasterDataPanel() {
  const { db, saveMaster, deleteMaster, toast } = useStore();
  const [def, setDef] = useState<MDef>(DEFS[3]);
  const [form, setForm] = useState<null | { item?: MasterItem }>(null);
  const [del, setDel] = useState<MasterItem | null>(null);
  const items = db.masters[def.key].filter((m) => !m.archived);
  const parentName = (id?: string) => (def.hasParent ? db.masters[def.hasParent].find((m) => m.id === id)?.name || '—' : '');

  return (
    <div className="grid gap-4 xl:grid-cols-[240px_1fr]">
      <aside className="h-fit rounded-xl border border-line bg-card p-3 xl:sticky xl:top-20">
        {['سازمان', 'منابع انسانی', 'تجهیزات', 'انبار', 'خرابی', 'تعمیرات', 'سایر'].map((g) => (
          <div key={g} className="mb-1.5">
            <p className="px-1 py-1 text-[10.5px] font-extrabold text-ink2/70">{g}</p>
            {DEFS.filter((d) => d.group === g).map((d) => (
              <button key={d.key} onClick={() => setDef(d)}
                className={cx('mb-0.5 flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-right text-[12px] font-bold transition-all', def.key === d.key ? 'bg-brand text-white' : 'text-ink2 hover:bg-ink/5')}>
                {d.label}<span className={cx('rounded px-1.5 text-[10px]', def.key === d.key ? 'bg-white/20' : 'bg-ink/8')}>{faNum(db.masters[d.key].filter((m) => !m.archived).length)}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-ink">{def.label}</h2>
            <p className="text-[11.5px] text-ink2">بدون تغییر کد — هر مورد جدید بلافاصله در همه فرم‌ها و Dropdownها قابل انتخاب است.</p>
          </div>
          <Btn onClick={() => setForm({})}><IcPlus size={16} /> افزودن</Btn>
        </div>
        {items.length === 0 ? <Empty text="موردی تعریف نشده است." /> : (
          <Tbl head={['کد', 'نام', ...(def.hasParent ? [def.parentLabel || 'والد'] : []), ...(def.extra || []).map((e) => e.label), 'وضعیت', 'عملیات']}>
            {items.map((m) => (
              <Tr key={m.id}>
                <Td className="font-mono text-[12px] font-bold text-brand2">{m.code}</Td>
                <Td className="font-bold">{m.name}</Td>
                {def.hasParent && <Td className="text-ink2">{parentName(m.parentId)}</Td>}
                {(def.extra || []).map((e) => <Td key={e.f}>{m.extra?.[e.f] || '—'}</Td>)}
                <Td>{m.active ? <Badge kind="ok">فعال</Badge> : <Badge kind="muted">غیرفعال</Badge>}</Td>
                <Td>
                  <div className="flex gap-1">
                    <button onClick={() => setForm({ item: m })} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3" title="ویرایش"><IcEdit size={15} /></button>
                    <button onClick={() => setDel(m)} className="rounded-md p-1.5 text-ink2 hover:bg-badsoft hover:text-bad" title="حذف"><IcTrash size={15} /></button>
                  </div>
                </Td>
              </Tr>
            ))}
          </Tbl>
        )}
      </div>

      {form && <MasterForm def={def} initial={form.item} onClose={() => setForm(null)} onSave={(item, isNew) => { saveMaster(def.key, item, isNew); setForm(null); toast('ok', isNew ? `«${item.name}» ایجاد شد — هم‌اکنون در همه فرم‌ها قابل انتخاب است.` : 'تغییرات ذخیره شد.'); }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="حذف (Soft Delete)"
        text={<>آیا از حذف <b>«{del?.name}»</b> مطمئن هستید؟ رکورد به‌صورت نرم حذف می‌شود و سوابق مرتبط حفظ خواهند شد.</>}
        onYes={() => { if (del) { deleteMaster(def.key, del.id); toast('warn', 'رکورد حذف (Soft Delete) شد.'); } }} />
    </div>
  );
}

function MasterForm({ def, initial, onClose, onSave }: { def: MDef; initial?: MasterItem; onClose: () => void; onSave: (m: MasterItem, isNew: boolean) => void }) {
  const { db } = useStore();
  const [f, setF] = useState<MasterItem>(initial ? { ...initial, extra: { ...(initial.extra || {}) } } : { id: uid(def.key), code: '', name: '', extra: {}, active: true, sortOrder: 0, createdAt: '', createdBy: '' });
  const [err, setErr] = useState('');
  return (
    <Modal open onClose={onClose} title={initial ? `ویرایش ${initial.name}` : `افزودن به ${def.label}`} w="max-w-md"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={() => {
        if (!f.name.trim()) { setErr('نام الزامی است.'); return; }
        const dup = db.masters[def.key].some((m) => !m.archived && m.id !== f.id && normalizeFa(m.name) === normalizeFa(f.name));
        if (dup) { setErr('این نام قبلاً تعریف شده است (جلوگیری از Duplicate).'); return; }
        onSave({ ...f, code: f.code || `${def.key.slice(0, 2).toUpperCase()}-${String(Date.now()).slice(-5)}` }, !initial);
      }}><IcCheck size={15} /> ذخیره</Btn></>}>
      <div className="space-y-3">
        {err && <p className="rounded-lg border border-bad/25 bg-badsoft px-3 py-2 text-[12.5px] font-bold text-bad anim-fadein">{err}</p>}
        <Field label="نام" required><Input value={f.name} onChange={(e) => { setF({ ...f, name: e.target.value }); setErr(''); }} autoFocus /></Field>
        <Field label="کد" hint="خالی = تولید خودکار"><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} dir="ltr" /></Field>
        {def.hasParent && (
          <Field label={def.parentLabel || 'والد'}>
            <Select value={f.parentId || ''} onChange={(e) => setF({ ...f, parentId: e.target.value || undefined })}>
              <option value="">—</option>
              {db.masters[def.hasParent].filter((m) => !m.archived).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
        )}
        {(def.extra || []).map((e) => (
          <Field key={e.f} label={e.label}>
            {e.select ? (
              <Select value={f.extra?.[e.f] || ''} onChange={(ev) => setF({ ...f, extra: { ...f.extra, [e.f]: ev.target.value } })}>
                <option value="">—</option>{e.select.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            ) : <Input value={f.extra?.[e.f] || ''} onChange={(ev) => setF({ ...f, extra: { ...f.extra, [e.f]: ev.target.value } })} placeholder={e.placeholder} />}
          </Field>
        ))}
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="h-4 w-4 accent-[#e05a10]" />
          فعال باشد
        </label>
      </div>
    </Modal>
  );
}

/* ═══════ اشخاص ═══════ */
function PersonsPanel() {
  const { db, savePerson, deletePerson, toast, masterName } = useStore();
  const [form, setForm] = useState<null | { p?: Person }>(null);
  const [del, setDel] = useState<Person | null>(null);
  const [q, setQ] = useState('');
  const list = db.persons.filter((p) => !q || `${p.firstName} ${p.lastName}`.includes(q) || p.personnelCode.includes(q));
  const KIND: Record<Person['kind'], string> = { technician: 'تکنسین', operator: 'اپراتور', supervisor: 'سرپرست', manager: 'مدیر', planner: 'برنامه‌ریز', warehouse: 'انباردار', contractor: 'پیمانکار' };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-64"><SearchInput value={q} onChange={setQ} placeholder="نام یا کد پرسنلی…" /></div>
        <div className="flex-1" />
        <Btn onClick={() => setForm({})}><IcPlus size={16} /> شخص جدید</Btn>
      </div>
      <Tbl head={['کد پرسنلی', 'نام و نام خانوادگی', 'سمت', 'واحد', 'تخصص', 'گروه', 'شیفت', 'نوع', 'مهارت‌ها', 'وضعیت', 'عملیات']}>
        {list.map((p) => (
          <Tr key={p.id}>
            <Td className="font-mono text-[12px] font-bold text-brand2">{p.personnelCode}</Td>
            <Td className="font-extrabold">{p.firstName} {p.lastName}</Td>
            <Td>{masterName('positions', p.positionId)}</Td>
            <Td>{masterName('units', p.unitId)}</Td>
            <Td>{masterName('skills', p.specialtyId)}</Td>
            <Td>{masterName('teams', p.teamId)}</Td>
            <Td>{masterName('shifts', p.shiftId)}</Td>
            <Td><Badge kind={p.kind === 'contractor' ? 'info' : 'petrol'}>{KIND[p.kind]}</Badge></Td>
            <Td><div className="flex max-w-40 flex-wrap gap-1">{p.skillIds.slice(0, 2).map((s) => <Badge key={s} kind="teal">{masterName('skills', s)}</Badge>)}{p.skillIds.length > 2 && <span className="text-[10.5px] text-ink2">+{faNum(p.skillIds.length - 2)}</span>}</div></Td>
            <Td>{p.active ? <Badge kind="ok">فعال</Badge> : <Badge kind="muted">غیرفعال</Badge>}</Td>
            <Td>
              <div className="flex gap-1">
                <button onClick={() => setForm({ p })} className="rounded-md p-1.5 text-ink2 hover:bg-infosoft hover:text-petrol3"><IcEdit size={15} /></button>
                <button onClick={() => setDel(p)} className="rounded-md p-1.5 text-ink2 hover:bg-badsoft hover:text-bad"><IcTrash size={15} /></button>
              </div>
            </Td>
          </Tr>
        ))}
      </Tbl>
      {form && <PersonForm initial={form.p} onClose={() => setForm(null)} onSave={(p, isNew) => { savePerson(p, isNew); setForm(null); toast('ok', isNew ? `${p.firstName} ${p.lastName} ثبت شد — هم‌اکنون در تخصیص WO، PM و گزارش‌ها قابل انتخاب است.` : 'تغییرات ذخیره شد.'); }} />}
      <Confirm open={!!del} onClose={() => setDel(null)} danger title="غیرفعال‌سازی شخص"
        text={<>«{del?.firstName} {del?.lastName}» غیرفعال شود؟ سوابق کاری او حفظ می‌شود.</>}
        onYes={() => { if (del) { deletePerson(del.id); toast('warn', 'شخص غیرفعال شد.'); } }} />
    </div>
  );
}

function PersonForm({ initial, onClose, onSave }: { initial?: Person; onClose: () => void; onSave: (p: Person, isNew: boolean) => void }) {
  const { db } = useStore();
  const [f, setF] = useState<Person>(initial ? { ...initial } : { id: uid('p'), code: `P-${String(Date.now()).slice(-4)}`, firstName: '', lastName: '', personnelCode: String(Math.floor(1000 + Math.random() * 9000)), kind: 'technician', active: true, skillIds: [], createdAt: '', createdBy: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const set = (k: keyof Person, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const sel = (k: MasterKey) => db.masters[k].filter((m) => !m.archived);
  return (
    <Modal open onClose={onClose} title={initial ? 'ویرایش شخص' : 'ثبت شخص جدید'} w="max-w-2xl"
      footer={<><Btn variant="ghost" onClick={onClose}>انصراف</Btn><Btn onClick={() => {
        const e: Record<string, string> = {};
        if (!f.firstName.trim()) e.firstName = 'نام الزامی است.';
        if (!f.lastName.trim()) e.lastName = 'نام خانوادگی الزامی است.';
        setErrs(e);
        if (Object.keys(e).length) return;
        onSave(f, !initial);
      }}><IcCheck size={15} /> ذخیره</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="نام" required error={errs.firstName}><Input value={f.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
        <Field label="نام خانوادگی" required error={errs.lastName}><Input value={f.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
        <Field label="کد پرسنلی"><Input value={f.personnelCode} onChange={(e) => set('personnelCode', e.target.value)} dir="ltr" /></Field>
        <Field label="موبایل"><Input value={f.mobile || ''} onChange={(e) => set('mobile', e.target.value)} dir="ltr" /></Field>
        <Field label="واحد"><Select value={f.unitId || ''} onChange={(e) => set('unitId', e.target.value || undefined)}><option value="">—</option>{sel('units').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="سمت"><Select value={f.positionId || ''} onChange={(e) => set('positionId', e.target.value || undefined)}><option value="">—</option>{sel('positions').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="تخصص"><Select value={f.specialtyId || ''} onChange={(e) => set('specialtyId', e.target.value || undefined)}><option value="">—</option>{sel('skills').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="گروه کاری"><Select value={f.teamId || ''} onChange={(e) => set('teamId', e.target.value || undefined)}><option value="">—</option>{sel('teams').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="شیفت"><Select value={f.shiftId || ''} onChange={(e) => set('shiftId', e.target.value || undefined)}><option value="">—</option>{sel('shifts').map((m) => <option key={m.id} value={m.id}>{m.name} ({m.extra?.from}–{m.extra?.to})</option>)}</Select></Field>
        <Field label="نوع نیرو">
          <Select value={f.kind} onChange={(e) => set('kind', e.target.value)}>
            <option value="technician">تکنسین</option><option value="operator">اپراتور</option><option value="supervisor">سرپرست</option>
            <option value="manager">مدیر</option><option value="planner">برنامه‌ریز/کارشناس</option><option value="warehouse">انباردار</option><option value="contractor">پیمانکار</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[12.5px] font-semibold text-ink2">مهارت‌ها (چندانتخابی)</p>
          <div className="flex flex-wrap gap-1.5">
            {sel('skills').map((s) => {
              const on = f.skillIds.includes(s.id);
              return (
                <button key={s.id} type="button" onClick={() => set('skillIds', on ? f.skillIds.filter((x) => x !== s.id) : [...f.skillIds, s.id])}
                  className={cx('rounded-lg border px-2.5 py-1 text-[11.5px] font-bold transition-all', on ? 'border-teal bg-tealsoft text-teal' : 'border-line bg-paper text-ink2 hover:border-teal/50')}>
                  {on ? '✓ ' : ''}{s.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ═══════ کاربران و نقش‌ها ═══════ */
function UsersPanel() {
  const { db, personName } = useStore();
  const PERM_MODULES = ['dashboard', 'equipment', 'wo', 'pm', 'parts', 'reports', 'admin', 'requests'];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="rounded-xl border border-line bg-card p-4">
        <h3 className="mb-3 font-display text-lg text-ink">کاربران سامانه</h3>
        <Tbl head={['نام کاربری', 'شخص', 'نقش', 'وضعیت']}>
          {db.users.map((u) => (
            <Tr key={u.id}>
              <Td className="font-mono font-extrabold text-brand2" >{u.username}</Td>
              <Td>{personName(u.personId)}</Td>
              <Td><Badge kind="petrol">{db.roles.find((r) => r.id === u.roleId)?.name}</Badge></Td>
              <Td>{u.active ? <Badge kind="ok">فعال</Badge> : <Badge kind="muted">غیرفعال</Badge>}</Td>
            </Tr>
          ))}
        </Tbl>
        <p className="mt-2 text-[11.5px] text-ink2">Person و User جدا هستند: تکنسین‌ها می‌توانند فقط Resource باشند و حساب کاربری نداشته باشند.</p>
      </div>
      <div className="rounded-xl border border-line bg-card p-4">
        <h3 className="mb-3 flex items-center gap-1.5 font-display text-lg text-ink"><IcShield size={17} className="text-brand" /> ماتریس دسترسی نقش‌ها (RBAC)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-[11.5px]">
            <thead><tr className="border-b border-line text-right"><th className="py-1.5 pl-2 font-extrabold text-ink2">ماژول</th>{db.roles.map((r) => <th key={r.id} className="px-1.5 py-1.5 text-center font-extrabold text-ink2">{r.name}</th>)}</tr></thead>
            <tbody className="divide-y divide-linesoft">
              {PERM_MODULES.map((m) => (
                <tr key={m}>
                  <td className="py-1.5 pl-2 font-bold text-ink">{m}</td>
                  {db.roles.map((r) => {
                    const full = r.perms.includes('*');
                    const view = full || r.perms.includes(`${m}.view`);
                    const create = full || r.perms.includes(`${m}.create`);
                    const approve = full || r.perms.includes(`${m}.approve`) || r.perms.includes(`${m}.close`);
                    return (
                      <td key={r.id} className="px-1.5 py-1.5 text-center">
                        {!view ? <span className="text-bad">✗</span> : (
                          <span className="inline-flex gap-0.5">
                            <span title="مشاهده" className="rounded bg-oksoft px-1 font-bold text-ok">م</span>
                            {create && <span title="ایجاد/ویرایش" className="rounded bg-warnsoft px-1 font-bold text-warn">ا</span>}
                            {approve && <span title="تأیید/بستن" className="rounded bg-badsoft px-1 font-bold text-bad">ت</span>}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11.5px] leading-5 text-ink2"><b className="text-ok">م</b> = مشاهده <b className="text-warn">ا</b> = ایجاد/ویرایش <b className="text-bad">ت</b> = تأیید/بستن — دسترسی‌ها در عملیات‌ها نیز اعمال می‌شوند (تست Permission).</p>
      </div>
    </div>
  );
}

/* ═══════ چک‌لیست‌ساز ═══════ */
function ChecklistsPanel() {
  const { db, commit, audit, toast } = useStore();
  const [openCl, setOpenCl] = useState(db.checklists[0]?.id || '');
  const TYPE_LABEL: Record<ItemType, string> = { oknok: 'OK / NOK', yesno: 'بله / خیر', passfail: 'قبول / رد', numeric: 'عددی با حدود', text: 'متنی', date: 'تاریخ' };

  const addItem = (clId: string) => {
    db.checklistItems.push({ id: uid('ci'), checklistId: clId, title: 'آیتم جدید', type: 'oknok', order: db.checklistItems.filter((i) => i.checklistId === clId).length + 1, mandatory: true });
    audit('create', 'Checklist', clId, 'افزودن آیتم به چک‌لیست');
    commit();
  };
  const updItem = (it: ChecklistItem, patch: Partial<ChecklistItem>) => {
    Object.assign(it, patch);
    commit();
  };
  const delItem = (id: string) => {
    const i = db.checklistItems.findIndex((x) => x.id === id);
    if (i >= 0) db.checklistItems.splice(i, 1);
    audit('delete', 'Checklist', undefined, 'حذف آیتم چک‌لیست');
    commit();
  };
  const addCl = () => {
    const cl = { id: uid('cl'), code: `CL-${String(db.checklists.length + 1).padStart(2, '0')}`, name: 'چک‌لیست جدید', category: 'بازرسی', active: true, createdAt: todayStr(), createdBy: 'admin' };
    db.checklists.push(cl);
    audit('create', 'Checklist', cl.code, 'ایجاد چک‌لیست جدید');
    commit();
    setOpenCl(cl.id);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[12.5px] text-ink2">موتور چک‌لیست کاملاً پویا — انواع پاسخ: OK/NOK، بله/خیر، قبول/رد، عددی با حدود Min/Max/Normal/Warning، متنی و تاریخ.</p>
        <Btn onClick={addCl}><IcPlus size={15} /> چک‌لیست جدید</Btn>
      </div>
      {db.checklists.map((cl) => {
        const items = db.checklistItems.filter((i) => i.checklistId === cl.id).sort((a, b) => a.order - b.order);
        const open = openCl === cl.id;
        return (
          <div key={cl.id} className="rounded-xl border border-line bg-card">
            <button className="flex w-full items-center justify-between px-4 py-3" onClick={() => setOpenCl(open ? '' : cl.id)}>
              <span className="text-right"><span className="font-display text-base text-ink">{cl.name}</span><span className="mr-2 font-mono text-[11px] font-bold text-ink2">{cl.code} — {cl.category}</span></span>
              <span className="flex items-center gap-2"><Badge kind="teal">{faNum(items.length)} آیتم</Badge><IcDown size={15} className={cx('text-ink2 transition-transform', open && 'rotate-180')} /></span>
            </button>
            {open && (
              <div className="space-y-2 border-t border-linesoft px-4 py-3 anim-fadein">
                {items.map((it) => (
                  <div key={it.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-linesoft bg-paper/70 p-2">
                    <Input className="w-56 flex-1" value={it.title} onChange={(e) => updItem(it, { title: e.target.value })} />
                    <div className="w-36"><Select value={it.type} onChange={(e) => updItem(it, { type: e.target.value as ItemType })}>{(Object.keys(TYPE_LABEL) as ItemType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select></div>
                    {it.type === 'numeric' && (
                      <div className="flex items-center gap-1">
                        {(['min', 'max', 'normalMax', 'warnMax'] as const).map((k) => (
                          <input key={k} type="number" title={k} value={(it as never as Record<string, number>)[k] ?? ''} placeholder={k}
                            onChange={(e) => updItem(it, { [k]: e.target.value === '' ? undefined : +e.target.value } as Partial<ChecklistItem>)}
                            className="w-16 rounded-md border border-line bg-card px-1.5 py-1.5 text-[11.5px] outline-none focus:border-brand" dir="ltr" />
                        ))}
                      </div>
                    )}
                    <label className="flex items-center gap-1 text-[11.5px] font-bold text-ink2"><input type="checkbox" checked={it.mandatory} onChange={(e) => updItem(it, { mandatory: e.target.checked })} className="h-3.5 w-3.5 accent-[#e05a10]" /> الزامی</label>
                    <button onClick={() => delItem(it.id)} className="rounded p-1 text-ink2 hover:text-bad"><IcTrash size={14} /></button>
                  </div>
                ))}
                <Btn size="sm" variant="outline" onClick={() => { addItem(cl.id); toast('ok', 'آیتم جدید اضافه شد.'); }}><IcPlus size={13} /> افزودن آیتم</Btn>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ═══════ شماره‌گذاری ═══════ */
function NumberingPanel() {
  const { db, commit, audit, toast } = useStore();
  const [rules, setRules] = useState(JSON.parse(JSON.stringify(db.numbering)));
  const [test, setTest] = useState('EM');
  const jy = parseJ(todayStr())!.jy;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="rounded-xl border border-line bg-card p-4">
        <h3 className="mb-1 font-display text-lg text-ink">قواعد شماره‌گذاری اسناد</h3>
        <p className="mb-3 text-[12px] text-ink2">الگو: <span className="font-mono font-bold text-brand2">Prefix-سال شمسی-شمارنده</span> — مثال: <span className="font-mono font-bold">EM-{faNum(jy)}-000001</span></p>
        <Tbl head={['سند', 'پیشوند (Prefix)', 'طول شماره', 'نمونه']}>
          {(Object.entries(rules) as [string, { prefix: string; pad: number }][]).map(([k, r]) => (
            <Tr key={k}>
              <Td className="font-bold">{k}</Td>
              <Td><Input className="w-24" dir="ltr" value={r.prefix} onChange={(e) => setRules({ ...rules, [k]: { ...r, prefix: e.target.value } })} /></Td>
              <Td><Input className="w-16" type="number" min={3} max={8} value={r.pad} onChange={(e) => setRules({ ...rules, [k]: { ...r, pad: +e.target.value || 4 } })} /></Td>
              <Td className="font-mono text-[12px] text-ink2">{r.prefix}-{jy}-{'1'.padStart(r.pad, '0')}</Td>
            </Tr>
          ))}
        </Tbl>
        <Btn className="mt-3" onClick={() => {
          db.numbering = rules;
          audit('edit', 'Numbering', undefined, 'به‌روزرسانی قواعد شماره‌گذاری');
          commit();
          toast('ok', 'قواعد شماره‌گذاری ذخیره شد.');
        }}><IcSave size={15} /> ذخیره قواعد</Btn>
      </div>
      <div className="h-fit rounded-xl border border-line bg-card p-4">
        <h3 className="mb-2 font-display text-lg text-ink">آزمایش شماره بعدی</h3>
        <Field label="نوع سند"><Select value={test} onChange={(e) => setTest(e.target.value)}>{Object.keys(rules).map((k) => <option key={k} value={k}>{k}</option>)}</Select></Field>
        <p className="mt-3 rounded-lg bg-petrol px-4 py-3 text-center font-mono text-lg font-extrabold text-white">
          {rules[test].prefix}-{jy}-{String((db.sequences[`${test}-${jy}`] || 0) + 1).padStart(rules[test].pad, '0')}
        </p>
        <p className="mt-2 text-[11.5px] text-ink2">شماره بعدی که برای سند جدید «{test}» تولید خواهد شد.</p>
      </div>
    </div>
  );
}

/* ═══════ Audit ═══════ */
function AuditPanel() {
  const { db, toast } = useStore();
  const [q, setQ] = useState('');
  const [fAction, setFAction] = useState('');
  const actions = [...new Set(db.auditLogs.map((l) => l.action))];
  const list = db.auditLogs.filter((l) => (!fAction || l.action === fAction) && (!q || l.details?.includes(q) || l.ref?.toLowerCase().includes(q.toLowerCase()) || l.userName.includes(q)));
  const ACTION_FA: Record<string, string> = { create: 'ایجاد', edit: 'ویرایش', delete: 'حذف', status: 'تغییر وضعیت', date: 'تغییر تاریخ', approve: 'تأیید', close: 'بستن', login: 'ورود', logout: 'خروج', restore: 'بازیابی', archive: 'آرشیو', import: 'ورود داده', export: 'خروجی', stock: 'انبار' };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-64"><SearchInput value={q} onChange={setQ} placeholder="کاربر، مرجع، جزئیات…" /></div>
        <div className="w-40"><Select value={fAction} onChange={(e) => setFAction(e.target.value)}><option value="">همه عملیات‌ها</option>{actions.map((a) => <option key={a} value={a}>{ACTION_FA[a] || a}</option>)}</Select></div>
        <div className="flex-1" />
        <Btn variant="outline" size="sm" onClick={() => {
          downloadCSV('nipco-audit', ['زمان', 'کاربر', 'عملیات', 'موجودیت', 'مرجع', 'جزئیات', 'قدیم', 'جدید'],
            list.map((l) => [l.at, l.userName, ACTION_FA[l.action] || l.action, l.entity, l.ref || '', l.details || '', l.oldVal || '', l.newVal || '']));
          toast('ok', 'خروجی گزارش Audit دانلود شد.');
        }}><IcDown size={14} /> خروجی Excel</Btn>
      </div>
      <Tbl head={['زمان', 'کاربر', 'عملیات', 'موجودیت', 'مرجع', 'جزئیات', 'تغییر']}>
        {list.slice(0, 60).map((l) => (
          <Tr key={l.id}>
            <Td className="whitespace-nowrap font-mono text-[11.5px]">{l.at}</Td>
            <Td className="font-bold">{l.userName}</Td>
            <Td><Badge kind={l.action === 'delete' || l.action === 'logout' ? 'bad' : l.action === 'date' ? 'warn' : l.action === 'create' ? 'ok' : l.action === 'status' ? 'teal' : 'info'}>{ACTION_FA[l.action] || l.action}</Badge></Td>
            <Td className="text-[12px]">{l.entity}</Td>
            <Td className="font-mono text-[11.5px] text-brand2">{l.ref || '—'}</Td>
            <Td className="max-w-64 truncate text-[12px]">{l.details || '—'}</Td>
            <Td className="text-[11.5px] text-ink2">{l.oldVal && l.newVal ? <span><b className="text-bad">{l.oldVal}</b> ← <b className="text-ok">{l.newVal}</b></span> : '—'}</Td>
          </Tr>
        ))}
      </Tbl>
      {list.length === 0 && <Empty text="رویدادی مطابق فیلتر یافت نشد." />}
      <p className="text-[11.5px] text-ink2">تغییر هر تاریخ واقعی با Old/New و نام کاربر در Audit ثبت می‌شود — تاریخچه در سطح Audit غیرقابل تغییر (Immutable) است.</p>
    </div>
  );
}

/* ═══════ پشتیبان‌گیری، Restore، آرشیو، Import ═══════ */
function SystemPanel() {
  const { db, backup, restore, archiveYear, resetDemo, saveAsset, audit, commit, toast } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [year, setYear] = useState(String(parseJ(todayStr())!.jy - 1));
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<null | string>(null);
  const [csvText, setCsvText] = useState('');
  const [step, setStep] = useState(0);
  const sizeKb = Math.round(JSON.stringify(db).length / 1024);

  const parsedRows = useMemo(() => {
    if (!csvText.trim()) return [];
    return csvText.trim().split('\n').slice(1).map((line) => {
      const [code, name, group, type, unit, crit] = line.split(',').map((s) => normalizeFa(s.trim()));
      const g = db.masters.equipmentGroups.find((m) => m.name === group);
      const t = db.masters.equipmentTypes.find((m) => m.name === type);
      const u = db.masters.units.find((m) => m.name === unit);
      const errors: string[] = [];
      if (!name) errors.push('نام خالی است');
      if (group && !g) errors.push(`گروه «${group}» یافت نشد`);
      if (type && !t) errors.push(`نوع «${type}» یافت نشد`);
      if (unit && !u) errors.push(`واحد «${unit}» یافت نشد`);
      return { code, name, group, type, unit, crit, g, t, u, errors };
    });
  }, [csvText, db]);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="space-y-4">
        <div className="rounded-xl border border-line bg-card p-4">
          <h3 className="font-display text-lg text-ink">پشتیبان‌گیری و بازیابی</h3>
          <p className="mb-3 text-[12px] text-ink2">اندازه فعلی دیتابیس: <b>{faNum(sizeKb)} کیلوبایت</b> — شامل {faNum(db.workOrders.length)} دستور کار، {faNum(db.assets.length)} تجهیز و {faNum(db.auditLogs.length)} رویداد Audit.</p>
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => { backup(); toast('ok', 'فایل پشتیبان کامل (دیتابیس + پیکربندی) دانلود شد.'); }}><IcDown size={15} /> پشتیبان‌گیری کامل</Btn>
            <Btn variant="dark" onClick={() => fileRef.current?.click()}><IcUp size={15} /> بازیابی (Restore)</Btn>
            <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((txt) => setConfirmRestore(txt));
              e.target.value = '';
            }} />
          </div>
          <div className="mt-4 border-t border-dashed border-line pt-3">
            <p className="mb-2 text-[12.5px] font-extrabold text-ink">آرشیو سالانه — داده‌های سال‌های قبل قابل جستجو و گزارش‌گیری باقی می‌مانند</p>
            <div className="flex items-end gap-2">
              <div className="w-28"><Field label="سال شمسی"><Input value={year} onChange={(e) => setYear(e.target.value)} dir="ltr" /></Field></div>
              <Btn variant="outline" onClick={() => {
                const jy = parseInt(year.replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))), 10);
                if (isNaN(jy)) { toast('bad', 'سال معتبر نیست.'); return; }
                const n = archiveYear(jy);
                toast(n ? 'ok' : 'warn', n ? `${faNum(n)} دستور کار سال ${faNum(jy)} آرشیو شد.` : 'رکوردی برای آرشیو در این سال یافت نشد.');
              }}>آرشیو سال</Btn>
            </div>
          </div>
          <div className="mt-4 border-t border-dashed border-line pt-3">
            <Btn variant="danger" size="sm" onClick={() => setConfirmReset(true)}><IcRefresh size={14} /> بازنشانی داده‌های نمونه</Btn>
            <p className="mt-1.5 text-[11px] text-ink2">دیتابیس به حالت اولیه نسخه نمایشی برمی‌گردد.</p>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-card p-4">
          <h3 className="mb-1 font-display text-lg text-ink">سلامت سامانه (Health)</h3>
          <div className="grid grid-cols-2 gap-2 text-[12px]">
            {[['پایگاه داده (LocalStorage)', 'سالم'], ['فضای ذخیره‌سازی', `${faNum(sizeKb)} KB`], ['آخرین پشتیبان', 'در دسترس'], ['نسخه Schema', 'v1']].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-lg bg-paper px-3 py-2"><span className="font-bold text-ink2">{k}</span><Badge kind="ok">{v}</Badge></div>
            ))}
          </div>
        </div>
      </div>

      {/* Import Wizard */}
      <div className="rounded-xl border border-line bg-card p-4">
        <h3 className="font-display text-lg text-ink">ویزارد Import تجهیزات (CSV)</h3>
        <div className="mb-3 flex items-center gap-1">
          {['بارگذاری', 'پیش‌نمایش و اعتبارسنجی', 'ورود نهایی'].map((s, i) => (
            <React.Fragment key={s}>
              <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold', step >= i ? 'bg-brand text-white' : 'bg-ink/10 text-ink2')}>{faNum(i + 1)}</span>
              <span className={cx('text-[11.5px] font-bold', step >= i ? 'text-ink' : 'text-ink2')}>{s}</span>
              {i < 2 && <span className="mx-1 h-0.5 flex-1 rounded bg-line" />}
            </React.Fragment>
          ))}
        </div>
        {step === 0 && (
          <div className="space-y-2">
            <p className="rounded-lg bg-infosoft px-3 py-2 text-[11.5px] font-semibold leading-5 text-petrol3">سرفاصله‌ها: <span dir="ltr" className="font-mono">code,name,group,type,unit,criticality</span><br />نمونه: <span dir="ltr" className="font-mono">EQ-1020,پرس ۲۰۰۰ تن,ماشین‌آلات تولید,پرس هیدرولیک,واحد پرس‌کاری,A</span></p>
            <textarea value={csvText} onChange={(e) => setCsvText(e.target.value)} rows={5} dir="ltr"
              placeholder={'code,name,group,type,unit,criticality\nEQ-1020,پرس ۲۰۰۰ تن,ماشین‌آلات تولید,پرس هیدرولیک,واحد پرس‌کاری,A'}
              className="w-full rounded-lg border border-line bg-paper px-3 py-2 font-mono text-[11.5px] outline-none focus:border-brand" />
            <Btn size="sm" disabled={!csvText.includes(',')} onClick={() => setStep(1)}>مرحله بعد — اعتبارسنجی</Btn>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-2">
            <p className="text-[12px] font-bold text-ink">{faNum(parsedRows.length)} ردیف — {faNum(parsedRows.filter((r) => r.errors.length).length)} خطا</p>
            <div className="max-h-52 space-y-1.5 overflow-y-auto">
              {parsedRows.map((r, i) => (
                <div key={i} className={cx('rounded-lg border px-3 py-2 text-[11.5px]', r.errors.length ? 'border-bad/30 bg-badsoft/50' : 'border-ok/30 bg-oksoft/50')}>
                  <p className="font-extrabold text-ink">ردیف {faNum(i + 1)}: {r.name || '—'} ({r.code || 'بدون کد'})</p>
                  {r.errors.length ? <p className="mt-0.5 font-bold text-bad">✗ {r.errors.join(' — ')}</p> : <p className="mt-0.5 font-bold text-ok">✓ معتبر — آماده ورود</p>}
                </div>
              ))}
            </div>
            <div className="flex gap-2"><Btn size="sm" variant="ghost" onClick={() => setStep(0)}>قبلی</Btn>
              <Btn size="sm" disabled={!parsedRows.some((r) => !r.errors.length)} onClick={() => {
                const valid = parsedRows.filter((r) => !r.errors.length);
                valid.forEach((r) => {
                  saveAsset({ id: uid('a'), code: r.code || '', name: r.name, groupId: r.g!.id, typeId: r.t?.id || db.masters.equipmentTypes[0].id, unitId: r.u?.id || db.masters.units[0].id, criticality: (['A', 'B', 'C'].includes(r.crit) ? r.crit : 'B') as 'A' | 'B' | 'C', statusId: 'eq-op', meterEnabled: false, createdAt: '', createdBy: '' }, true);
                });
                audit('import', 'Asset', undefined, `ورود ${faNum(valid.length)} تجهیز از CSV`);
                commit();
                setStep(2);
                toast('ok', `${faNum(valid.length)} تجهیز با موفقیت وارد شد.`);
              }}>ورود ردیف‌های معتبر</Btn></div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-2">
            {parsedRows.filter((r) => !r.errors.length).map((r, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-oksoft/60 px-3 py-2 text-[12px]">
                <span className="font-bold text-ink">{r.name}</span><Badge kind="ok">وارد شد ✓</Badge>
              </div>
            ))}
            <Btn size="sm" variant="ghost" onClick={() => { setStep(0); setCsvText(''); }}>Import جدید</Btn>
          </div>
        )}
      </div>

      <Confirm open={confirmReset} onClose={() => setConfirmReset(false)} danger title="بازنشانی دیتابیس"
        text="تمام داده‌های واردشده پاک و داده‌های نمونه اولیه بارگذاری می‌شود. ابتدا پشتیبان بگیرید. ادامه می‌دهید؟"
        onYes={() => { resetDemo(); toast('ok', 'دیتابیس به حالت نمونه اولیه بازگشت.'); }} />
      <Confirm open={!!confirmRestore} onClose={() => setConfirmRestore(null)} title="بازیابی دیتابیس (Restore)"
        text={<>قبل از Restore، از دیتابیس فعلی پشتیبان گرفته می‌شود (Audit). آیا فایل انتخابی جایگزین دیتابیس فعلی شود؟</>}
        onYes={() => {
          if (confirmRestore) {
            backup();
            const err = restore(confirmRestore);
            toast(err ? 'bad' : 'ok', err || 'دیتابیس با موفقیت بازیابی شد.');
          }
        }} />
    </div>
  );
}
