import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers, savedListBuyers, savedLists } from "@/lib/db/schema";
import {
  demoDeleteSavedList,
  demoGetSavedListDetail,
  demoUpdateSavedList,
} from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";

const uuidSchema = z.string().uuid();
const patchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().nullable(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid list ID.", 400);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const detail = demoGetSavedListDetail(authResult.user.id, id);
      if (!detail) {
        return jsonError("Saved list not found.", 404);
      }
      return jsonSuccess(detail, "Saved list details retrieved.");
    }

    const db = getDb();
    const [list] = await db
      .select()
      .from(savedLists)
      .where(
        and(eq(savedLists.id, id), eq(savedLists.userId, authResult.user.id))
      )
      .limit(1);

    if (!list) {
      return jsonError("Saved list not found.", 404);
    }

    const listBuyers = await db
      .select({
        buyer: buyers,
        addedAt: savedListBuyers.addedAt,
      })
      .from(savedListBuyers)
      .innerJoin(buyers, eq(savedListBuyers.buyerId, buyers.id))
      .where(
        and(
          eq(savedListBuyers.listId, list.id),
          eq(buyers.userId, authResult.user.id)
        )
      )
      .orderBy(desc(savedListBuyers.addedAt));

    return jsonSuccess(
      {
        list,
        buyers: listBuyers.map((r) => r.buyer),
      },
      "Saved list details retrieved."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}

export async function PATCH(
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid list details.",
        400
      );
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const updatedDemo = demoUpdateSavedList(
        authResult.user.id,
        id,
        parsed.data.name,
        parsed.data.description
      );
      if (!updatedDemo) {
        return jsonError("Saved list not found.", 404);
      }
      return jsonSuccess(updatedDemo, "Saved list updated.");
    }

    const db = getDb();
    const [updated] = await db
      .update(savedLists)
      .set({
        name: parsed.data.name,
        description:
          parsed.data.description !== undefined
            ? parsed.data.description
            : undefined,
        updatedAt: new Date(),
      })
      .where(
        and(eq(savedLists.id, id), eq(savedLists.userId, authResult.user.id))
      )
      .returning();

    if (!updated) {
      return jsonError("Saved list not found.", 404);
    }

    return jsonSuccess(updated, "Saved list updated.");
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

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const deleted = demoDeleteSavedList(authResult.user.id, id);
      if (!deleted) {
        return jsonError("Saved list not found.", 404);
      }
      return jsonSuccess({ id }, "Saved list deleted.");
    }

    const db = getDb();
    const [deleted] = await db
      .delete(savedLists)
      .where(
        and(eq(savedLists.id, id), eq(savedLists.userId, authResult.user.id))
      )
      .returning({ id: savedLists.id });

    if (!deleted) {
      return jsonError("Saved list not found.", 404);
    }

    return jsonSuccess({ id: deleted.id }, "Saved list deleted.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
