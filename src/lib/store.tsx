/* هسته سامانه: دیتابیس محلی، احراز هویت، RBAC، گردش کار، Audit، KPI */
import React, { createContext, useContext, useRef, useState, useCallback } from 'react';
import type { DB, User, Person, Role, MasterItem, MasterKey, WorkOrder, PMPlan, Part, StockTx, AuditLog, AppNotification, MeterReading, ChecklistResult, MaintenanceRequest, Asset } from './types';
import { buildSeed } from './seed';
import { todayStr, nowTime, parseJ, diffDays, addDaysJ, addMonthsJ, jStr } from './jalali';
import { uid, minutesBetween, normalizeFa, downloadJSON, faNum } from './utils';

const DB_KEY = 'nipco-cmms-db-v1';
import { REMOTE, bootRemote, pushDiff, remoteLogin, remoteLogout, startSync } from './remote';

const SES_KEY = 'nipco-cmms-session-v1';
let lastPersist = '';
let bootStarted = false;

function loadDB(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db.version === 1 && Array.isArray(db.workOrders)) return db;
    }
  } catch { /* داده خراب → بازسازی */ }
  const fresh = buildSeed();
  try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)); } catch { /* حافظه پر */ }
  return fresh;
}

export interface Toast {
  id: string;
  kind: 'ok' | 'bad' | 'warn' | 'info';
  text: string;
}

interface Ctx {
  db: DB;
  session: User | null;
  person: Person | null;
  role: Role | null;
  toasts: Toast[];
  toast(kind: Toast['kind'], text: string): void;
  dismiss(id: string): void;
  login(u: string, p: string): string | null;
  logout(): void;
  can(perm: string): boolean;
  audit(action: AuditLog['action'], entity: string, ref?: string, details?: string, oldVal?: string, newVal?: string): void;
  commit(): void;
  nextNumber(type: string): string;
  masterName(key: MasterKey, id?: string): string;
  personName(id?: string): string;
  saveMaster(key: MasterKey, item: MasterItem, isNew: boolean): void;
  deleteMaster(key: MasterKey, id: string): void;
  saveAsset(a: Asset, isNew: boolean): void;
  deleteAsset(id: string): void;
  savePerson(p: Person, isNew: boolean): void;
  deletePerson(id: string): void;
  saveWorkOrder(wo: WorkOrder, isNew: boolean): void;
  changeWOStatus(id: string, statusId: string): void;
  completeWO(id: string, patch: Partial<WorkOrder>): void;
  addMeterReading(r: Omit<MeterReading, 'id'>): void;
  stockMove(tx: Omit<StockTx, 'id' | 'createdAt'>): string | null;
  savePart(p: Part, isNew: boolean): void;
  savePMPlan(p: PMPlan, isNew: boolean): void;
  executePM(planId: string, actualDate: string): WorkOrder;
  addRequest(r: MaintenanceRequest, isNew: boolean): void;
  convertRequest(reqId: string): string;
  addChecklistResult(r: ChecklistResult): string | null;
  markNotif(id?: string): void;
  setLayout(l: DB['dashboardLayout']): void;
  backup(): void;
  restore(json: string): string | null;
  archiveYear(jy: number): number;
  resetDemo(): void;
}

const StoreCtx = createContext<Ctx>(null!);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const dbRef = useRef<DB>(loadDB());
  const [rev, setRev] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sesUser, setSesUser] = useState<User | null>(() => {
    const un = localStorage.getItem(SES_KEY);
    return un ? dbRef.current.users.find((u) => u.username === un && u.active) || null : null;
  });

  const db = dbRef.current;
  const commit = useCallback(() => {
    const next = JSON.stringify(dbRef.current);
    try { localStorage.setItem(DB_KEY, next); } catch { /* ignore */ }
    // حالت سرور: تغییرات نسبت به snapshot قبلی به صف Sync (API) فرستاده می‌شود
    if (REMOTE && lastPersist && next !== lastPersist) {
      try { pushDiff(JSON.parse(lastPersist) as DB, dbRef.current); } catch { /* خطای sync نباید برنامه را متوقف کند */ }
    }
    lastPersist = next;
    setRev((r) => r + 1);
  }, []);

  // حالت سرور: هنگام ورود، Snapshot واقعی از PostgreSQL دریافت و صف آفلاین شروع می‌شود
  if (REMOTE && !bootStarted) {
    bootStarted = true;
    lastPersist = JSON.stringify(dbRef.current);
    void bootRemote().then((snap) => {
      if (snap) {
        dbRef.current = snap;
        lastPersist = JSON.stringify(snap);
        setRev((r) => r + 1);
      }
      startSync(() => setRev((r) => r + 1));
    });
  }

  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = uid('t');
    setToasts((ts) => [...ts.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((t) => t.id !== id)), 4200);
  }, []);
  const dismiss = useCallback((id: string) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  const audit = useCallback((action: AuditLog['action'], entity: string, ref?: string, details?: string, oldVal?: string, newVal?: string) => {
    const u = dbRef.current.users.find((x) => x.id === sesUser?.id);
    const p = u ? dbRef.current.persons.find((x) => x.id === u.personId) : null;
    dbRef.current.auditLogs.unshift({
      id: uid('al'), at: `${todayStr()} ${nowTime()}`, userId: u?.id || '-', userName: p ? `${p.firstName} ${p.lastName}` : 'سامانه',
      action, entity, ref, details, oldVal, newVal,
    });
  }, [sesUser]);

  /* ── احراز هویت ─────────────────────────────────────── */
  const login = useCallback((username: string, password: string) => {
    const un = normalizeFa(username).toLowerCase();
    const u = dbRef.current.users.find((x) => x.username === un);
    if (!u) return 'نام کاربری یافت نشد.';
    if (!u.active) return 'این حساب کاربری غیرفعال شده است.';
    if (u.password !== password) return 'رمز عبور اشتباه است.';
    setSesUser(u);
    localStorage.setItem(SES_KEY, u.username);
    if (REMOTE) void remoteLogin(username, password); // دریافت JWT واقعی از سرور
    const p = dbRef.current.persons.find((x) => x.id === u.personId);
    dbRef.current.auditLogs.unshift({ id: uid('al'), at: `${todayStr()} ${nowTime()}`, userId: u.id, userName: p ? `${p.firstName} ${p.lastName}` : u.username, action: 'login', entity: 'Session', details: 'ورود موفق به سامانه' });
    commit();
    return null;
  }, [commit]);

  const logout = useCallback(() => {
    audit('logout', 'Session', undefined, 'خروج از سامانه');
    setSesUser(null);
    localStorage.removeItem(SES_KEY);
    commit();
  }, [audit, commit]);

  const role = sesUser ? db.roles.find((r) => r.id === sesUser.roleId) || null : null;
  const person = sesUser ? db.persons.find((p) => p.id === sesUser.personId) || null : null;
  const can = useCallback((perm: string) => {
    if (!role) return false;
    return role.perms.includes('*') || role.perms.includes(perm);
  }, [role]);

  /* ── شماره‌گذاری پویا ───────────────────────────────── */
  const nextNumber = useCallback((type: string) => {
    const d = dbRef.current;
    const rule = d.numbering[type] || { prefix: type, pad: 4 };
    const jy = parseJ(todayStr())!.jy;
    const key = `${type}-${jy}`;
    d.sequences[key] = (d.sequences[key] || 0) + 1;
    return `${rule.prefix}-${jy}-${String(d.sequences[key]).padStart(rule.pad, '0')}`;
  }, []);

  const masterName = useCallback((key: MasterKey, id?: string) => {
    if (!id) return '—';
    return dbRef.current.masters[key]?.find((m) => m.id === id && !m.archived)?.name || '—';
  }, []);
  const personName = useCallback((id?: string) => {
    if (!id) return '—';
    const p = dbRef.current.persons.find((x) => x.id === id);
    return p ? `${p.firstName} ${p.lastName}` : '—';
  }, []);

  /* ── Master Data پویا ───────────────────────────────── */
  const saveMaster = useCallback((key: MasterKey, item: MasterItem, isNew: boolean) => {
    const list = dbRef.current.masters[key];
    if (isNew) {
      item.createdAt = `${todayStr()} ${nowTime()}`;
      item.createdBy = person?.id || 'sys';
      list.unshift(item);
      audit('create', key, item.code, `ایجاد «${item.name}»`);
    } else {
      const i = list.findIndex((m) => m.id === item.id);
      const old = list[i];
      item.updatedAt = `${todayStr()} ${nowTime()}`;
      item.updatedBy = person?.id || 'sys';
      list[i] = { ...old, ...item };
      audit('edit', key, item.code, `ویرایش «${item.name}»`);
    }
    commit();
  }, [audit, commit, person]);

  const deleteMaster = useCallback((key: MasterKey, id: string) => {
    const list = dbRef.current.masters[key];
    const item = list.find((m) => m.id === id);
    if (item) {
      item.archived = true;
      item.active = false;
      audit('delete', key, item.code, `حذف (Soft Delete) «${item.name}»`);
      commit();
    }
  }, [audit, commit]);

  /* ── تجهیزات ────────────────────────────────────────── */
  const saveAsset = useCallback((a: Asset, isNew: boolean) => {
    if (isNew) {
      a.code = a.code || nextNumber('EQ');
      a.createdAt = `${todayStr()} ${nowTime()}`;
      a.createdBy = person?.id || 'sys';
      dbRef.current.assets.unshift(a);
      audit('create', 'Asset', a.code, `ثبت تجهیز «${a.name}»`);
    } else {
      const i = dbRef.current.assets.findIndex((x) => x.id === a.id);
      a.updatedAt = `${todayStr()} ${nowTime()}`;
      dbRef.current.assets[i] = { ...dbRef.current.assets[i], ...a };
      audit('edit', 'Asset', a.code, `ویرایش تجهیز «${a.name}»`);
    }
    commit();
  }, [audit, commit, nextNumber, person]);

  const deleteAsset = useCallback((id: string) => {
    const a = dbRef.current.assets.find((x) => x.id === id);
    if (a) {
      a.archived = true;
      a.statusId = 'eq-out';
      audit('delete', 'Asset', a.code, `خروج تجهیز «${a.name}» از رده (Soft Delete)`);
      commit();
    }
  }, [audit, commit]);

  /* ── اشخاص ──────────────────────────────────────────── */
  const savePerson = useCallback((p: Person, isNew: boolean) => {
    if (isNew) {
      p.createdAt = `${todayStr()} ${nowTime()}`;
      p.createdBy = person?.id || 'sys';
      dbRef.current.persons.unshift(p);
      audit('create', 'Person', p.code, `ثبت شخص «${p.firstName} ${p.lastName}»`);
    } else {
      const i = dbRef.current.persons.findIndex((x) => x.id === p.id);
      dbRef.current.persons[i] = { ...dbRef.current.persons[i], ...p };
      audit('edit', 'Person', p.code, `ویرایش «${p.firstName} ${p.lastName}»`);
    }
    commit();
  }, [audit, commit, person]);

  const deletePerson = useCallback((id: string) => {
    const p = dbRef.current.persons.find((x) => x.id === id);
    if (p) {
      p.active = false;
      audit('delete', 'Person', p.code, `غیرفعال‌سازی «${p.firstName} ${p.lastName}»`);
      commit();
    }
  }, [audit, commit]);

  /* ── دستور کار ──────────────────────────────────────── */
  const issueParts = useCallback((wo: WorkOrder) => {
    for (const pu of wo.partsUsed) {
      const p = dbRef.current.parts.find((x) => x.id === pu.partId);
      if (!p) continue;
      p.stock = Math.max(0, p.stock - pu.qty);
      dbRef.current.stockTx.unshift({
        id: uid('tx'), partId: p.id, warehouseId: p.warehouseId, kind: 'consume', qty: -pu.qty,
        ref: wo.number, date: wo.actualDate, byId: person?.id || 'p-09', note: 'مصرف در دستور کار',
        createdAt: `${todayStr()} ${nowTime()}`,
      });
    }
  }, [person]);

  const calcNextDue = (plan: PMPlan, fromDate: string) => {
    switch (plan.freq) {
      case 'daily': return addDaysJ(fromDate, plan.interval);
      case 'weekly': return addDaysJ(fromDate, 7 * plan.interval);
      case 'monthly': return addMonthsJ(fromDate, plan.interval);
      case 'quarterly': return addMonthsJ(fromDate, 3 * plan.interval);
      case 'semiannual': return addMonthsJ(fromDate, 6 * plan.interval);
      case 'yearly': return addMonthsJ(fromDate, 12 * plan.interval);
      case 'hourly': {
        const last = dbRef.current.meterReadings.filter((r) => r.assetId === plan.equipmentId).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
        plan.nextDueMeter = (last?.value || 0) + plan.interval;
        return addMonthsJ(fromDate, 1);
      }
      default: return addMonthsJ(fromDate, plan.interval || 1);
    }
  };

  const saveWorkOrder = useCallback((wo: WorkOrder, isNew: boolean) => {
    if (isNew) {
      if (!wo.number) wo.number = nextNumber(wo.type);
      wo.createdAt = `${todayStr()} ${nowTime()}`; // تاریخ ثبت سیستم — همیشه امروز
      wo.createdBy = person?.id || 'sys';
      dbRef.current.workOrders.unshift(wo);
      audit('create', 'WorkOrder', wo.number, `ایجاد ${wo.type === 'EM' ? 'تعمیر اضطراری' : wo.type === 'PM' ? 'نت پیشگیرانه' : wo.type === 'CM' ? 'تعمیر اصلاحی' : 'درخواست'} — تاریخ واقعی: ${wo.actualDate}`);
    } else {
      const i = dbRef.current.workOrders.findIndex((x) => x.id === wo.id);
      const old = dbRef.current.workOrders[i];
      if (old && old.actualDate !== wo.actualDate) {
        audit('date', 'WorkOrder', wo.number, 'تغییر تاریخ واقعی', old.actualDate, wo.actualDate);
      }
      if (old && old.plannedDate !== wo.plannedDate) {
        audit('date', 'WorkOrder', wo.number, 'تغییر تاریخ برنامه', old.plannedDate, wo.plannedDate);
      }
      wo.updatedAt = `${todayStr()} ${nowTime()}`;
      wo.updatedBy = person?.id || 'sys';
      dbRef.current.workOrders[i] = { ...old, ...wo };
      audit('edit', 'WorkOrder', wo.number, 'ویرایش دستور کار');
    }
    commit();
  }, [audit, commit, nextNumber, person]);

  const changeWOStatus = useCallback((id: string, statusId: string) => {
    const wo = dbRef.current.workOrders.find((x) => x.id === id);
    if (!wo) return;
    const oldName = masterName('statuses', wo.statusId);
    const newName = masterName('statuses', statusId);
    wo.statusId = statusId;
    wo.updatedAt = `${todayStr()} ${nowTime()}`;
    wo.updatedBy = person?.id || 'sys';
    if (statusId === 'st-comp') {
      wo.completedAt = `${todayStr()} ${nowTime()}`;
      if (wo.startTime && wo.endTime && !wo.downtimeMin) wo.downtimeMin = minutesBetween(wo.startTime, wo.endTime);
      issueParts(wo);
      if (wo.pmPlanId) {
        const plan = dbRef.current.pmPlans.find((p) => p.id === wo.pmPlanId);
        if (plan) {
          plan.lastDone = wo.actualDate;
          plan.nextDue = calcNextDue(plan, wo.actualDate);
        }
      }
      const a = dbRef.current.assets.find((x) => x.id === wo.equipmentId);
      if (a && (a.statusId === 'eq-down' || a.statusId === 'eq-maint')) a.statusId = 'eq-op';
    }
    if (statusId === 'st-close') wo.closedAt = `${todayStr()} ${nowTime()}`;
    if (statusId === 'st-app') wo.approvedAt = `${todayStr()} ${nowTime()}`;
    if (statusId === 'st-prog' || statusId === 'st-assign') {
      const a = dbRef.current.assets.find((x) => x.id === wo.equipmentId);
      if (a && wo.type === 'EM') a.statusId = 'eq-maint';
    }
    audit('status', 'WorkOrder', wo.number, `تغییر وضعیت: ${oldName} ← ${newName}`, oldName, newName);
    commit();
  }, [audit, commit, issueParts, masterName, person]);

  const completeWO = useCallback((id: string, patch: Partial<WorkOrder>) => {
    const wo = dbRef.current.workOrders.find((x) => x.id === id);
    if (!wo) return;
    Object.assign(wo, patch);
    if (patch.startTime && patch.endTime) wo.downtimeMin = minutesBetween(patch.startTime, patch.endTime);
    changeWOStatus(id, 'st-comp');
  }, [changeWOStatus]);

  /* ── کنتور ──────────────────────────────────────────── */
  const addMeterReading = useCallback((r: Omit<MeterReading, 'id'>) => {
    dbRef.current.meterReadings.push({ ...r, id: uid('mr') });
    const a = dbRef.current.assets.find((x) => x.id === r.assetId);
    audit('create', 'MeterReading', a?.code, `ثبت قرائت کنتور: ${faNum(r.value)} ${a?.meterUnit || ''}`);
    commit();
  }, [audit, commit]);

  /* ── انبار (موجودی فقط با تراکنش تغییر می‌کند) ─────── */
  const stockMove = useCallback((tx: Omit<StockTx, 'id' | 'createdAt'>): string | null => {
    const p = dbRef.current.parts.find((x) => x.id === tx.partId);
    if (!p) return 'قطعه انتخاب‌شده یافت نشد.';
    if (tx.kind !== 'adjust' && (!tx.qty || tx.qty <= 0)) return 'تعداد باید بزرگ‌تر از صفر باشد.';
    const available = p.stock - p.reserved;
    switch (tx.kind) {
      case 'receipt': p.stock += tx.qty; break;
      case 'return': p.stock += tx.qty; break;
      case 'issue':
        if (tx.qty > available) return `موجودی قابل تخصیص کافی نیست (موجودی آزاد: ${faNum(available)} ${p.unit}).`;
        p.stock -= tx.qty; break;
      case 'consume':
        if (tx.qty > p.stock) return `موجودی کافی نیست (موجودی: ${faNum(p.stock)} ${p.unit}).`;
        p.stock -= tx.qty; break;
      case 'reserve':
        if (tx.qty > available) return 'موجودی آزاد برای رزرو کافی نیست.';
        p.reserved += tx.qty; break;
      case 'adjust': p.stock = Math.max(0, tx.qty); break;
      case 'transfer': p.warehouseId = tx.warehouseId; break;
    }
    dbRef.current.stockTx.unshift({ ...tx, id: uid('tx'), createdAt: `${todayStr()} ${nowTime()}` });
    audit('stock', 'Stock', p.code, `${tx.kind === 'receipt' ? 'رسید' : tx.kind === 'issue' ? 'حواله' : tx.kind === 'consume' ? 'مصرف' : tx.kind === 'reserve' ? 'رزرو' : tx.kind === 'return' ? 'برگشت' : tx.kind === 'adjust' ? 'اصلاح موجودی' : 'انتقال'} — ${faNum(Math.abs(tx.kind === 'adjust' ? tx.qty : tx.qty))} ${p.unit}`, undefined, String(p.stock));
    commit();
    return null;
  }, [audit, commit]);

  const savePart = useCallback((p: Part, isNew: boolean) => {
    if (isNew) {
      p.code = p.code || nextNumber('PT');
      p.createdAt = `${todayStr()} ${nowTime()}`;
      p.createdBy = person?.id || 'sys';
      dbRef.current.parts.unshift(p);
      audit('create', 'Part', p.code, `ثبت قطعه «${p.name}»`);
    } else {
      const i = dbRef.current.parts.findIndex((x) => x.id === p.id);
      dbRef.current.parts[i] = { ...dbRef.current.parts[i], ...p };
      audit('edit', 'Part', p.code, `ویرایش قطعه «${p.name}»`);
    }
    commit();
  }, [audit, commit, nextNumber, person]);

  /* ── PM ─────────────────────────────────────────────── */
  const savePMPlan = useCallback((p: PMPlan, isNew: boolean) => {
    if (isNew) {
      p.code = p.code || nextNumber('PM');
      p.createdAt = `${todayStr()} ${nowTime()}`;
      p.createdBy = person?.id || 'sys';
      dbRef.current.pmPlans.unshift(p);
      audit('create', 'PMPlan', p.code, `تعریف برنامه PM «${p.name}»`);
    } else {
      const i = dbRef.current.pmPlans.findIndex((x) => x.id === p.id);
      const old = dbRef.current.pmPlans[i];
      if (old && old.nextDue !== p.nextDue) audit('date', 'PMPlan', p.code, 'تغییر تاریخ سررسید (Reschedule)', old.nextDue, p.nextDue);
      dbRef.current.pmPlans[i] = { ...old, ...p };
      audit('edit', 'PMPlan', p.code, `ویرایش برنامه «${p.name}»`);
    }
    commit();
  }, [audit, commit, nextNumber, person]);

  const executePM = useCallback((planId: string, actualDate: string): WorkOrder => {
    const plan = dbRef.current.pmPlans.find((p) => p.id === planId)!;
    const a = dbRef.current.assets.find((x) => x.id === plan.equipmentId);
    const wo: WorkOrder = {
      id: uid('wo'), number: '', type: 'PM', subtypeId: 'mt-2',
      equipmentId: plan.equipmentId, unitId: a?.unitId || 'u-6',
      creatorId: person?.id || 'p-08', responsibleId: 'p-02',
      technicianId: plan.technicianId, teamId: plan.teamId,
      priorityId: plan.priorityId, statusId: 'st-assign',
      plannedDate: plan.nextDue, actualDate,
      downtimeMin: 0, description: `اجرای ${plan.name} — طبق برنامه ${plan.code}`,
      partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
      pmPlanId: plan.id, createdAt: '', createdBy: '',
    };
    saveWorkOrder(wo, true);
    if (diffDays(actualDate, plan.nextDue) > 0) {
      audit('date', 'PMPlan', plan.code, `تأخیر در اجرای PM: ${faNum(diffDays(actualDate, plan.nextDue))} روز`, plan.nextDue, actualDate);
    }
    plan.lastDone = actualDate;
    plan.nextDue = calcNextDue(plan, actualDate);
    commit();
    return wo;
  }, [audit, commit, person, saveWorkOrder]);

  /* ── درخواست‌ها ─────────────────────────────────────── */
  const addRequest = useCallback((r: MaintenanceRequest, isNew: boolean) => {
    if (isNew) {
      if (!r.number) r.number = nextNumber('REQ');
      r.createdAt = `${todayStr()} ${nowTime()}`;
      r.createdBy = person?.id || 'sys';
      dbRef.current.requests.unshift(r);
      audit('create', 'Request', r.number, 'ثبت درخواست تعمیر');
    } else {
      const i = dbRef.current.requests.findIndex((x) => x.id === r.id);
      dbRef.current.requests[i] = { ...dbRef.current.requests[i], ...r };
    }
    commit();
  }, [audit, commit, nextNumber, person]);

  const convertRequest = useCallback((reqId: string): string => {
    const r = dbRef.current.requests.find((x) => x.id === reqId)!;
    const a = dbRef.current.assets.find((x) => x.id === r.equipmentId);
    const wo: WorkOrder = {
      id: uid('wo'), number: '', type: 'CM', subtypeId: 'mt-7',
      equipmentId: r.equipmentId, unitId: a?.unitId || r.unitId,
      requesterId: r.requesterId, creatorId: person?.id || 'p-08',
      priorityId: r.priorityId, statusId: 'st-sub',
      plannedDate: todayStr(), actualDate: todayStr(), downtimeMin: 0,
      description: `ناشی از درخواست ${r.number}: ${r.description}`,
      partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
      requestId: r.id, createdAt: '', createdBy: '',
    };
    saveWorkOrder(wo, true);
    r.statusId = 'st-conv';
    r.woId = wo.id;
    audit('create', 'Request', r.number, `تبدیل درخواست به دستور کار ${wo.number}`);
    commit();
    return wo.number;
  }, [audit, commit, person, saveWorkOrder]);

  /* ── چک‌لیست ────────────────────────────────────────── */
  const addChecklistResult = useCallback((r: ChecklistResult): string | null => {
    r.id = uid('cr');
    r.createdAt = `${todayStr()} ${nowTime()}`;
    dbRef.current.checklistResults.unshift(r);
    const cl = dbRef.current.checklists.find((c) => c.id === r.checklistId);
    audit('create', 'Checklist', cl?.name, `ثبت نتیجه چک‌لیست برای تجهیز — اقلام NOK: ${faNum(r.nokCount)}`);
    if (r.nokCount > 0) {
      // Business Rule: NOK → ایجاد خودکار دستور کار CM
      const a = dbRef.current.assets.find((x) => x.id === r.assetId);
      const wo: WorkOrder = {
        id: uid('wo'), number: '', type: 'CM', subtypeId: 'mt-7',
        equipmentId: r.assetId, unitId: a?.unitId || 'u-6',
        creatorId: person?.id || 'p-08', priorityId: 'pr-2', statusId: 'st-sub',
        plannedDate: todayStr(), actualDate: r.date, downtimeMin: 0,
        description: `ایجاد خودکار به‌دلیل ثبت ${faNum(r.nokCount)} مورد NOK در چک‌لیست «${cl?.name}»`,
        partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
        checklistResultId: r.id, createdAt: '', createdBy: '',
      };
      saveWorkOrder(wo, true);
      r.woId = wo.id;
      commit();
      return wo.number;
    }
    commit();
    return null;
  }, [audit, commit, person, saveWorkOrder]);

  /* ── اعلان‌ها، داشبورد، پشتیبان‌گیری ────────────────── */
  const markNotif = useCallback((id?: string) => {
    if (id) dbRef.current.notifications.find((n) => n.id === id)!.read = true;
    else dbRef.current.notifications.forEach((n) => (n.read = true));
    commit();
  }, [commit]);

  const setLayout = useCallback((l: DB['dashboardLayout']) => {
    dbRef.current.dashboardLayout = l;
    commit();
  }, [commit]);

  const backup = useCallback(() => {
    downloadJSON(`nipco-backup-${todayStr().replace(/\//g, '-')}.json`, dbRef.current);
    audit('export', 'Backup', undefined, 'پشتیبان‌گیری کامل از دیتابیس');
    commit();
  }, [audit, commit]);

  const restore = useCallback((json: string): string | null => {
    try {
      const data = JSON.parse(json) as DB;
      if (!data || data.version !== 1 || !Array.isArray(data.workOrders) || !data.masters) return 'فایل انتخابی یک پشتیبان معتبر نیپکو نیست.';
      audit('restore', 'Backup', undefined, 'بازیابی دیتابیس از فایل پشتیبان (Restore)');
      dbRef.current = data;
      commit();
      return null;
    } catch {
      return 'خواندن فایل ناموفق بود — فایل JSON معتبر نیست.';
    }
  }, [audit, commit]);

  const archiveYear = useCallback((jy: number): number => {
    const prefix = `${jy}/`;
    let n = 0;
    for (const wo of dbRef.current.workOrders) {
      if (wo.actualDate.startsWith(prefix) && !wo.archived) {
        wo.archived = true;
        n++;
      }
    }
    audit('archive', 'Archive', String(jy), `آرشیو ${faNum(n)} دستور کار سال ${faNum(jy)} — همچنان قابل جستجو و گزارش‌گیری`);
    commit();
    return n;
  }, [audit, commit]);

  const resetDemo = useCallback(() => {
    localStorage.removeItem(DB_KEY);
    dbRef.current = buildSeed();
    commit();
  }, [commit]);

  const api: Ctx = {
    db, session: sesUser, person, role, toasts, toast, dismiss,
    login, logout, can, audit, commit, nextNumber, masterName, personName,
    saveMaster, deleteMaster, saveAsset, deleteAsset, savePerson, deletePerson,
    saveWorkOrder, changeWOStatus, completeWO, addMeterReading, stockMove, savePart,
    savePMPlan, executePM, addRequest, convertRequest, addChecklistResult,
    markNotif, setLayout, backup, restore, archiveYear, resetDemo,
  };
  void rev;
  return <StoreCtx.Provider value={api}>{children}</StoreCtx.Provider>;
}

/* ════════ توابع کمکی (Selectors و KPI) ════════ */

export const WO_OPEN = ['st-draft', 'st-sub', 'st-app', 'st-assign', 'st-prog', 'st-wpart', 'st-wprod', 'st-hold'];

export function woCost(wo: WorkOrder) {
  const parts = wo.partsUsed.reduce((s, p) => s + p.cost, 0);
  return { parts, labor: wo.laborCost, contractor: wo.contractorCost, other: wo.otherCost, total: parts + wo.laborCost + wo.contractorCost + wo.otherCost };
}

export function statusMeta(db: DB, statusId: string) {
  const s = db.masters.statuses.find((x) => x.id === statusId);
  return { name: s?.name || '—', kind: s?.extra?.kind || 'muted' };
}

export function priorityMeta(db: DB, id?: string) {
  const p = db.masters.priorities.find((x) => x.id === id);
  return { name: p?.name || '—', color: p?.extra?.color || 'muted', rank: +(p?.extra?.rank || 9) };
}

export function pmState(plan: PMPlan): { state: 'overdue' | 'due' | 'ok'; days: number } {
  const days = diffDays(plan.nextDue, todayStr()); // مثبت یعنی گذشته
  if (!plan.active) return { state: 'ok', days };
  if (days > 0) return { state: 'overdue', days };
  if (days <= 7) return { state: 'due', days: -days };
  return { state: 'ok', days: -days };
}

export function equipmentHealth(db: DB, assetId: string): { score: number; level: 'خوب' | 'متوسط' | 'بحرانی'; color: string } {
  const now = todayStr();
  const from90 = addDaysJ(now, -90);
  const wos = db.workOrders.filter((w) => w.equipmentId === assetId && !w.archived && w.actualDate >= from90);
  const em = wos.filter((w) => w.type === 'EM').length;
  const cm = wos.filter((w) => w.type === 'CM').length;
  const down = wos.reduce((s, w) => s + w.downtimeMin, 0);
  const open = wos.filter((w) => WO_OPEN.includes(w.statusId)).length;
  const overduePm = db.pmPlans.filter((p) => p.equipmentId === assetId && p.active && pmState(p).state === 'overdue').length;
  const penalty = em * 14 + cm * 5 + down / 45 + open * 4 + overduePm * 8;
  const score = Math.round(Math.max(6, Math.min(100, 100 - penalty)));
  if (score >= 72) return { score, level: 'خوب', color: '#3e8e4e' };
  if (score >= 45) return { score, level: 'متوسط', color: '#b3820f' };
  return { score, level: 'بحرانی', color: '#c23b2e' };
}

export function computeKPIs(db: DB, from: string, to: string) {
  const wos = db.workOrders.filter((w) => !w.archived && w.actualDate >= from && w.actualDate <= to);
  const done = wos.filter((w) => ['st-comp', 'st-close'].includes(w.statusId));
  const em = wos.filter((w) => w.type === 'EM');
  const cm = wos.filter((w) => w.type === 'CM');
  const pm = wos.filter((w) => w.type === 'PM');
  const downtime = done.reduce((s, w) => s + w.downtimeMin, 0);
  const repairs = done.filter((w) => w.type === 'EM' || w.type === 'CM');
  const days = Math.max(1, diffDays(to, from) + 1);
  const assetCount = db.assets.filter((a) => !a.archived).length;
  const pmOnTime = pm.filter((w) => w.actualDate <= w.plannedDate).length;
  const cost = done.reduce((s, w) => s + woCost(w).total, 0);
  const backlog = db.workOrders.filter((w) => !w.archived && WO_OPEN.includes(w.statusId)).length;
  return {
    total: wos.length, em: em.length, cm: cm.length, pm: pm.length, done: done.length, backlog,
    downtimeMin: downtime,
    mttr: repairs.length ? downtime / repairs.length : 0,
    mtbf: em.length ? (assetCount * days * 1440 - downtime) / em.length / 1440 : 0,
    pmCompliance: pm.length ? Math.round((pmOnTime / pm.length) * 100) : 100,
    emPct: wos.length ? Math.round((em.length / wos.length) * 100) : 0,
    cost,
    openEM: db.workOrders.filter((w) => w.type === 'EM' && !w.archived && WO_OPEN.includes(w.statusId)).length,
  };
}

export function monthTrend(db: DB, months: number) {
  const now = todayStr();
  const out: { key: string; label: string; PM: number; CM: number; EM: number; downtime: number; cost: number }[] = [];
  for (let m = months - 1; m >= 0; m--) {
    const d = parseJ(addMonthsJ(now, -m))!;
    const key = jStr(d.jy, d.jm, 1).slice(0, 7);
    const J_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    out.push({ key, label: J_MONTHS[d.jm - 1], PM: 0, CM: 0, EM: 0, downtime: 0, cost: 0 });
  }
  for (const w of db.workOrders) {
    if (w.archived || w.type === 'REQ') continue;
    const k = w.actualDate.slice(0, 7);
    const b = out.find((x) => x.key === k);
    if (b) {
      b[w.type] += 1;
      b.downtime += w.downtimeMin;
      if (['st-comp', 'st-close'].includes(w.statusId)) b.cost += woCost(w).total;
    }
  }
  return out;
}

export function searchAll(db: DB, q: string) {
  const s = normalizeFa(q).toLowerCase();
  if (s.length < 2) return [];
  const has = (v?: string) => v && normalizeFa(v).toLowerCase().includes(s);
  const res: { kind: string; label: string; sub: string; route: string }[] = [];
  for (const a of db.assets.filter((x) => !x.archived)) {
    if (has(a.name) || has(a.code) || has(a.serialNo) || has(a.assetNo)) res.push({ kind: 'تجهیز', label: a.name, sub: a.code, route: `#/equipment/${a.id}` });
  }
  for (const w of db.workOrders) {
    if (has(w.number) || has(w.description)) res.push({ kind: w.type === 'PM' ? 'PM' : w.type === 'EM' ? 'EM' : w.type === 'CM' ? 'CM' : 'درخواست', label: w.number, sub: w.description.slice(0, 40), route: `#/workorders?open=${w.id}` });
  }
  for (const p of db.parts) {
    if (has(p.name) || has(p.code) || has(p.brand)) res.push({ kind: 'قطعه', label: p.name, sub: p.code, route: '#/parts' });
  }
  for (const p of db.persons) {
    if (has(`${p.firstName} ${p.lastName}`) || has(p.personnelCode)) res.push({ kind: 'شخص', label: `${p.firstName} ${p.lastName}`, sub: p.code, route: '#/admin?tab=persons' });
  }
  return res.slice(0, 12);
}

export function visibleAssets(db: DB, role: Role | null): Asset[] {
  const list = db.assets.filter((a) => !a.archived);
  if (!role || role.scope === 'all') return list;
  return list.filter((a) => (role.unitIds || []).includes(a.unitId));
}
