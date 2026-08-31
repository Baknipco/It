/* لایه اتصال به Backend REST API
 * حالت سرور: با تنظیم VITE_API_URL فعال می‌شود (مثلاً VITE_API_URL=/api یا http://192.168.1.10/api)
 * حالت دمو: بدون VITE_API_URL — همه‌چیز در localStorage (همین محیط Preview)
 * قابلیت‌ها: صف Sync آفلاین، تلاش مجدد خودکار، تشخیص تعارض (Conflict) بدون Overwrite کور */
import type { DB } from './types';

const API_BASE = ((import.meta as any).env?.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';
export const REMOTE = !!API_BASE;

const TOKEN_KEY = 'nipco-token';
const QUEUE_KEY = 'nipco-sync-queue';
const CONFLICT_KEY = 'nipco-sync-conflicts';

export type SyncOp = { collection: string; op: 'upsert' | 'delete'; row?: any; id?: string };

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function syncStatus(): { pending: number; conflicts: number; mode: 'server' | 'demo' } {
  try {
    return {
      pending: JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').length,
      conflicts: JSON.parse(localStorage.getItem(CONFLICT_KEY) || '[]').length,
      mode: REMOTE ? 'server' : 'demo',
    };
  } catch { return { pending: 0, conflicts: 0, mode: REMOTE ? 'server' : 'demo' }; }
}

async function http(path: string, opts: RequestInit = {}): Promise<any> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...(opts.headers as Record<string, string> | undefined),
    },
  });
  if (res.status === 409) throw { conflict: true };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().catch(() => ({}));
}

/* ── احراز هویت واقعی (JWT) ───────────────────────────── */
export async function remoteLogin(username: string, password: string): Promise<string | null> {
  try {
    const r = await http('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    if (r.accessToken) localStorage.setItem(TOKEN_KEY, r.accessToken);
    return null;
  } catch {
    return 'اتصال به سرور ناموفق بود — تغییرات در صف آفلاین نگهداری می‌شود.';
  }
}
export async function remoteLogout(): Promise<void> {
  try { await http('/api/auth/logout', { method: 'POST' }); } catch { /* آفلاین */ }
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

/* ── دریافت Snapshot کامل هنگام بالا آمدن (چندکاربره) ── */
export async function bootRemote(): Promise<DB | null> {
  if (!REMOTE || !getToken()) return null;
  try {
    const snap = (await http('/api/sync/snapshot')) as DB;
    if (snap && snap.version === 1 && Array.isArray(snap.workOrders)) return snap;
    return null;
  } catch {
    return null; // سرور در دسترس نیست → کش محلی
  }
}

/* ── صف آفلاین ────────────────────────────────────────── */
function readQueue(): SyncOp[] {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]') as SyncOp[]; } catch { return []; }
}
function writeQueue(q: SyncOp[]) {
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch { /* حافظه پر */ }
}

export function enqueue(op: SyncOp) {
  if (!REMOTE) return;
  const q = readQueue();
  q.push(op);
  writeQueue(q);
  void flush();
}

let flushing = false;
export async function flush(): Promise<void> {
  if (!REMOTE || flushing) return;
  flushing = true;
  try {
    let q = readQueue();
    while (q.length) {
      const op = q[0];
      try {
        await http('/api/sync/op', { method: 'POST', body: JSON.stringify(op) });
        q = q.slice(1);
        writeQueue(q);
      } catch (e: any) {
        if (e?.conflict) {
          // تعارض: داده سرور جدیدتر است — بدون Overwrite، برای تصمیم کاربر نگه داشته می‌شود
          try {
            const c = JSON.parse(localStorage.getItem(CONFLICT_KEY) || '[]');
            c.push(op);
            localStorage.setItem(CONFLICT_KEY, JSON.stringify(c));
          } catch { /* ignore */ }
          q = q.slice(1);
          writeQueue(q);
          window.dispatchEvent(new CustomEvent('nipco-sync-conflict', { detail: op }));
        } else {
          break; // آفلاین — بعداً دوباره تلاش می‌شود
        }
      }
    }
  } finally {
    flushing = false;
  }
}

/** شروع همگام‌سازی خودکار: هنگام اتصال شبکه + هر ۳۰ ثانیه */
export function startSync(onUpdate?: () => void): void {
  if (!REMOTE) return;
  window.addEventListener('online', () => { void flush(); onUpdate?.(); });
  window.setInterval(() => { void flush(); onUpdate?.(); }, 30000);
  void flush();
}

/* ── موتور Diff: تغییرات نسبت به Snapshot قبلی → صف Sync ── */
const MASTER_KEYS = [
  'companies', 'sites', 'departments', 'units', 'positions', 'skills', 'teams', 'shifts',
  'equipmentGroups', 'equipmentTypes', 'partGroups', 'warehouses', 'failureTypes',
  'failureModes', 'failureCauses', 'priorities', 'statuses', 'maintenanceTypes', 'contractors',
] as const;
const ARRAY_KEYS = [
  'persons', 'assets', 'meterReadings', 'checklists', 'checklistItems', 'checklistResults',
  'parts', 'stockTx', 'workOrders', 'pmPlans', 'requests', 'attachments', 'auditLogs', 'notifications',
] as const;

export function pushDiff(oldDb: DB, newDb: DB): void {
  if (!REMOTE) return;
  for (const key of MASTER_KEYS) diffCollection(`masters.${key}`, oldDb.masters?.[key] || [], newDb.masters?.[key] || []);
  for (const key of ARRAY_KEYS) diffCollection(key, (oldDb as any)[key] || [], (newDb as any)[key] || []);
}

function diffCollection(collection: string, oldRows: any[], newRows: any[]): void {
  const oldMap = new Map<string, string>();
  for (const r of oldRows) oldMap.set(r.id, JSON.stringify(r));
  for (const row of newRows) {
    const before = oldMap.get(row.id);
    const now = JSON.stringify(row);
    if (before !== now) enqueue({ collection, op: 'upsert', row });
  }
  const newIds = new Set(newRows.map((r) => r.id));
  for (const r of oldRows) {
    if (!newIds.has(r.id)) enqueue({ collection, op: 'delete', id: r.id });
  }
}
