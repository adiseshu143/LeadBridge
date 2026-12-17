import { NextRequest } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, savedListBuyers, savedLists } from "@/lib/db/schema";
import {
  demoAddBuyersToList,
  demoRemoveBuyersFromList,
} from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";

const uuidSchema = z.string().uuid();
const buyerIdsSchema = z.object({
  buyerIds: z.array(z.string().uuid()).min(1).max(500),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid list ID.", 400);
    }

    const body = await request.json().catch(() => null);
    const parsed = buyerIdsSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Provide at least one valid buyer ID.", 400);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const addedCount = demoAddBuyersToList(
        authResult.user.id,
        id,
        parsed.data.buyerIds
      );
      if (addedCount === null) {
        return jsonError("Saved list not found.", 404);
      }
      return jsonSuccess(
        { addedCount },
        `Added ${addedCount} buyer(s) to list.`
      );
    }

    const db = getDb();
    const [list] = await db
      .select({ id: savedLists.id })
      .from(savedLists)
      .where(
        and(eq(savedLists.id, id), eq(savedLists.userId, authResult.user.id))
      )
      .limit(1);

    if (!list) {
      return jsonError("Saved list not found.", 404);
    }

    const ownedBuyers = await db
      .select({ id: buyers.id })
      .from(buyers)
      .where(
        and(
          eq(buyers.userId, authResult.user.id),
          inArray(buyers.id, parsed.data.buyerIds)
        )
      );

    if (ownedBuyers.length === 0) {
      return jsonError("No matching buyers found.", 404);
    }

    await db
      .insert(savedListBuyers)
      .values(
        ownedBuyers.map((b) => ({
          listId: list.id,
          buyerId: b.id,
        }))
      )
      .onConflictDoNothing();

    await db
      .update(savedLists)
      .set({ updatedAt: new Date() })
      .where(eq(savedLists.id, list.id));

    return jsonSuccess(
      { addedCount: ownedBuyers.length },
      `Added ${ownedBuyers.length} buyer(s) to list.`
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid list ID.", 400);
    }

    const body = await request.json().catch(() => null);
    const parsed = buyerIdsSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Provide at least one valid buyer ID.", 400);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const removed = demoRemoveBuyersFromList(
        authResult.user.id,
        id,
        parsed.data.buyerIds
      );
      if (!removed) {
        return jsonError("Saved list not found.", 404);
      }
      return jsonSuccess(null, "Removed buyer(s) from saved list.");
    }

    const db = getDb();
    const [list] = await db
      .select({ id: savedLists.id })
      .from(savedLists)
      .where(
        and(eq(savedLists.id, id), eq(savedLists.userId, authResult.user.id))
      )
      .limit(1);

    if (!list) {
      return jsonError("Saved list not found.", 404);
    }

    await db
      .delete(savedListBuyers)
      .where(
        and(
          eq(savedListBuyers.listId, list.id),
          inArray(savedListBuyers.buyerId, parsed.data.buyerIds)
        )
      );

    return jsonSuccess(null, "Removed buyer(s) from saved list.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
