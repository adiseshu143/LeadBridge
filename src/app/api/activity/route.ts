import { NextRequest } from "next/server";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { activityLogs } from "@/lib/db/schema";
import { demoQueryActivity } from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
} from "@/lib/security/api-response";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const sp = request.nextUrl.searchParams;
    const type = sp.get("type") || "all";
    const page = Math.max(1, Number(sp.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(sp.get("limit") || 20)));

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      return jsonSuccess(
        demoQueryActivity(authResult.user.id, type, page, limit),
        "Activity history retrieved."
      );
    }

    const offset = (page - 1) * limit;

    const conditions: SQL[] = [eq(activityLogs.userId, authResult.user.id)];
    if (type !== "all") {
      conditions.push(eq(activityLogs.activityType, type));
    }

    const where = and(...conditions)!;
    const db = getDb();

    const [items, countRows] = await Promise.all([
      db
        .select()
        .from(activityLogs)
        .where(where)
        .orderBy(desc(activityLogs.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(activityLogs)
        .where(where),
    ]);

    const total = countRows[0]?.count ?? 0;

    return jsonSuccess(
      {
        items,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      "Activity history retrieved."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
