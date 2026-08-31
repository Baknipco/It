/* مدل داده سامانه NIPCO CMMS/EAM — معادل ERD دیتابیس */

export interface MasterItem {
  id: string;
  code: string;
  name: string;
  parentId?: string;
  /** فیلدهای پویا: رنگ وضعیت، بازه شیفت، حداقل/حداکثر موجودی و... */
  extra?: Record<string, string>;
  active: boolean;
  sortOrder?: number;
  archived?: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
}

/** کلیدهای Master Data پویا */
export type MasterKey =
  | 'companies' | 'sites' | 'departments' | 'units'
  | 'positions' | 'skills' | 'teams' | 'shifts'
  | 'equipmentGroups' | 'equipmentTypes'
  | 'partGroups' | 'warehouses'
  | 'failureTypes' | 'failureModes' | 'failureCauses'
  | 'priorities' | 'statuses' | 'maintenanceTypes' | 'contractors';

export interface Person {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  personnelCode: string;
  mobile?: string;
  email?: string;
  unitId?: string;
  positionId?: string;
  specialtyId?: string; // skill
  teamId?: string;
  shiftId?: string;
  kind: 'technician' | 'operator' | 'supervisor' | 'manager' | 'planner' | 'warehouse' | 'contractor';
  active: boolean;
  skillIds: string[];
  certificates?: string[];
  createdAt: string;
  createdBy: string;
}

export interface User {
  id: string;
  username: string;
  password: string; // در نسخه production باید hash شود
  personId: string;
  roleId: string;
  active: boolean;
}

export interface Role {
  id: string;
  name: string;
  perms: string[];
  scope: 'all' | 'units';
  unitIds?: string[];
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  serialNo?: string;
  assetNo?: string;
  manufacturer?: string;
  model?: string;
  capacity?: string;
  groupId: string;
  typeId: string;
  unitId: string;
  location?: string;
  criticality: 'A' | 'B' | 'C';
  statusId: string;
  installDate?: string;
  commissionDate?: string;
  warrantyUntil?: string;
  supplier?: string;
  parentAssetId?: string;
  meterEnabled: boolean;
  meterType?: 'hour' | 'km' | 'cycle' | 'production';
  meterUnit?: string;
  customFields?: Record<string, string>;
  archived?: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt?: string;
}

export interface MeterReading {
  id: string;
  assetId: string;
  date: string;
  value: number;
  by: string;
  note?: string;
}

export interface Checklist {
  id: string;
  code: string;
  name: string;
  category: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export type ItemType = 'oknok' | 'yesno' | 'passfail' | 'numeric' | 'text' | 'date';

export interface ChecklistItem {
  id: string;
  checklistId: string;
  title: string;
  type: ItemType;
  order: number;
  mandatory: boolean;
  unit?: string;
  min?: number;
  max?: number;
  normalMax?: number;
  warnMax?: number;
}

export interface ChecklistResult {
  id: string;
  checklistId: string;
  assetId: string;
  date: string; // تاریخ واقعی انجام
  byId: string;
  answers: Record<string, string>;
  nokCount: number;
  woId?: string;
  createdAt: string;
}

export interface Part {
  id: string;
  code: string;
  name: string;
  groupId: string;
  brand?: string;
  manufacturer?: string;
  mpn?: string;
  unit: string;
  warehouseId: string;
  bin?: string;
  min: number;
  max: number;
  reorderPoint: number;
  stock: number;
  reserved: number;
  price: number;
  supplier?: string;
  archived?: boolean;
  createdAt: string;
  createdBy: string;
}

export type TxKind = 'receipt' | 'issue' | 'transfer' | 'return' | 'adjust' | 'consume' | 'reserve';

export interface StockTx {
  id: string;
  partId: string;
  warehouseId: string;
  kind: TxKind;
  qty: number; // مثبت = ورود، منفی = خروج
  ref?: string; // شماره WO یا سند
  date: string;
  byId: string;
  note?: string;
  createdAt: string;
}

export type WOType = 'PM' | 'EM' | 'CM' | 'REQ';

export interface PartUsage {
  partId: string;
  qty: number;
  cost: number;
}

export interface WorkOrder {
  id: string;
  number: string;
  type: WOType;
  subtypeId?: string; // نوع تعمیر از maintenanceTypes
  equipmentId: string;
  unitId: string;
  requesterId?: string;
  creatorId: string;
  responsibleId?: string;
  technicianId?: string;
  teamId?: string;
  shiftId?: string;
  priorityId: string;
  statusId: string;
  plannedDate: string;
  actualDate: string; // تاریخ واقعی خرابی/انجام — می‌تواند گذشته باشد
  startTime?: string;
  endTime?: string;
  downtimeMin: number;
  lostProduction?: string;
  failureTypeId?: string;
  failureModeId?: string;
  failureCauseId?: string;
  rootCause?: string;
  whys?: string[]; // تحلیل 5 چرا
  description: string;
  action?: string;
  result?: string;
  safetyNote?: string;
  partsUsed: PartUsage[];
  laborCost: number;
  contractorCost: number;
  otherCost: number;
  pmPlanId?: string;
  requestId?: string; // WO ناشی از درخواست
  checklistResultId?: string;
  completedAt?: string;
  approvedAt?: string;
  closedAt?: string;
  archived?: boolean;
  createdAt: string; // تاریخ ثبت در سیستم — همیشه «امروز»
  createdBy: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type PMFreq = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | 'hourly' | 'custom';

export interface PMPlan {
  id: string;
  code: string;
  name: string;
  equipmentId: string;
  checklistId?: string;
  freq: PMFreq;
  interval: number; // هر چند واحد (روز/ماه/ساعت)
  startDate: string;
  lastDone?: string;
  nextDue: string;
  nextDueMeter?: number;
  technicianId?: string;
  teamId?: string;
  durationMin: number;
  instructions?: string;
  priorityId: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface MaintenanceRequest {
  id: string;
  number: string;
  date: string;
  requesterId: string;
  unitId: string;
  location?: string;
  equipmentId: string;
  description: string;
  priorityId: string;
  statusId: string;
  photoNames: string[];
  woId?: string;
  createdAt: string;
  createdBy: string;
}

export interface Attachment {
  id: string;
  assetId?: string;
  woId?: string;
  name: string;
  kind: string;
  size?: number;
  dataUrl?: string;
  uploadedAt: string;
  byId: string;
}

export interface AuditLog {
  id: string;
  at: string; // YYYY/MM/DD HH:MM
  userId: string;
  userName: string;
  action: 'create' | 'edit' | 'delete' | 'status' | 'date' | 'approve' | 'close' | 'login' | 'logout' | 'restore' | 'archive' | 'import' | 'export' | 'stock';
  entity: string;
  ref?: string;
  details?: string;
  oldVal?: string;
  newVal?: string;
}

export interface AppNotification {
  id: string;
  kind: 'pm-due' | 'pm-overdue' | 'em' | 'wo' | 'assign' | 'low-stock' | 'warranty' | 'approval';
  text: string;
  ref?: string;
  route?: string;
  read: boolean;
  at: string;
}

export interface NumberingRule {
  prefix: string;
  pad: number;
}

export interface DB {
  version: number;
  masters: Record<MasterKey, MasterItem[]>;
  persons: Person[];
  users: User[];
  roles: Role[];
  assets: Asset[];
  meterReadings: MeterReading[];
  checklists: Checklist[];
  checklistItems: ChecklistItem[];
  checklistResults: ChecklistResult[];
  parts: Part[];
  stockTx: StockTx[];
  workOrders: WorkOrder[];
  pmPlans: PMPlan[];
  requests: MaintenanceRequest[];
  attachments: Attachment[];
  auditLogs: AuditLog[];
  notifications: AppNotification[];
  sequences: Record<string, number>;
  numbering: Record<string, NumberingRule>;
  dashboardLayout: { visible: string[]; order: string[] };
  savedViews: { id: string; name: string; route: string; filters: Record<string, string> }[];
}
