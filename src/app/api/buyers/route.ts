import { NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { buyers } from "@/lib/db/schema";
import {
  demoCreateBuyer,
  demoFindBuyerByNormalizedEmail,
} from "@/lib/demo/store";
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
import { logActivity } from "@/services/activity";
import { queryBuyers } from "@/services/buyers";

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const sp = request.nextUrl.searchParams;
    const countriesParam = sp.get("countries") || sp.get("country") || "";
    const countries = countriesParam
      ? countriesParam
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean)
      : undefined;

    const result = await queryBuyers({
      userId: authResult.user.id,
      search: sp.get("search") ?? undefined,
      countries,
      industry: sp.get("industry") ?? undefined,
      designation: sp.get("designation") ?? undefined,
      leadStatus: sp.get("leadStatus") ?? undefined,
      verificationStatus: sp.get("verificationStatus") ?? undefined,
      dataSource: sp.get("dataSource") ?? undefined,
      priority: sp.get("priority") ?? undefined,
      dateFrom: sp.get("dateFrom") ?? undefined,
      dateTo: sp.get("dateTo") ?? undefined,
      listId: sp.get("listId") ?? undefined,
      sortBy: sp.get("sortBy") ?? "createdAt",
      sortDir: sp.get("sortDir") === "asc" ? "asc" : "desc",
      page: Number(sp.get("page") || 1),
      limit: Number(sp.get("limit") || authResult.user.defaultPaginationSize || 25),
    });

    return jsonSuccess(result, "Buyers retrieved successfully.");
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
    if (!body) {
      return jsonError("Invalid JSON request body.", 400);
    }

    const parsed = buyerInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid buyer details.",
        400,
        parsed.error.flatten()
      );
    }

    const dbValues = prepareBuyerDbValues(parsed.data);

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      if (dbValues.normalizedEmail) {
        const existingDemo = demoFindBuyerByNormalizedEmail(
          authResult.user.id,
          dbValues.normalizedEmail
        );
        if (existingDemo) {
          return jsonError(
            `A buyer with email ${dbValues.normalizedEmail} already exists (${existingDemo.companyName}).`,
            409
          );
        }
      }
      const createdDemo = demoCreateBuyer(authResult.user.id, dbValues);
      await logActivity({
        userId: authResult.user.id,
        buyerId: createdDemo.id,
        activityType: "Buyer Created",
        recordCount: 1,
        description: `Added buyer ${createdDemo.companyName} (${createdDemo.country})`,
        metadata: {
          dataSource: createdDemo.dataSource,
          country: createdDemo.country,
        },
      });
      return jsonSuccess(createdDemo, "Buyer created successfully.", 201);
    }

    const db = getDb();

    if (dbValues.normalizedEmail) {
      const [existing] = await db
        .select({ id: buyers.id, companyName: buyers.companyName })
        .from(buyers)
        .where(
          and(
            eq(buyers.userId, authResult.user.id),
            eq(buyers.normalizedEmail, dbValues.normalizedEmail)
          )
        )
        .limit(1);

      if (existing) {
        return jsonError(
          `A buyer with email ${dbValues.normalizedEmail} already exists (${existing.companyName}).`,
          409
        );
      }
    }

    const [created] = await db
      .insert(buyers)
      .values({
        ...dbValues,
        userId: authResult.user.id,
      })
      .returning();

    await logActivity({
      userId: authResult.user.id,
      buyerId: created.id,
      activityType: "Buyer Created",
      recordCount: 1,
      description: `Added buyer ${created.companyName} (${created.country})`,
      metadata: {
        dataSource: created.dataSource,
        country: created.country,
      },
    });

    return jsonSuccess(created, "Buyer created successfully.", 201);
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
