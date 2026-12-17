import { desc, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { importHistory } from "@/lib/db/schema";
import { demoGetImportHistory } from "@/lib/demo/store";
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
        { items: demoGetImportHistory(authResult.user.id) },
        "Import history retrieved."
      );
    }

    const db = getDb();
    const items = await db
      .select()
      .from(importHistory)
      .where(eq(importHistory.userId, authResult.user.id))
      .orderBy(desc(importHistory.createdAt))
      .limit(50);

    return jsonSuccess({ items }, "Import history retrieved.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
