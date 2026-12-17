import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import { demoCreateBuyer } from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import {
  buyerInputSchema,
  prepareBuyerDbValues,
} from "@/lib/validations/buyer";
import { buildDuplicateKeys } from "@/lib/validations/cleaning";
import { logActivity } from "@/services/activity";
import { buildUserBuyerDuplicateIndex } from "@/services/buyers";

const saveSchema = z.object({
  items: z.array(buyerInputSchema).min(1).max(100),
});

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
    const parsed = saveSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid buyer items.",
        400
      );
    }

    const useDemo = !isDatabaseConfigured() && isDemoModeEnabled();
    const db = useDemo ? null : getDb();
    const existingIndex = await buildUserBuyerDuplicateIndex(authResult.user.id);
    const inserted: Array<Record<string, unknown>> = [];
    let skippedDuplicates = 0;

    for (const item of parsed.data.items) {
      const keys = buildDuplicateKeys({
        businessEmail: item.businessEmail,
        companyWebsite: item.companyWebsite,
        contactName: item.contactName,
        companyName: item.companyName,
        country: item.country,
      });

      if (
        (keys.normalizedEmail && existingIndex.byEmail.has(keys.normalizedEmail)) ||
        (keys.domainContactKey &&
          existingIndex.byDomainContact.has(keys.domainContactKey))
      ) {
        skippedDuplicates += 1;
        continue;
      }

      const dbValues = prepareBuyerDbValues(item);
      const created = useDemo
        ? demoCreateBuyer(authResult.user.id, dbValues)
        : (
            await db!
              .insert(buyers)
              .values({
                ...dbValues,
                userId: authResult.user.id,
              })
              .returning()
          )[0];

      inserted.push(created as unknown as Record<string, unknown>);
      if (keys.normalizedEmail) {
        existingIndex.byEmail.set(keys.normalizedEmail, String(created.id));
      }
      if (keys.domainContactKey) {
        existingIndex.byDomainContact.set(keys.domainContactKey, String(created.id));
      }
    }

    if (inserted.length > 0) {
      await logActivity({
        userId: authResult.user.id,
        activityType: "Buyer Created",
        recordCount: inserted.length,
        description: `Saved ${inserted.length} buyer(s) from discovery`,
      });
    }

    return jsonSuccess(
      {
        savedCount: inserted.length,
        skippedDuplicates,
        buyers: inserted,
      },
      `Saved ${inserted.length} buyer(s); skipped ${skippedDuplicates} duplicate(s).`,
      201
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
