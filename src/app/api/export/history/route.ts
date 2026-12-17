import { desc, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { exportHistory } from "@/lib/db/schema";
import { demoGetExportHistory } from "@/lib/demo/store";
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

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      return jsonSuccess(
        { items: demoGetExportHistory(authResult.user.id) },
        "Export history retrieved."
      );
    }

    const db = getDb();
    const items = await db
      .select()
      .from(exportHistory)
      .where(eq(exportHistory.userId, authResult.user.id))
      .orderBy(desc(exportHistory.createdAt))
      .limit(50);

    return jsonSuccess({ items }, "Export history retrieved.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
