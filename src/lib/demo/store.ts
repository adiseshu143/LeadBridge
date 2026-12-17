import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import bcrypt from "bcryptjs";
import { FICTIONAL_BUYERS } from "@/lib/db/fictional-buyers";
import type { ExistingBuyerIndex } from "@/lib/import/parser";
import {
  buyerInputSchema,
  prepareBuyerDbValues,
} from "@/lib/validations/buyer";
import { buildDuplicateKeys } from "@/lib/validations/cleaning";
import type { BuyerRecord } from "@/types";

export const DEMO_USER_EMAIL = "demo@leadbridge.example.com";
export const DEMO_USER_DEFAULT_PASSWORD = "LeadBridgeDemo1!";

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  companyName: string | null;
  role: string;
  defaultExportFormat: string;
  defaultCountry: string;
  defaultPaginationSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface DemoSavedList {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoSavedListBuyer {
  id: string;
  listId: string;
  buyerId: string;
  addedAt: string;
}

export interface DemoImportHistory {
  id: string;
  userId: string;
  fileName: string;
  fileType: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  duplicateRecords: number;
  importedRecords: number;
  failedRecords: number;
  duplicateStrategy: string;
  status: string;
  errorSummary: Array<{ row: number; reason: string }>;
  createdAt: string;
}

export interface DemoExportHistory {
  id: string;
  userId: string;
  fileName: string;
  format: string;
  appliedFilters: Record<string, unknown>;
  selectedColumns: string[];
  recordCount: number;
  createdAt: string;
}

export interface DemoActivityLog {
  id: string;
  userId: string;
  buyerId: string | null;
  activityType: string;
  recordCount: number;
  description: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

interface DemoBuyerInternal extends Omit<BuyerRecord, "createdAt" | "updatedAt"> {
  createdAt: string;
  updatedAt: string;
}

interface DemoStoreData {
  users: DemoUser[];
  buyers: DemoBuyerInternal[];
  savedLists: DemoSavedList[];
  savedListBuyers: DemoSavedListBuyer[];
  importHistory: DemoImportHistory[];
  exportHistory: DemoExportHistory[];
  activityLogs: DemoActivityLog[];
}

function resolveDemoDir(): string {
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), ".leadbridge-demo");
  }
  return path.join(process.cwd(), ".leadbridge-demo");
}

const DEMO_DIR = resolveDemoDir();
const DEMO_FILE = path.join(DEMO_DIR, "store.json");

const globalForDemo = globalThis as unknown as {
  demoStore?: DemoStoreData;
};

function createInitialStore(): DemoStoreData {
  const now = new Date().toISOString();
  const demoUserId = "00000000-0000-4000-8000-000000000001";
  const passwordHash = bcrypt.hashSync(DEMO_USER_DEFAULT_PASSWORD, 10);

  const demoUser: DemoUser = {
    id: demoUserId,
    name: "Demo Recruiter",
    email: DEMO_USER_EMAIL,
    passwordHash,
    companyName: "LeadBridge Demo Agency (Fictional)",
    role: "member",
    defaultExportFormat: "xlsx",
    defaultCountry: "United States",
    defaultPaginationSize: 25,
    createdAt: now,
    updatedAt: now,
  };

  const buyers: DemoBuyerInternal[] = FICTIONAL_BUYERS.map((raw, idx) => {
    const parsed = buyerInputSchema.parse({
      ...raw,
      dataSource: "Manual Entry",
      notes: "Fictional local demo record (example.com).",
    });
    const prepared = prepareBuyerDbValues(parsed);
    const createdDate = new Date(Date.now() - idx * 86400 * 1000).toISOString();
    return {
      ...prepared,
      id: crypto.randomUUID(),
      userId: demoUserId,
      createdAt: createdDate,
      updatedAt: createdDate,
    };
  });

  const listId = crypto.randomUUID();
  const savedLists: DemoSavedList[] = [
    {
      id: listId,
      userId: demoUserId,
      name: "Verified Priority Buyers (Demo)",
      description: "Fictional sample list for local demo review.",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const savedListBuyers: DemoSavedListBuyer[] = buyers
    .filter((b) => b.verificationStatus === "Verified")
    .slice(0, 6)
    .map((b) => ({
      id: crypto.randomUUID(),
      listId,
      buyerId: b.id,
      addedAt: now,
    }));

  const activityLogs: DemoActivityLog[] = [
    {
      id: crypto.randomUUID(),
      userId: demoUserId,
      buyerId: null,
      activityType: "Buyers Imported",
      recordCount: buyers.length,
      description: `Initialized ${buyers.length} fictional demo buyer records`,
      metadata: { demoMode: true },
      createdAt: now,
    },
  ];

  return {
    users: [demoUser],
    buyers,
    savedLists,
    savedListBuyers,
    importHistory: [],
    exportHistory: [],
    activityLogs,
  };
}

function loadStore(): DemoStoreData {
  if (globalForDemo.demoStore) {
    return globalForDemo.demoStore;
  }

  try {
    if (fs.existsSync(DEMO_FILE)) {
      const parsed = JSON.parse(
        fs.readFileSync(DEMO_FILE, "utf-8")
      ) as DemoStoreData;
      globalForDemo.demoStore = parsed;
      return parsed;
    }
  } catch {
    // Recreate clean store if corrupted
  }

  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: DemoStoreData) {
  globalForDemo.demoStore = store;
  try {
    fs.mkdirSync(DEMO_DIR, { recursive: true });
    fs.writeFileSync(DEMO_FILE, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // Fallback gracefully to in-memory if filesystem is read-only
  }
}

function toBuyerRecord(row: DemoBuyerInternal): BuyerRecord {
  return {
    ...row,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  };
}

export function demoFindUserByEmail(email: string): DemoUser | null {
  const store = loadStore();
  return store.users.find((u) => u.email === email.toLowerCase()) ?? null;
}

export function demoFindUserById(id: string): DemoUser | null {
  const store = loadStore();
  return store.users.find((u) => u.id === id) ?? null;
}

export function demoCreateUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  companyName?: string | null;
}): DemoUser {
  const store = loadStore();
  const now = new Date().toISOString();
  const created: DemoUser = {
    id: crypto.randomUUID(),
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: input.passwordHash,
    companyName: input.companyName ?? null,
    role: "member",
    defaultExportFormat: "xlsx",
    defaultCountry: "United States",
    defaultPaginationSize: 25,
    createdAt: now,
    updatedAt: now,
  };
  store.users.push(created);
  saveStore(store);
  return created;
}

export function demoUpdateUserProfile(
  userId: string,
  updates: {
    name: string;
    companyName: string | null;
    defaultExportFormat: string;
    defaultCountry: string;
    defaultPaginationSize: number;
  }
): DemoUser | null {
  const store = loadStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  Object.assign(user, updates, { updatedAt: new Date().toISOString() });
  saveStore(store);
  return user;
}

export function demoUpdateUserPassword(
  userId: string,
  passwordHash: string
): boolean {
  const store = loadStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return false;
  user.passwordHash = passwordHash;
  user.updatedAt = new Date().toISOString();
  saveStore(store);
  return true;
}

export function demoFilterBuyers(params: {
  userId: string;
  search?: string;
  countries?: string[];
  industry?: string;
  designation?: string;
  leadStatus?: string;
  verificationStatus?: string;
  dataSource?: string;
  priority?: string;
  dateFrom?: string;
  dateTo?: string;
  listId?: string;
  ids?: string[];
}): BuyerRecord[] {
  const store = loadStore();
  const listBuyerIds =
    params.listId && params.listId !== "all"
      ? new Set(
          store.savedListBuyers
            .filter((lb) => lb.listId === params.listId)
            .map((lb) => lb.buyerId)
        )
      : null;

  return store.buyers
    .filter((b) => {
      if (b.userId !== params.userId) return false;
      if (params.ids && params.ids.length > 0 && !params.ids.includes(b.id))
        return false;
      if (
        params.countries &&
        params.countries.length > 0 &&
        !params.countries.includes(b.country)
      )
        return false;
      if (
        params.industry &&
        params.industry !== "all" &&
        b.industry !== params.industry
      )
        return false;
      if (
        params.designation &&
        params.designation !== "all" &&
        !(b.designation || "")
          .toLowerCase()
          .includes(params.designation.toLowerCase())
      )
        return false;
      if (
        params.leadStatus &&
        params.leadStatus !== "all" &&
        b.leadStatus !== params.leadStatus
      )
        return false;
      if (
        params.verificationStatus &&
        params.verificationStatus !== "all" &&
        b.verificationStatus !== params.verificationStatus
      )
        return false;
      if (
        params.dataSource &&
        params.dataSource !== "all" &&
        b.dataSource !== params.dataSource
      )
        return false;
      if (
        params.priority &&
        params.priority !== "all" &&
        b.priority !== params.priority
      )
        return false;
      if (params.dateFrom) {
        const from = new Date(params.dateFrom);
        if (!Number.isNaN(from.getTime()) && new Date(b.createdAt) < from)
          return false;
      }
      if (params.dateTo) {
        const to = new Date(params.dateTo);
        if (!Number.isNaN(to.getTime())) {
          to.setHours(23, 59, 59, 999);
          if (new Date(b.createdAt) > to) return false;
        }
      }
      if (listBuyerIds && !listBuyerIds.has(b.id)) return false;
      if (params.search && params.search.trim().length > 0) {
        const q = params.search.trim().toLowerCase();
        const hay = [
          b.companyName,
          b.contactName,
          b.businessEmail,
          b.designation,
          b.country,
          b.industry,
          b.requirementTitle,
          b.normalizedDomain,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map(toBuyerRecord);
}

export function demoQueryBuyers(params: {
  userId: string;
  search?: string;
  countries?: string[];
  industry?: string;
  designation?: string;
  leadStatus?: string;
  verificationStatus?: string;
  dataSource?: string;
  priority?: string;
  dateFrom?: string;
  dateTo?: string;
  listId?: string;
  ids?: string[];
  sortBy?: string;
  sortDir?: "asc" | "desc";
  page?: number;
  limit?: number;
}) {
  const filtered = demoFilterBuyers(params);
  const sortBy = (params.sortBy as keyof BuyerRecord) || "createdAt";
  const dir = params.sortDir === "asc" ? 1 : -1;

  filtered.sort((a, b) => {
    const va = a[sortBy];
    const vb = b[sortBy];
    if (va instanceof Date && vb instanceof Date) {
      return (va.getTime() - vb.getTime()) * dir;
    }
    return String(va ?? "").localeCompare(String(vb ?? "")) * dir;
  });

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 25));
  const total = filtered.length;
  const start = (page - 1) * limit;

  return {
    items: filtered.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function demoGetBuyerById(userId: string, id: string) {
  const store = loadStore();
  const row = store.buyers.find((b) => b.id === id && b.userId === userId);
  return row ? toBuyerRecord(row) : null;
}

export function demoFindBuyerByNormalizedEmail(
  userId: string,
  normalizedEmail: string,
  excludeId?: string
) {
  const store = loadStore();
  return (
    store.buyers.find(
      (b) =>
        b.userId === userId &&
        b.normalizedEmail === normalizedEmail &&
        b.id !== excludeId
    ) ?? null
  );
}

export function demoCreateBuyer(
  userId: string,
  values: ReturnType<typeof prepareBuyerDbValues>
): BuyerRecord {
  const store = loadStore();
  const now = new Date().toISOString();
  const created: DemoBuyerInternal = {
    ...values,
    id: crypto.randomUUID(),
    userId,
    createdAt: now,
    updatedAt: now,
  };
  store.buyers.unshift(created);
  saveStore(store);
  return toBuyerRecord(created);
}

export function demoUpdateBuyer(
  userId: string,
  id: string,
  values: Partial<ReturnType<typeof prepareBuyerDbValues>>
): BuyerRecord | null {
  const store = loadStore();
  const row = store.buyers.find((b) => b.id === id && b.userId === userId);
  if (!row) return null;
  Object.assign(row, values, { updatedAt: new Date().toISOString() });
  saveStore(store);
  return toBuyerRecord(row);
}

export function demoDeleteBuyer(userId: string, id: string) {
  const store = loadStore();
  const idx = store.buyers.findIndex((b) => b.id === id && b.userId === userId);
  if (idx === -1) return null;
  const [removed] = store.buyers.splice(idx, 1);
  store.savedListBuyers = store.savedListBuyers.filter(
    (lb) => lb.buyerId !== id
  );
  saveStore(store);
  return removed;
}

export function demoBulkUpdateBuyers(
  userId: string,
  ids: string[],
  updates: Record<string, unknown>
): number {
  const store = loadStore();
  const idSet = new Set(ids);
  let count = 0;
  const now = new Date().toISOString();
  for (const row of store.buyers) {
    if (row.userId === userId && idSet.has(row.id)) {
      Object.assign(row, updates, { updatedAt: now });
      count += 1;
    }
  }
  saveStore(store);
  return count;
}

export function demoBulkDeleteBuyers(userId: string, ids: string[]): number {
  const store = loadStore();
  const idSet = new Set(ids);
  const before = store.buyers.length;
  store.buyers = store.buyers.filter(
    (b) => !(b.userId === userId && idSet.has(b.id))
  );
  store.savedListBuyers = store.savedListBuyers.filter(
    (lb) => !idSet.has(lb.buyerId)
  );
  saveStore(store);
  return before - store.buyers.length;
}

export function demoBuildDuplicateIndex(userId: string): ExistingBuyerIndex {
  const store = loadStore();
  const byEmail = new Map<string, string>();
  const byDomainContact = new Map<string, string>();
  const byCompanyCountry = new Map<string, string>();

  for (const row of store.buyers) {
    if (row.userId !== userId) continue;
    const keys = buildDuplicateKeys({
      businessEmail: row.normalizedEmail ?? row.businessEmail,
      companyWebsite: row.companyWebsite ?? row.normalizedDomain,
      contactName: row.contactName,
      companyName: row.companyName,
      country: row.country,
    });
    if (keys.normalizedEmail && !byEmail.has(keys.normalizedEmail)) {
      byEmail.set(keys.normalizedEmail, row.id);
    }
    if (keys.domainContactKey && !byDomainContact.has(keys.domainContactKey)) {
      byDomainContact.set(keys.domainContactKey, row.id);
    }
    if (!byCompanyCountry.has(keys.companyCountryKey)) {
      byCompanyCountry.set(keys.companyCountryKey, row.id);
    }
  }
  return { byEmail, byDomainContact, byCompanyCountry };
}

export function demoAddActivity(params: {
  userId: string;
  buyerId?: string | null;
  activityType: string;
  recordCount?: number;
  description: string;
  metadata?: Record<string, unknown>;
}) {
  const store = loadStore();
  store.activityLogs.unshift({
    id: crypto.randomUUID(),
    userId: params.userId,
    buyerId: params.buyerId ?? null,
    activityType: params.activityType,
    recordCount: params.recordCount ?? 1,
    description: params.description,
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  });
  saveStore(store);
}

export function demoQueryActivity(
  userId: string,
  type: string,
  page: number,
  limit: number,
  buyerId?: string
) {
  const store = loadStore();
  const filtered = store.activityLogs.filter((a) => {
    if (a.userId !== userId) return false;
    if (buyerId && a.buyerId !== buyerId) return false;
    if (type !== "all" && a.activityType !== type) return false;
    return true;
  });
  const total = filtered.length;
  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function demoListSavedLists(userId: string) {
  const store = loadStore();
  return store.savedLists
    .filter((l) => l.userId === userId)
    .map((l) => ({
      ...l,
      buyerCount: store.savedListBuyers.filter((lb) => lb.listId === l.id)
        .length,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function demoCreateSavedList(
  userId: string,
  name: string,
  description?: string
) {
  const store = loadStore();
  const existing = store.savedLists.find(
    (l) => l.userId === userId && l.name === name
  );
  if (existing) return null;
  const now = new Date().toISOString();
  const created: DemoSavedList = {
    id: crypto.randomUUID(),
    userId,
    name,
    description: description || null,
    createdAt: now,
    updatedAt: now,
  };
  store.savedLists.unshift(created);
  saveStore(store);
  return { ...created, buyerCount: 0 };
}

export function demoGetSavedListDetail(userId: string, listId: string) {
  const store = loadStore();
  const list = store.savedLists.find(
    (l) => l.id === listId && l.userId === userId
  );
  if (!list) return null;
  const buyerIds = new Set(
    store.savedListBuyers
      .filter((lb) => lb.listId === listId)
      .map((lb) => lb.buyerId)
  );
  const buyers = store.buyers
    .filter((b) => b.userId === userId && buyerIds.has(b.id))
    .map(toBuyerRecord);
  return { list, buyers };
}

export function demoUpdateSavedList(
  userId: string,
  listId: string,
  name: string,
  description?: string | null
) {
  const store = loadStore();
  const list = store.savedLists.find(
    (l) => l.id === listId && l.userId === userId
  );
  if (!list) return null;
  list.name = name;
  if (description !== undefined) list.description = description;
  list.updatedAt = new Date().toISOString();
  saveStore(store);
  return list;
}

export function demoDeleteSavedList(userId: string, listId: string) {
  const store = loadStore();
  const idx = store.savedLists.findIndex(
    (l) => l.id === listId && l.userId === userId
  );
  if (idx === -1) return false;
  store.savedLists.splice(idx, 1);
  store.savedListBuyers = store.savedListBuyers.filter(
    (lb) => lb.listId !== listId
  );
  saveStore(store);
  return true;
}

export function demoAddBuyersToList(
  userId: string,
  listId: string,
  buyerIds: string[]
) {
  const store = loadStore();
  const list = store.savedLists.find(
    (l) => l.id === listId && l.userId === userId
  );
  if (!list) return null;
  const owned = new Set(
    store.buyers.filter((b) => b.userId === userId).map((b) => b.id)
  );
  const existing = new Set(
    store.savedListBuyers
      .filter((lb) => lb.listId === listId)
      .map((lb) => lb.buyerId)
  );
  const now = new Date().toISOString();
  let added = 0;
  for (const bId of buyerIds) {
    if (owned.has(bId) && !existing.has(bId)) {
      store.savedListBuyers.push({
        id: crypto.randomUUID(),
        listId,
        buyerId: bId,
        addedAt: now,
      });
      added += 1;
    }
  }
  list.updatedAt = now;
  saveStore(store);
  return added;
}

export function demoRemoveBuyersFromList(
  userId: string,
  listId: string,
  buyerIds: string[]
) {
  const store = loadStore();
  const list = store.savedLists.find(
    (l) => l.id === listId && l.userId === userId
  );
  if (!list) return false;
  const rm = new Set(buyerIds);
  store.savedListBuyers = store.savedListBuyers.filter(
    (lb) => !(lb.listId === listId && rm.has(lb.buyerId))
  );
  saveStore(store);
  return true;
}

export function demoGetListsForBuyer(userId: string, buyerId: string) {
  const store = loadStore();
  const listIds = new Set(
    store.savedListBuyers
      .filter((lb) => lb.buyerId === buyerId)
      .map((lb) => lb.listId)
  );
  return store.savedLists
    .filter((l) => l.userId === userId && listIds.has(l.id))
    .map((l) => ({ id: l.id, name: l.name }));
}

export function demoAddImportHistory(
  entry: Omit<DemoImportHistory, "id" | "createdAt">
) {
  const store = loadStore();
  const rec: DemoImportHistory = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  store.importHistory.unshift(rec);
  saveStore(store);
  return rec;
}

export function demoGetImportHistory(userId: string) {
  const store = loadStore();
  return store.importHistory.filter((i) => i.userId === userId).slice(0, 50);
}

export function demoAddExportHistory(
  entry: Omit<DemoExportHistory, "id" | "createdAt">
) {
  const store = loadStore();
  const rec: DemoExportHistory = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  store.exportHistory.unshift(rec);
  saveStore(store);
  return rec;
}

export function demoGetExportHistory(userId: string) {
  const store = loadStore();
  return store.exportHistory.filter((e) => e.userId === userId).slice(0, 50);
}

export function demoGetDashboardStats(userId: string) {
  const store = loadStore();
  const userBuyers = store.buyers.filter((b) => b.userId === userId);
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const companies = new Set(
    userBuyers.map((b) => b.companyName.trim().toLowerCase())
  );
  const countries = new Set(userBuyers.map((b) => b.country));
  const countryCounts = new Map<string, number>();
  for (const b of userBuyers) {
    countryCounts.set(b.country, (countryCounts.get(b.country) ?? 0) + 1);
  }

  return {
    stats: {
      totalBuyers: userBuyers.length,
      totalCompanies: companies.size,
      countriesCovered: countries.size,
      verifiedBuyers: userBuyers.filter(
        (b) => b.verificationStatus === "Verified"
      ).length,
      pendingVerification: userBuyers.filter(
        (b) => b.verificationStatus === "Pending"
      ).length,
      addedThisMonth: userBuyers.filter(
        (b) => new Date(b.createdAt) >= startOfMonth
      ).length,
    },
    recentBuyers: userBuyers
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map(toBuyerRecord),
    recentImports: store.importHistory
      .filter((i) => i.userId === userId)
      .slice(0, 5),
    recentExports: store.exportHistory
      .filter((e) => e.userId === userId)
      .slice(0, 5),
    topCountries: Array.from(countryCounts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
  };
}

export function demoGetDashboardCharts(userId: string) {
  const store = loadStore();
  const userBuyers = store.buyers.filter((b) => b.userId === userId);

  const countBy = (fn: (b: DemoBuyerInternal) => string) => {
    const map = new Map<string, number>();
    for (const b of userBuyers) {
      const k = fn(b);
      map.set(k, (map.get(k) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  };

  const monthMap = new Map<string, number>();
  for (const b of userBuyers) {
    const month = b.createdAt.slice(0, 7);
    monthMap.set(month, (monthMap.get(month) ?? 0) + 1);
  }

  return {
    byCountry: countBy((b) => b.country).slice(0, 10),
    byIndustry: countBy((b) => b.industry || "Unspecified").slice(0, 8),
    byVerification: countBy((b) => b.verificationStatus),
    acquisitionTrend: Array.from(monthMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
