import { NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import { demoBulkUpdateBuyers } from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { bulkUpdateSchema } from "@/lib/validations/buyer";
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
    const parsed = bulkUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid bulk update payload.",
        400
      );
    }

    const { ids, leadStatus, verificationStatus, verificationEvidence, priority } =
      parsed.data;

    if (!leadStatus && !verificationStatus && !priority) {
      return jsonError("Provide at least one field to update.", 400);
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (leadStatus) updates.leadStatus = leadStatus;
    if (verificationStatus) {
      updates.verificationStatus = verificationStatus;
      if (verificationEvidence) {
        updates.verificationEvidence = verificationEvidence;
      }
    }
    if (priority) updates.priority = priority;

    let updatedCount = 0;
    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      updatedCount = demoBulkUpdateBuyers(authResult.user.id, ids, updates);
    } else {
      const db = getDb();
      const updated = await db
        .update(buyers)
        .set(updates)
        .where(
          and(eq(buyers.userId, authResult.user.id), inArray(buyers.id, ids))
        )
        .returning({ id: buyers.id });
      updatedCount = updated.length;
    }

    await logActivity({
      userId: authResult.user.id,
      activityType: verificationStatus
        ? "Buyer Verification Updated"
        : "Buyer Updated",
      recordCount: updatedCount,
      description: `Bulk updated ${updatedCount} buyer(s)`,
      metadata: { leadStatus, verificationStatus, priority },
    });

    return jsonSuccess(
      { updatedCount },
      `Updated ${updatedCount} buyer(s) successfully.`
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
