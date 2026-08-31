/* پوسته سامانه: سایدبار، نوار بالا، جستجوی سراسری، اعلان‌ها */
import React, { useEffect, useRef, useState } from 'react';
import { useStore, searchAll, pmState } from '../lib/store';
import { cx, faNum } from '../lib/utils';
import { todayLongFa } from '../lib/seed';
import { formatJ, todayStr } from '../lib/jalali';
import { IcBell, IcBox, IcChart, IcClipboard, IcDash, IcGear, IcMenu, IcNut, IcOut, IcSearch, IcWrench, IcX, IcAlert, IcClock } from './icons';

const NAV = [
  { route: '#/dashboard', label: 'داشبورد مدیریت', icon: <IcDash size={19} />, perm: 'dashboard.view' },
  { route: '#/equipment', label: 'تجهیزات و دارایی‌ها', icon: <IcGear size={19} />, perm: 'equipment.view' },
  { route: '#/workorders', label: 'دستور کارها / EM / CM', icon: <IcWrench size={19} />, perm: 'wo.view' },
  { route: '#/pm', label: 'نت پیشگیرانه (PM)', icon: <IcClipboard size={19} />, perm: 'pm.view' },
  { route: '#/parts', label: 'قطعات و انبار', icon: <IcBox size={19} />, perm: 'parts.view' },
  { route: '#/reports', label: 'گزارش‌ها و KPI', icon: <IcChart size={19} />, perm: 'reports.view' },
  { route: '#/admin', label: 'مدیریت سیستم', icon: <IcNut size={19} />, perm: 'admin.view' },
];

export function Layout({ route, go, children }: { route: string; go: (r: string) => void; children: React.ReactNode }) {
  const { db, session, person, role, can, logout, markNotif } = useStore();
  const [mobileNav, setMobileNav] = useState(false);
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const results = searchAll(db, q);
  const nav = NAV.filter((n) => can(n.perm));

  // اعلان‌های زنده
  const liveNotifs = [
    ...db.pmPlans.filter((p) => p.active && pmState(p).state === 'overdue').slice(0, 3).map((p) => ({
      id: `live-${p.id}`, kind: 'عقب‌افتاده', text: `${p.name} — ${faNum(pmState(p).days)} روز تأخیر`, icon: <IcClock size={15} />, tone: 'text-warn bg-warnsoft', route: '#/pm',
    })),
    ...db.parts.filter((p) => !p.archived && p.stock <= p.reorderPoint).slice(0, 3).map((p) => ({
      id: `live-s-${p.id}`, kind: 'موجودی کم', text: `${p.name} — موجودی: ${faNum(p.stock)} ${p.unit}`, icon: <IcBox size={15} />, tone: 'text-bad bg-badsoft', route: '#/parts',
    })),
  ];
  const unread = db.notifications.filter((n) => !n.read).length + liveNotifs.length;

  const pageTitle = NAV.find((n) => route.startsWith(n.route))?.label || 'داشبورد مدیریت';

  return (
    <div className="flex min-h-screen">
      {/* ── سایدبار دسکتاپ ── */}
      <aside className="sidebar-texture no-print fixed inset-y-0 right-0 z-40 hidden w-60 flex-col lg:flex">
        <SidebarContent nav={nav} route={route} go={go} />
      </aside>

      {/* ── سایدبار موبایل ── */}
      {mobileNav && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-petrol/60 anim-fadein" onClick={() => setMobileNav(false)} />
          <aside className="sidebar-texture absolute inset-y-0 right-0 flex w-64 flex-col anim-slide">
            <button onClick={() => setMobileNav(false)} className="absolute left-3 top-4 rounded-md p-1.5 text-white/70 hover:bg-white/10" aria-label="بستن منو"><IcX size={18} /></button>
            <SidebarContent nav={nav} route={route} go={(r) => { go(r); setMobileNav(false); }} />
          </aside>
        </div>
      )}

      {/* ── بدنه ── */}
      <div className="flex min-w-0 flex-1 flex-col lg:mr-60">
        <header className="no-print sticky top-0 z-30 border-b border-line bg-card/92 backdrop-blur">
          <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-2.5 lg:px-6">
            <button className="rounded-lg border border-line p-2 text-ink lg:hidden" onClick={() => setMobileNav(true)} aria-label="منو"><IcMenu size={18} /></button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-lg leading-6 text-ink lg:text-xl">{pageTitle}</h1>
              <p className="hidden text-[11px] font-medium text-ink2 sm:block">{todayLongFa()} — {formatJ(todayStr())}</p>
            </div>

            {/* جستجوی سراسری */}
            <div className="relative hidden md:block" ref={searchRef}>
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink2"><IcSearch size={15} /></span>
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                placeholder="جستجوی تجهیز، WO، قطعه، شخص…"
                className="w-64 rounded-lg border border-line bg-paper py-2 pl-3 pr-9 text-[12.5px] outline-none transition-all focus:w-80 focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              {searchOpen && q.trim().length >= 2 && (
                <div className="anim-fadeup absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-card shadow-2xl">
                  {results.length === 0 && <p className="px-4 py-4 text-center text-[12.5px] text-ink2">موردی یافت نشد.</p>}
                  {results.map((r, i) => (
                    <button key={i} onClick={() => { go(r.route); setSearchOpen(false); setQ(''); }}
                      className="flex w-full items-center gap-2.5 border-b border-linesoft px-3.5 py-2.5 text-right transition-colors last:border-0 hover:bg-brandsoft/50">
                      <span className="rounded-md bg-petrol/8 px-1.5 py-0.5 text-[10.5px] font-extrabold text-petrol">{r.kind}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-ink">{r.label}</span>
                        <span className="block truncate text-[11px] text-ink2">{r.sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* اعلان‌ها */}
            <div className="relative" ref={bellRef}>
              <button onClick={() => setBellOpen(!bellOpen)} className="relative rounded-lg border border-line bg-paper p-2 text-ink transition-colors hover:border-brand/50 hover:text-brand" aria-label="اعلان‌ها">
                <IcBell size={17} />
                {unread > 0 && <span className="absolute -left-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-extrabold text-white">{faNum(unread)}</span>}
              </button>
              {bellOpen && (
                <div className="anim-fadeup absolute left-0 top-full z-40 mt-1.5 w-[330px] rounded-xl border border-line bg-card shadow-2xl">
                  <div className="flex items-center justify-between border-b border-linesoft px-4 py-2.5">
                    <p className="text-[13px] font-extrabold text-ink">اعلان‌های سیستم</p>
                    <button onClick={() => markNotif()} className="text-[11.5px] font-bold text-brand hover:underline">خواندن همه</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {liveNotifs.map((n) => (
                      <button key={n.id} onClick={() => { go(n.route); setBellOpen(false); }} className="flex w-full items-start gap-2.5 border-b border-linesoft px-4 py-3 text-right hover:bg-brandsoft/40">
                        <span className={cx('mt-0.5 rounded-md p-1.5', n.tone)}>{n.icon}</span>
                        <span className="flex-1">
                          <span className="block text-[11px] font-extrabold text-warn">{n.kind}</span>
                          <span className="block text-[12.5px] font-medium leading-5 text-ink">{n.text}</span>
                        </span>
                      </button>
                    ))}
                    {db.notifications.map((n) => (
                      <button key={n.id} onClick={() => { markNotif(n.id); if (n.route) { go(n.route); setBellOpen(false); } }}
                        className={cx('flex w-full items-start gap-2.5 border-b border-linesoft px-4 py-3 text-right hover:bg-brandsoft/40', n.read && 'opacity-50')}>
                        <span className="mt-0.5 rounded-md bg-badsoft p-1.5 text-bad"><IcAlert size={15} /></span>
                        <span className="flex-1 text-[12.5px] font-medium leading-5 text-ink">{n.text}<span className="block text-[10.5px] text-ink2">{n.at}</span></span>
                      </button>
                    ))}
                    {liveNotifs.length === 0 && db.notifications.length === 0 && (
                      <p className="px-4 py-6 text-center text-[12.5px] text-ink2">اعلانی وجود ندارد.</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* کاربر */}
            <div className="flex items-center gap-2.5 rounded-lg border border-line bg-paper py-1 pl-1 pr-2.5">
              <div className="hidden text-left sm:block">
                <p className="text-[12.5px] font-extrabold leading-4 text-ink">{person ? `${person.firstName} ${person.lastName}` : session?.username}</p>
                <p className="text-[10.5px] font-semibold text-brand2">{role?.name}</p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-petrol font-display text-sm text-white">
                {person ? person.firstName[0] : '؟'}
              </span>
              <button onClick={logout} title="خروج از سامانه" className="rounded-md p-1.5 text-ink2 transition-colors hover:bg-badsoft hover:text-bad" aria-label="خروج"><IcOut size={16} /></button>
            </div>
          </div>
          <div className="hazard h-[3px] w-full opacity-70" />
        </header>

        <main className="bg-blueprint min-w-0 flex-1">
          <div className="mx-auto max-w-[1400px] px-4 py-5 lg:px-6">{children}</div>
        </main>

        <footer className="no-print border-t border-line bg-card px-6 py-3 text-center text-[11px] font-medium text-ink2">
          سامانه جامع نگهداری و تعمیرات نیپکو (CMMS/EAM) — نسخه ۱٫۰ — تمام تاریخ‌ها شمسی
        </footer>
      </div>
    </div>
  );
}

function SidebarContent({ nav, route, go }: { nav: typeof NAV; route: string; go: (r: string) => void }) {
  const { role } = useStore();
  return (
    <>
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white shadow-lg shadow-brand/30">
          <IcNut size={24} className="anim-gear" />
        </span>
        <div>
          <p className="font-display text-2xl leading-6 text-white">نیپکو</p>
          <p className="text-[10px] font-semibold tracking-wide text-white/50">CMMS / EAM</p>
        </div>
      </div>
      <div className="hazard-thin mx-5 h-1.5 rounded-full opacity-80" />
      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
        {nav.map((n) => {
          const active = route.startsWith(n.route);
          return (
            <button key={n.route} onClick={() => go(n.route)}
              className={cx('group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-right text-[13px] font-semibold transition-all',
                active ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/6 hover:text-white')}>
              <span className={cx('absolute right-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-l-full bg-brand transition-all', active ? 'opacity-100' : 'opacity-0 group-hover:opacity-40')} />
              <span className={cx('transition-colors', active && 'text-brand')}>{n.icon}</span>
              {n.label}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-white/8 px-5 py-4">
        <p className="text-[11px] font-semibold text-white/45">نقش فعال</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-extrabold text-white">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 anim-blink" />
          {role?.name || '—'}
        </p>
      </div>
    </>
  );
}
