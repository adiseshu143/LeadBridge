import { eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import { demoGetDashboardCharts } from "@/lib/demo/store";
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
        demoGetDashboardCharts(userId),
        "Dashboard charts retrieved."
      );
    }

    const db = getDb();

    const [byCountry, byIndustry, byVerification, acquisitionTrend] =
      await Promise.all([
        db
          .select({
            name: buyers.country,
            value: sql<number>`count(*)::int`,
          })
          .from(buyers)
          .where(eq(buyers.userId, userId))
          .groupBy(buyers.country)
          .orderBy(sql`count(*) desc`)
          .limit(10),
        db
          .select({
            name: sql<string>`coalesce(${buyers.industry}, 'Unspecified')`,
            value: sql<number>`count(*)::int`,
          })
          .from(buyers)
          .where(eq(buyers.userId, userId))
          .groupBy(sql`coalesce(${buyers.industry}, 'Unspecified')`)
          .orderBy(sql`count(*) desc`)
          .limit(8),
        db
          .select({
            name: buyers.verificationStatus,
            value: sql<number>`count(*)::int`,
          })
          .from(buyers)
          .where(eq(buyers.userId, userId))
          .groupBy(buyers.verificationStatus),
        db
          .select({
            date: sql<string>`to_char(date_trunc('month', ${buyers.createdAt}), 'YYYY-MM')`,
            count: sql<number>`count(*)::int`,
          })
          .from(buyers)
          .where(eq(buyers.userId, userId))
          .groupBy(sql`date_trunc('month', ${buyers.createdAt})`)
          .orderBy(sql`date_trunc('month', ${buyers.createdAt}) asc`)
          .limit(12),
      ]);

    return jsonSuccess(
      {
        byCountry,
        byIndustry,
        byVerification,
        acquisitionTrend,
      },
      "Dashboard charts retrieved."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
