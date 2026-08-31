/* دیزاین‌سیستم یکپارچه نیپکو */
import React, { useEffect, useRef, useState } from 'react';
import { cx, faNum } from '../lib/utils';
import { J_MONTHS, J_WEEKDAYS, monthLength, parseJ, todayJ, todayStr, weekdayOf, jStr, formatJ, isValidJalaali } from '../lib/jalali';
import type { Toast } from '../lib/store';
import { IcCal, IcCheck, IcChevD, IcChevP, IcChevS, IcInfo, IcAlert, IcX, IcSearch } from './icons';

/* ── دکمه ─────────────────────────────────────────────── */
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'dark' | 'ghost' | 'danger' | 'success' | 'outline';
  size?: 'sm' | 'md' | 'lg';
};
export function Btn({ variant = 'primary', size = 'md', className, children, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'text-xs px-2.5 py-1.5' : size === 'lg' ? 'text-base px-5 py-2.5' : 'text-sm px-3.5 py-2',
        variant === 'primary' && 'bg-brand text-white hover:bg-brand2 shadow-sm shadow-brand/30',
        variant === 'dark' && 'bg-petrol text-white hover:bg-petrol2',
        variant === 'ghost' && 'bg-transparent text-ink hover:bg-ink/6',
        variant === 'outline' && 'bg-card border border-line text-ink hover:border-brand hover:text-brand',
        variant === 'danger' && 'bg-bad text-white hover:brightness-110',
        variant === 'success' && 'bg-ok text-white hover:brightness-110',
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ── ورودی‌ها ─────────────────────────────────────────── */
export function Input({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cx('w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink placeholder:text-ink2/60 outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15', className)}
    />
  );
}
export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={cx('w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink placeholder:text-ink2/60 outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15 min-h-20', className)}
    />
  );
}
export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...rest}
        className={cx('w-full appearance-none rounded-lg border border-line bg-card px-3 py-2 pl-8 text-sm text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/15', className)}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink2"><IcChevD size={15} /></span>
    </div>
  );
}

export function Field({ label, error, children, required, hint }: { label: string; error?: string; children: React.ReactNode; required?: boolean; hint?: string }) {
  return (
    <div className="space-y-1">
      <label className="block text-[12.5px] font-semibold text-ink2">
        {label} {required && <span className="text-bad">*</span>}
      </label>
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-[11.5px] font-medium text-bad anim-fadein"><IcAlert size={13} /> {error}</p>
      ) : hint ? (
        <p className="text-[11px] text-ink2/70">{hint}</p>
      ) : null}
    </div>
  );
}

/* ── نشان وضعیت ───────────────────────────────────────── */
const KIND_CLS: Record<string, string> = {
  ok: 'bg-oksoft text-ok border-ok/25',
  ok2: 'bg-petrol text-emerald-300 border-petrol3',
  warn: 'bg-warnsoft text-warn border-warn/25',
  bad: 'bg-badsoft text-bad border-bad/25',
  info: 'bg-infosoft text-petrol3 border-petrol3/25',
  teal: 'bg-tealsoft text-teal border-teal/25',
  petrol: 'bg-petrol/8 text-petrol border-petrol/20',
  muted: 'bg-ink/6 text-ink2 border-ink/12',
  brand: 'bg-brandsoft text-brand2 border-brand/25',
};
export function Badge({ kind = 'muted', children, className }: { kind?: string; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11.5px] font-bold whitespace-nowrap', KIND_CLS[kind] || KIND_CLS.muted, className)}>
      {children}
    </span>
  );
}

export function CritBadge({ c }: { c: 'A' | 'B' | 'C' }) {
  return <Badge kind={c === 'A' ? 'bad' : c === 'B' ? 'warn' : 'muted'}>بحرانی‌ت {c === 'A' ? 'A' : c === 'B' ? 'B' : 'C'}</Badge>;
}

/* ── مودال ────────────────────────────────────────────── */
export function Modal({ open, onClose, title, children, w = 'max-w-2xl', footer }: {
  open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; w?: string; footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 pt-[6vh]" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-petrol/55 backdrop-blur-[2px] anim-fadein" onClick={onClose} />
      <div className={cx('relative w-full rounded-xl border border-line bg-card shadow-2xl anim-fadeup', w)}>
        <div className="flex items-center justify-between border-b border-linesoft px-5 py-3.5">
          <h3 className="font-display text-lg text-ink">{title}</h3>
          <button onClick={onClose} className="rounded-md p-1.5 text-ink2 transition-colors hover:bg-badsoft hover:text-bad" aria-label="بستن"><IcX size={17} /></button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-linesoft px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ open, onClose, onYes, title, text, danger }: {
  open: boolean; onClose: () => void; onYes: () => void; title: string; text: React.ReactNode; danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} w="max-w-md"
      footer={<>
        <Btn variant="ghost" onClick={onClose}>انصراف</Btn>
        <Btn variant={danger ? 'danger' : 'primary'} onClick={() => { onYes(); onClose(); }}>بله، انجام شود</Btn>
      </>}>
      <div className="flex items-start gap-3">
        <span className={cx('mt-0.5 rounded-lg p-2', danger ? 'bg-badsoft text-bad' : 'bg-warnsoft text-warn')}><IcAlert size={20} /></span>
        <p className="text-sm leading-6 text-ink">{text}</p>
      </div>
    </Modal>
  );
}

/* ── کشو (Drawer) ─────────────────────────────────────── */
export function Drawer({ open, onClose, title, children, footer, w = 'max-w-xl' }: {
  open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; w?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-petrol/50 anim-fadein" onClick={onClose} />
      <div className={cx('absolute inset-y-0 right-0 flex w-full flex-col border-l border-line bg-paper shadow-2xl anim-slide', w)}>
        <div className="flex items-center justify-between border-b border-line bg-card px-5 py-3.5">
          <div className="font-display text-lg text-ink">{title}</div>
          <button onClick={onClose} className="rounded-md p-1.5 text-ink2 hover:bg-badsoft hover:text-bad" aria-label="بستن"><IcX size={17} /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center gap-2 border-t border-line bg-card px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/* ── تب‌ها ────────────────────────────────────────────── */
export function Tabs({ tabs, active, onChange }: { tabs: { id: string; label: React.ReactNode; count?: number }[]; active: string; onChange: (id: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-card p-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={cx('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-all',
            active === t.id ? 'bg-petrol text-white shadow-sm' : 'text-ink2 hover:bg-ink/5 hover:text-ink')}>
          {t.label}
          {t.count !== undefined && <span className={cx('rounded-md px-1.5 text-[10.5px] font-bold', active === t.id ? 'bg-white/15' : 'bg-ink/8')}>{faNum(t.count)}</span>}
        </button>
      ))}
    </div>
  );
}

/* ── کارت آمار ────────────────────────────────────────── */
export function Stat({ label, value, sub, icon, tone = 'petrol', delay }: {
  label: string; value: React.ReactNode; sub?: React.ReactNode; icon: React.ReactNode; tone?: string; delay?: number;
}) {
  return (
    <div className="card-hover relative overflow-hidden rounded-xl border border-line bg-card p-4 anim-fadeup" style={{ animationDelay: `${delay || 0}ms` }}>
      <div className="absolute -left-3 -top-3 h-16 w-16 rounded-full opacity-[0.07]" style={{ background: tone }} />
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-ink2">{label}</p>
          <p className="mt-1 font-display text-[26px] leading-8 text-ink">{value}</p>
          {sub && <p className="mt-0.5 text-[11.5px] font-medium text-ink2">{sub}</p>}
        </div>
        <span className="rounded-lg p-2 text-white" style={{ background: tone }}>{icon}</span>
      </div>
    </div>
  );
}

/* ── حالت خالی ────────────────────────────────────────── */
export function Empty({ text, sub }: { text: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-card/60 px-6 py-12 text-center anim-fadein">
      <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#a8a291" strokeWidth="1.4" strokeLinecap="round">
        <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3.3 8.3L12 13l8.7-4.7M12 13v9" />
      </svg>
      <p className="text-sm font-bold text-ink">{text}</p>
      {sub && <p className="text-[12px] text-ink2">{sub}</p>}
    </div>
  );
}

/* ── توست ─────────────────────────────────────────────── */
export function ToastHost({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: string) => void }) {
  const tone = { ok: 'bg-ok', bad: 'bg-bad', warn: 'bg-warn', info: 'bg-petrol3' };
  const icon = { ok: <IcCheck size={16} />, bad: <IcX size={16} />, warn: <IcAlert size={16} />, info: <IcInfo size={16} /> };
  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-[90] flex w-[min(92vw,360px)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="anim-toast pointer-events-auto flex items-center gap-2.5 overflow-hidden rounded-xl border border-line bg-card py-2.5 pl-2.5 pr-3 shadow-xl">
          <span className={cx('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white', tone[t.kind])}>{icon[t.kind]}</span>
          <p className="flex-1 text-[13px] font-semibold leading-5 text-ink">{t.text}</p>
          <button onClick={() => dismiss(t.id)} className="rounded p-1 text-ink2 hover:text-bad" aria-label="بستن پیام"><IcX size={14} /></button>
        </div>
      ))}
    </div>
  );
}

/* ── عنوان بخش با نوار صنعتی ──────────────────────────── */
export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="hazard-thin block h-5 w-2 rounded-sm" />
        <h2 className="font-display text-xl text-ink">{children}</h2>
      </div>
      {action}
    </div>
  );
}

/* ── جدول ─────────────────────────────────────────────── */
export function Tbl({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-card">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr className="border-b border-line bg-petrol text-right text-[12px] text-white/90">
            {head.map((h, i) => <th key={i} className="px-3 py-2.5 font-bold whitespace-nowrap">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-linesoft">{children}</tbody>
      </table>
    </div>
  );
}
export function Tr({ children, onClick, className }: { children: React.ReactNode; onClick?: () => void; className?: string }) {
  return <tr onClick={onClick} className={cx('transition-colors', onClick && 'cursor-pointer hover:bg-brandsoft/40', className)}>{children}</tr>;
}
export function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={cx('px-3 py-2.5 align-middle', className)}>{children}</td>;
}

/* ── صفحه‌بندی ────────────────────────────────────────── */
export function Pager({ page, pages, onPage, total }: { page: number; pages: number; onPage: (p: number) => void; total: number }) {
  if (pages <= 1) return <p className="text-[12px] text-ink2">{faNum(total)} رکورد</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-[12px] text-ink2">{faNum(total)} رکورد — صفحه {faNum(page)} از {faNum(pages)}</p>
      <div className="flex items-center gap-1">
        <Btn size="sm" variant="outline" disabled={page <= 1} onClick={() => onPage(page - 1)}>قبلی</Btn>
        <Btn size="sm" variant="outline" disabled={page >= pages} onClick={() => onPage(page + 1)}>بعدی</Btn>
      </div>
    </div>
  );
}

/* ── تقویم شمسی (انتخاب گذشته/امروز/آزاده — بدون محدودیت) ─ */
export function DatePick({ value, onChange, placeholder = 'انتخاب تاریخ…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const t = todayJ();
  const init = parseJ(value);
  const [vy, setVy] = useState(init?.jy || t.jy);
  const [vm, setVm] = useState(init?.jm || t.jm);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = parseJ(value);
    if (p) { setVy(p.jy); setVm(p.jm); }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);

  const len = monthLength(vy, vm);
  const firstW = weekdayOf(jStr(vy, vm, 1));
  const cells: (number | null)[] = [...Array(firstW).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)];
  const today = todayStr();

  const nav = (d: number) => {
    let m = vm + d, y = vy;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }
    setVm(m); setVy(y);
  };

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between rounded-lg border border-line bg-card px-3 py-2 text-sm transition-colors hover:border-brand/50">
        <span className={value ? 'font-semibold text-ink' : 'text-ink2/60'}>{value ? formatJ(value) : placeholder}</span>
        <IcCal size={16} className="text-ink2" />
      </button>
      {open && (
        <div className="anim-fadeup absolute z-40 mt-1.5 w-[280px] rounded-xl border border-line bg-card p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => nav(1)} className="rounded-md p-1.5 text-ink2 hover:bg-ink/6" aria-label="ماه بعد"><IcChevS size={16} /></button>
            <div className="text-center">
              <p className="text-[13.5px] font-extrabold text-ink">{J_MONTHS[vm - 1]}</p>
              <div className="mt-0.5 flex items-center justify-center gap-2">
                <button type="button" className="rounded px-1.5 text-[11px] font-bold text-ink2 hover:bg-ink/6" onClick={() => setVy(vy - 1)}>−</button>
                <span className="text-[12px] font-bold text-ink2">{faNum(vy)}</span>
                <button type="button" className="rounded px-1.5 text-[11px] font-bold text-ink2 hover:bg-ink/6" onClick={() => setVy(vy + 1)}>+</button>
              </div>
            </div>
            <button type="button" onClick={() => nav(-1)} className="rounded-md p-1.5 text-ink2 hover:bg-ink/6" aria-label="ماه قبل"><IcChevP size={16} /></button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {J_WEEKDAYS.map((d) => <span key={d} className="py-1 text-[10.5px] font-bold text-ink2/70">{d.slice(0, 1)}</span>)}
            {cells.map((d, i) =>
              d === null ? <span key={`e${i}`} /> : (
                <button key={i} type="button"
                  onClick={() => { onChange(jStr(vy, vm, d)); setOpen(false); }}
                  className={cx('rounded-md py-1.5 text-[12.5px] font-semibold transition-all hover:bg-brand hover:text-white',
                    value === jStr(vy, vm, d) && 'bg-brand text-white shadow-sm',
                    value !== jStr(vy, vm, d) && today === jStr(vy, vm, d) && 'ring-1 ring-brand text-brand')}>
                  {faNum(d)}
                </button>
              ),
            )}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-linesoft pt-2">
            <button type="button" onClick={() => { onChange(today); setOpen(false); }} className="rounded-md px-2 py-1 text-[11.5px] font-bold text-brand hover:bg-brandsoft">امروز</button>
            {value && <button type="button" onClick={() => { onChange(''); setOpen(false); }} className="rounded-md px-2 py-1 text-[11.5px] font-bold text-ink2 hover:bg-ink/6">پاک کردن</button>}
            <span className="text-[10.5px] font-medium text-ok">✓ انتخاب تاریخ گذشته آزاد است</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── جستجوی متنی با نرمال‌سازی فارسی ─────────────────── */
export function SearchInput({ value, onChange, placeholder = 'جستجو…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink2"><IcSearch size={15} /></span>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pr-9" />
    </div>
  );
}

/* ── سنجش سلامت (Gauge) ──────────────────────────────── */
export function Gauge({ score, color, label }: { score: number; color: string; label: string }) {
  const r = 40, c = Math.PI * r;
  const off = c * (1 - score / 100);
  return (
    <div className="flex flex-col items-center">
      <svg width="110" height="66" viewBox="0 0 100 60">
        <path d="M10 55 A40 40 0 0 1 90 55" fill="none" stroke="#e0dcd0" strokeWidth="9" strokeLinecap="round" />
        <path d="M10 55 A40 40 0 0 1 90 55" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.7,.3,1)' }} />
        <text x="50" y="50" textAnchor="middle" fontSize="20" fontWeight="800" fill="#182430" fontFamily="Lalezar">{faNum(score)}</text>
      </svg>
      <p className="text-[12px] font-bold" style={{ color }}>{label}</p>
    </div>
  );
}

export { isValidJalaali };
