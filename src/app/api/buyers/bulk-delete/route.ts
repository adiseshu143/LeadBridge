import { NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import { demoBulkDeleteBuyers } from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { bulkDeleteSchema } from "@/lib/validations/buyer";
import { logActivity } from "@/services/activity";

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const body = await request.json().catch(() => null);
    const parsed = bulkDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid bulk delete payload.",
        400
      );
    }

    let deletedCount = 0;
    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      deletedCount = demoBulkDeleteBuyers(authResult.user.id, parsed.data.ids);
    } else {
      const db = getDb();
      const deleted = await db
        .delete(buyers)
        .where(
          and(
            eq(buyers.userId, authResult.user.id),
            inArray(buyers.id, parsed.data.ids)
          )
        )
        .returning({ id: buyers.id });
      deletedCount = deleted.length;
    }

    await logActivity({
      userId: authResult.user.id,
      activityType: "Buyer Deleted",
      recordCount: deletedCount,
      description: `Bulk deleted ${deletedCount} buyer(s)`,
    });

    return jsonSuccess(
      { deletedCount },
      `Deleted ${deletedCount} buyer(s) successfully.`
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
