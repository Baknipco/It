/* NIPCO CMMS/EAM — روتر و پوسته اصلی */
import React, { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './lib/store';
import { Layout } from './components/Layout';
import { ToastHost } from './components/ui';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { EquipmentPage } from './pages/EquipmentPage';
import { WorkOrdersPage } from './pages/WorkOrderPage';
import { PMPage } from './pages/PMPage';
import { PartsPage } from './pages/PartsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminPage } from './pages/AdminPage';
import { IcShield } from './components/icons';

function useHashRoute() {
  const [route, setRoute] = useState(() => window.location.hash || '#/dashboard');
  useEffect(() => {
    const f = () => {
      setRoute(window.location.hash || '#/dashboard');
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return route;
}

function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-card px-6 py-16 text-center anim-fadeup">
      <span className="rounded-2xl bg-badsoft p-4 text-bad"><IcShield size={34} /></span>
      <h2 className="font-display text-2xl text-ink">دسترسی مجاز نیست</h2>
      <p className="max-w-md text-[13px] leading-6 text-ink2">
        نقش شما اجازه مشاهده این بخش را ندارد. در صورت نیاز، از مدیر سیستم بخواهید دسترسی را در ماتریس نقش‌ها (RBAC) افزایش دهد. تلاش برای دسترسی در Audit ثبت شد.
      </p>
      <a href="#/dashboard" className="rounded-lg bg-petrol px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-petrol2">بازگشت به داشبورد</a>
    </div>
  );
}

function Shell() {
  const { session, toasts, dismiss, can, audit, commit } = useStore();
  const route = useHashRoute();
  const go = (r: string) => { window.location.hash = r; };

  useEffect(() => {
    if (!window.location.hash) window.location.hash = '#/dashboard';
  }, []);

  if (!session) {
    return (
      <>
        <LoginPage />
        <ToastHost toasts={toasts} dismiss={dismiss} />
      </>
    );
  }

  const base = route.split('?')[0];
  const permOf = base.startsWith('#/equipment') ? 'equipment.view'
    : base.startsWith('#/workorders') ? 'wo.view'
    : base.startsWith('#/pm') ? 'pm.view'
    : base.startsWith('#/parts') ? 'parts.view'
    : base.startsWith('#/reports') ? 'reports.view'
    : base.startsWith('#/admin') ? 'admin.view'
    : 'dashboard.view';

  let page: React.ReactNode;
  if (!can(permOf)) {
    page = <AccessDenied />;
    // ثبت تلاش دسترسی غیرمجاز در Audit
    useEffectAudit();
  } else if (base.startsWith('#/equipment')) page = <EquipmentPage route={route} />;
  else if (base.startsWith('#/workorders')) page = <WorkOrdersPage route={route} />;
  else if (base.startsWith('#/pm')) page = <PMPage />;
  else if (base.startsWith('#/parts')) page = <PartsPage />;
  else if (base.startsWith('#/reports')) page = <ReportsPage />;
  else if (base.startsWith('#/admin')) page = <AdminPage route={route} />;
  else page = <DashboardPage />;

  /* ثبت یک‌بار تلاش دسترسی غیرمجاز */
  function useEffectAudit() {
    const key = `denied-${session?.id}-${base}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      audit('edit', 'Security', base, 'تلاش برای دسترسی غیرمجاز (Permission Denied)');
      commit();
    }
  }

  return (
    <>
      <Layout route={route} go={go}>{page}</Layout>
      <ToastHost toasts={toasts} dismiss={dismiss} />
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
