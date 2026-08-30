/* ابزارهای عمومی سامانه */

let seq = 0;
export function uid(prefix = 'id') {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** تبدیل ارقام لاتین به فارسی */
export function faNum(v: number | string) {
  return String(v).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
}

export function faMoney(n: number) {
  if (n == null || isNaN(n)) return '—';
  return `${faNum(Math.round(n).toLocaleString('en-US'))} ریال`;
}

export function faMoneyShort(n: number) {
  if (n == null || isNaN(n)) return '—';
  if (Math.abs(n) >= 1_000_000_000) return `${faNum((n / 1_000_000_000).toFixed(1))} میلیارد ریال`;
  if (Math.abs(n) >= 1_000_000) return `${faNum((n / 1_000_000).toFixed(1))} میلیون ریال`;
  return faMoney(n);
}

/** نرمال‌سازی فارسی: ی/ي ، ک/ك ، ة/ه ، اعداد */
export function normalizeFa(s: string) {
  if (!s) return '';
  return s
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
    .trim();
}

export function cx(...args: (string | false | null | undefined)[]) {
  return args.filter(Boolean).join(' ');
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** مدت بین دو زمان HH:MM به دقیقه (از نیمه‌شب عبور می‌کند) */
export function minutesBetween(start: string, end: string) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let m = eh * 60 + em - (sh * 60 + sm);
  if (m < 0) m += 24 * 60;
  return m;
}

export function fmtMinutes(min: number) {
  if (!min || min <= 0) return '—';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${faNum(m)} دقیقه`;
  if (m === 0) return `${faNum(h)} ساعت`;
  return `${faNum(h)} ساعت و ${faNum(m)} دقیقه`;
}

export function fmtHours(min: number) {
  return `${faNum((min / 60).toFixed(1))} ساعت`;
}

/** خروجی CSV با BOM برای سازگاری Excel فارسی */
export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const content =
    '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function downloadJSON(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** مولد اعداد شبه‌تصادفی قطعی — برای داده‌های نمونه پایدار */
export function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rnd: () => number, arr: T[]): T {
  return arr[Math.floor(rnd() * arr.length)];
}
