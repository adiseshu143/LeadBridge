import { desc, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, exportHistory, importHistory } from "@/lib/db/schema";
import { demoGetDashboardStats } from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
} from "@/lib/security/api-response";

export async function GET() {
  try {
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const userId = authResult.user.id;
    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      return jsonSuccess(
        demoGetDashboardStats(userId),
        "Dashboard statistics retrieved."
      );
    }

    const db = getDb();
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      aggregateRows,
      recentBuyers,
      recentImports,
      recentExports,
      topCountries,
    ] = await Promise.all([
      db
        .select({
          totalBuyers: sql<number>`count(*)::int`,
          totalCompanies: sql<number>`count(distinct lower(${buyers.companyName}))::int`,
          countriesCovered: sql<number>`count(distinct ${buyers.country})::int`,
          verifiedBuyers: sql<number>`count(*) filter (where ${buyers.verificationStatus} = 'Verified')::int`,
          pendingVerification: sql<number>`count(*) filter (where ${buyers.verificationStatus} = 'Pending')::int`,
          addedThisMonth: sql<number>`count(*) filter (where ${buyers.createdAt} >= ${startOfMonth})::int`,
        })
        .from(buyers)
        .where(eq(buyers.userId, userId)),
      db
        .select()
        .from(buyers)
        .where(eq(buyers.userId, userId))
        .orderBy(desc(buyers.createdAt))
        .limit(5),
      db
        .select()
        .from(importHistory)
        .where(eq(importHistory.userId, userId))
        .orderBy(desc(importHistory.createdAt))
        .limit(5),
      db
        .select()
        .from(exportHistory)
        .where(eq(exportHistory.userId, userId))
        .orderBy(desc(exportHistory.createdAt))
        .limit(5),
      db
        .select({
          country: buyers.country,
          count: sql<number>`count(*)::int`,
        })
        .from(buyers)
        .where(eq(buyers.userId, userId))
        .groupBy(buyers.country)
        .orderBy(sql`count(*) desc`)
        .limit(6),
    ]);

    const stats = aggregateRows[0] ?? {
      totalBuyers: 0,
      totalCompanies: 0,
      countriesCovered: 0,
      verifiedBuyers: 0,
      pendingVerification: 0,
      addedThisMonth: 0,
    };

    return jsonSuccess(
      {
        stats,
        recentBuyers,
        recentImports,
        recentExports,
        topCountries,
      },
      "Dashboard statistics retrieved."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
