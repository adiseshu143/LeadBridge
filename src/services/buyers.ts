import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, savedListBuyers } from "@/lib/db/schema";
import {
  demoBuildDuplicateIndex,
  demoQueryBuyers,
} from "@/lib/demo/store";
import type { ExistingBuyerIndex } from "@/lib/import/parser";
import { buildDuplicateKeys } from "@/lib/validations/cleaning";

export interface BuyerFilterParams {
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
}

export function buildBuyerWhereClause(params: BuyerFilterParams): SQL {
  const conditions: SQL[] = [eq(buyers.userId, params.userId)];

  if (params.ids && params.ids.length > 0) {
    conditions.push(inArray(buyers.id, params.ids));
  }

  if (params.countries && params.countries.length > 0) {
    const cleanCountries = params.countries.filter((c) => c && c !== "all");
    if (cleanCountries.length > 0) {
      conditions.push(inArray(buyers.country, cleanCountries));
    }
  }

  if (params.industry && params.industry !== "all") {
    conditions.push(eq(buyers.industry, params.industry));
  }

  if (params.designation && params.designation !== "all") {
    conditions.push(ilike(buyers.designation, `%${params.designation}%`));
  }

  if (params.leadStatus && params.leadStatus !== "all") {
    conditions.push(eq(buyers.leadStatus, params.leadStatus));
  }

  if (params.verificationStatus && params.verificationStatus !== "all") {
    conditions.push(eq(buyers.verificationStatus, params.verificationStatus));
  }

  if (params.dataSource && params.dataSource !== "all") {
    conditions.push(eq(buyers.dataSource, params.dataSource));
  }

  if (params.priority && params.priority !== "all") {
    conditions.push(eq(buyers.priority, params.priority));
  }

  if (params.dateFrom) {
    const fromDate = new Date(params.dateFrom);
    if (!Number.isNaN(fromDate.getTime())) {
      conditions.push(gte(buyers.createdAt, fromDate));
    }
  }

  if (params.dateTo) {
    const toDate = new Date(params.dateTo);
    if (!Number.isNaN(toDate.getTime())) {
      toDate.setHours(23, 59, 59, 999);
      conditions.push(lte(buyers.createdAt, toDate));
    }
  }

  if (params.search && params.search.trim().length > 0) {
    const pattern = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(buyers.companyName, pattern),
        ilike(buyers.contactName, pattern),
        ilike(buyers.businessEmail, pattern),
        ilike(buyers.designation, pattern),
        ilike(buyers.country, pattern),
        ilike(buyers.industry, pattern),
        ilike(buyers.requirementTitle, pattern),
        ilike(buyers.normalizedDomain, pattern)
      )!
    );
  }

  if (params.listId && params.listId !== "all") {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM ${savedListBuyers} WHERE ${savedListBuyers.listId} = ${params.listId} AND ${savedListBuyers.buyerId} = ${buyers.id})`
    );
  }

  return and(...conditions)!;
}

export async function queryBuyers(params: BuyerFilterParams) {
  if (!isDatabaseConfigured() && isDemoModeEnabled()) {
    return demoQueryBuyers(params);
  }

  const db = getDb();
  const where = buildBuyerWhereClause(params);
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 25));
  const offset = (page - 1) * limit;

  const sortColumnMap = {
    companyName: buyers.companyName,
    contactName: buyers.contactName,
    designation: buyers.designation,
    businessEmail: buyers.businessEmail,
    country: buyers.country,
    industry: buyers.industry,
    dataSource: buyers.dataSource,
    verificationStatus: buyers.verificationStatus,
    leadStatus: buyers.leadStatus,
    createdAt: buyers.createdAt,
  };

  const sortColumn =
    sortColumnMap[(params.sortBy as keyof typeof sortColumnMap) ?? "createdAt"] ??
    buyers.createdAt;
  const orderExpr =
    params.sortDir === "asc" ? asc(sortColumn) : desc(sortColumn);

  const [items, countRows] = await Promise.all([
    db
      .select()
      .from(buyers)
      .where(where)
      .orderBy(orderExpr)
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(buyers)
      .where(where),
  ]);

  const total = countRows[0]?.count ?? 0;

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function buildUserBuyerDuplicateIndex(
  userId: string
): Promise<ExistingBuyerIndex> {
  if (!isDatabaseConfigured() && isDemoModeEnabled()) {
    return demoBuildDuplicateIndex(userId);
  }

  const db = getDb();
  const existing = await db
    .select({
      id: buyers.id,
      companyName: buyers.companyName,
      companyWebsite: buyers.companyWebsite,
      country: buyers.country,
      contactName: buyers.contactName,
      businessEmail: buyers.businessEmail,
      normalizedEmail: buyers.normalizedEmail,
      normalizedDomain: buyers.normalizedDomain,
    })
    .from(buyers)
    .where(eq(buyers.userId, userId));

  const byEmail = new Map<string, string>();
  const byDomainContact = new Map<string, string>();
  const byCompanyCountry = new Map<string, string>();

  for (const row of existing) {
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
