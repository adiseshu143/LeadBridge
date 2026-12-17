import { NextRequest } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { savedListBuyers, savedLists } from "@/lib/db/schema";
import {
  demoCreateSavedList,
  demoListSavedLists,
} from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { logActivity } from "@/services/activity";

const createListSchema = z.object({
  name: z.string().trim().min(2, "List name is required").max(120),
  description: z.string().trim().max(500).optional(),
});

export async function GET() {
  try {
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      return jsonSuccess(
        { items: demoListSavedLists(authResult.user.id) },
        "Saved lists retrieved."
      );
    }

    const db = getDb();
    const lists = await db
      .select({
        id: savedLists.id,
        userId: savedLists.userId,
        name: savedLists.name,
        description: savedLists.description,
        createdAt: savedLists.createdAt,
        updatedAt: savedLists.updatedAt,
        buyerCount: sql<number>`count(${savedListBuyers.id})::int`,
      })
      .from(savedLists)
      .leftJoin(savedListBuyers, eq(savedListBuyers.listId, savedLists.id))
      .where(eq(savedLists.userId, authResult.user.id))
      .groupBy(savedLists.id)
      .orderBy(desc(savedLists.updatedAt));

    return jsonSuccess({ items: lists }, "Saved lists retrieved.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}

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
    const parsed = createListSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid list details.",
        400
      );
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const createdDemo = demoCreateSavedList(
        authResult.user.id,
        parsed.data.name,
        parsed.data.description
      );
      if (!createdDemo) {
        return jsonError("A saved list with this name already exists.", 409);
      }
      await logActivity({
        userId: authResult.user.id,
        activityType: "Saved List Created",
        recordCount: 1,
        description: `Created saved list "${createdDemo.name}"`,
      });
      return jsonSuccess(createdDemo, "Saved list created.", 201);
    }

    const db = getDb();
    const [existing] = await db
      .select({ id: savedLists.id })
      .from(savedLists)
      .where(
        and(
          eq(savedLists.userId, authResult.user.id),
          eq(savedLists.name, parsed.data.name)
        )
      )
      .limit(1);

    if (existing) {
      return jsonError("A saved list with this name already exists.", 409);
    }

    const [created] = await db
      .insert(savedLists)
      .values({
        userId: authResult.user.id,
        name: parsed.data.name,
        description: parsed.data.description || null,
      })
      .returning();

    await logActivity({
      userId: authResult.user.id,
      activityType: "Saved List Created",
      recordCount: 1,
      description: `Created saved list "${created.name}"`,
    });

    return jsonSuccess({ ...created, buyerCount: 0 }, "Saved list created.", 201);
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
