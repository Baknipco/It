/* صفحه ورود */
import React, { useState } from 'react';
import { useStore } from '../lib/store';
import { Btn, Field, Input } from '../components/ui';
import { IcAlert, IcCheck, IcGear, IcNut, IcShield, IcUser, IcWrench } from '../components/icons';
import { todayLongFa } from '../lib/seed';

const QUICK = [
  { u: 'admin', p: 'admin123', label: 'مدیر سیستم' },
  { u: 'manager', p: '123456', label: 'مدیر تعمیرات' },
  { u: 'planner', p: '123456', label: 'برنامه‌ریز' },
  { u: 'tech', p: '123456', label: 'تکنسین' },
  { u: 'warehouse', p: '123456', label: 'انباردار' },
];

export function LoginPage() {
  const { login, toast } = useStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = (u: string, p: string) => {
    setLoading(true);
    setError('');
    setTimeout(() => {
      const err = login(u, p);
      setLoading(false);
      if (err) setError(err);
      else {
        toast('ok', 'ورود موفق — به سامانه نیپکو خوش آمدید.');
        location.hash = '#/dashboard';
      }
    }, 450);
  };

  return (
    <div className="flex min-h-screen">
      {/* پنل برند */}
      <div className="sidebar-texture relative hidden w-[46%] flex-col justify-between overflow-hidden p-10 lg:flex">
        <div className="absolute -left-24 top-1/4 opacity-[0.06]"><IcGear size={420} className="anim-gear text-white" /></div>
        <div className="hazard h-2 w-24 rounded-full" />
        <div className="relative">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-white shadow-2xl shadow-brand/40">
              <IcNut size={36} />
            </span>
            <div>
              <h1 className="font-display text-5xl text-white">نیپکو</h1>
              <p className="mt-1 text-[13px] font-semibold text-white/55">سامانه جامع نگهداری و تعمیرات — CMMS / EAM</p>
            </div>
          </div>
          <p className="mt-8 max-w-md font-display text-3xl leading-[1.5] text-white/90">
            از ثبت خرابی تا شاخص MTBF؛<br />تمام چرخه تعمیرات در یک سامانه
          </p>
          <ul className="mt-8 space-y-3.5">
            {[
              { i: <IcWrench size={16} />, t: 'دستور کار، EM، CM و PM با گردش کار کامل' },
              { i: <IcGear size={16} />, t: 'پرونده ۳۶۰ درجه تجهیزات با QR و تاریخچه' },
              { i: <IcShield size={16} />, t: 'دسترسی نقش‌محور و ثبت کامل رویدادها (Audit)' },
              { i: <IcCheck size={16} />, t: 'تقویم شمسی — ثبت تعمیرات گذشته بدون محدودیت' },
            ].map((f, i) => (
              <li key={i} className="flex items-center gap-3 text-[13.5px] font-medium text-white/75 anim-fadeup" style={{ animationDelay: `${i * 90 + 200}ms` }}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/8 text-brand">{f.i}</span>
                {f.t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[11.5px] font-medium text-white/40">{todayLongFa()} — کارخانه مرکزی نیپکو</p>
      </div>

      {/* فرم ورود */}
      <div className="bg-blueprint flex flex-1 items-center justify-center bg-paper p-6">
        <div className="w-full max-w-md anim-fadeup">
          <div className="mb-6 lg:hidden">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white"><IcNut size={26} /></span>
              <div>
                <h1 className="font-display text-3xl text-ink">نیپکو</h1>
                <p className="text-[11.5px] font-semibold text-ink2">سامانه جامع نگهداری و تعمیرات</p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-card p-7 shadow-xl shadow-petrol/6">
            <h2 className="font-display text-2xl text-ink">ورود به سامانه</h2>
            <p className="mt-1 text-[12.5px] text-ink2">برای مدیریت تعمیرات کارخانه وارد شوید</p>

            {error && (
              <div className="anim-fadein mt-4 flex items-center gap-2 rounded-lg border border-bad/25 bg-badsoft px-3 py-2.5 text-[12.5px] font-bold text-bad">
                <IcAlert size={16} /> {error}
              </div>
            )}

            <form className="mt-5 space-y-4" onSubmit={(e) => { e.preventDefault(); doLogin(username, password); }}>
              <Field label="نام کاربری" required>
                <div className="relative">
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink2"><IcUser size={16} /></span>
                  <Input value={username} onChange={(e) => setUsername(e.target.value)} className="pr-9" placeholder="مثلاً admin" autoFocus />
                </div>
              </Field>
              <Field label="رمز عبور" required>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </Field>
              <Btn size="lg" className="w-full" disabled={loading || !username || !password} type="submit">
                {loading ? 'در حال بررسی…' : 'ورود به سامانه'}
              </Btn>
            </form>

            <div className="mt-6 border-t border-dashed border-line pt-4">
              <p className="mb-2 text-[11.5px] font-bold text-ink2">ورود سریع آزمایشی (نقش‌ها):</p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK.map((r) => (
                  <button key={r.u} onClick={() => { setUsername(r.u); setPassword(r.p); doLogin(r.u, r.p); }}
                    className="rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[11.5px] font-bold text-ink transition-all hover:border-brand hover:bg-brandsoft hover:text-brand2">
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-4 text-center text-[11px] text-ink2">ارتباط امن — رویدادهای ورود در گزارش Audit ثبت می‌شود</p>
        </div>
      </div>
    </div>
  );
}
