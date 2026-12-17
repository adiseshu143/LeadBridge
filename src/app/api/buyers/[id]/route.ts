import { NextRequest } from "next/server";
import { and, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { activityLogs, buyers, savedListBuyers, savedLists } from "@/lib/db/schema";
import {
  demoDeleteBuyer,
  demoFindBuyerByNormalizedEmail,
  demoGetBuyerById,
  demoGetListsForBuyer,
  demoQueryActivity,
  demoUpdateBuyer,
} from "@/lib/demo/store";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import {
  buyerPatchSchema,
  prepareBuyerDbValues,
} from "@/lib/validations/buyer";
import { logActivity } from "@/services/activity";

const uuidSchema = z.string().uuid();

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
      return jsonError("Invalid buyer ID.", 400);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const demoBuyer = demoGetBuyerById(authResult.user.id, id);
      if (!demoBuyer) {
        return jsonError("Buyer not found.", 404);
      }
      const activities = demoQueryActivity(
        authResult.user.id,
        "all",
        1,
        20,
        demoBuyer.id
      ).items;
      const lists = demoGetListsForBuyer(authResult.user.id, demoBuyer.id);
      return jsonSuccess(
        { buyer: demoBuyer, activities, lists },
        "Buyer retrieved successfully."
      );
    }

    const db = getDb();
    const [buyer] = await db
      .select()
      .from(buyers)
      .where(and(eq(buyers.id, id), eq(buyers.userId, authResult.user.id)))
      .limit(1);

    if (!buyer) {
      return jsonError("Buyer not found.", 404);
    }

    const [activities, lists] = await Promise.all([
      db
        .select()
        .from(activityLogs)
        .where(
          and(
            eq(activityLogs.userId, authResult.user.id),
            eq(activityLogs.buyerId, buyer.id)
          )
        )
        .orderBy(desc(activityLogs.createdAt))
        .limit(20),
      db
        .select({
          id: savedLists.id,
          name: savedLists.name,
        })
        .from(savedListBuyers)
        .innerJoin(savedLists, eq(savedListBuyers.listId, savedLists.id))
        .where(
          and(
            eq(savedListBuyers.buyerId, buyer.id),
            eq(savedLists.userId, authResult.user.id)
          )
        ),
    ]);

    return jsonSuccess(
      { buyer, activities, lists },
      "Buyer retrieved successfully."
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
      return jsonError("Invalid buyer ID.", 400);
    }

    const useDemo = !isDatabaseConfigured() && isDemoModeEnabled();
    const existing = useDemo
      ? demoGetBuyerById(authResult.user.id, id)
      : (
          await getDb()
            .select()
            .from(buyers)
            .where(and(eq(buyers.id, id), eq(buyers.userId, authResult.user.id)))
            .limit(1)
        )[0];

    if (!existing) {
      return jsonError("Buyer not found.", 404);
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return jsonError("Invalid JSON request body.", 400);
    }

    const parsed = buyerPatchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid update fields.",
        400,
        parsed.error.flatten()
      );
    }

    const merged = {
      companyName: parsed.data.companyName ?? existing.companyName,
      companyWebsite:
        parsed.data.companyWebsite !== undefined
          ? parsed.data.companyWebsite
          : existing.companyWebsite,
      industry:
        parsed.data.industry !== undefined
          ? parsed.data.industry
          : existing.industry,
      companySize:
        parsed.data.companySize !== undefined
          ? parsed.data.companySize
          : existing.companySize,
      businessType:
        parsed.data.businessType !== undefined
          ? parsed.data.businessType
          : existing.businessType,
      country: parsed.data.country ?? existing.country,
      state: parsed.data.state !== undefined ? parsed.data.state : existing.state,
      city: parsed.data.city !== undefined ? parsed.data.city : existing.city,
      companyLinkedin:
        parsed.data.companyLinkedin !== undefined
          ? parsed.data.companyLinkedin
          : existing.companyLinkedin,
      contactName:
        parsed.data.contactName !== undefined
          ? parsed.data.contactName
          : existing.contactName,
      designation:
        parsed.data.designation !== undefined
          ? parsed.data.designation
          : existing.designation,
      department:
        parsed.data.department !== undefined
          ? parsed.data.department
          : existing.department,
      businessEmail:
        parsed.data.businessEmail !== undefined
          ? parsed.data.businessEmail
          : existing.businessEmail,
      businessPhone:
        parsed.data.businessPhone !== undefined
          ? parsed.data.businessPhone
          : existing.businessPhone,
      professionalProfile:
        parsed.data.professionalProfile !== undefined
          ? parsed.data.professionalProfile
          : existing.professionalProfile,
      requirementTitle:
        parsed.data.requirementTitle !== undefined
          ? parsed.data.requirementTitle
          : existing.requirementTitle,
      requirementDescription:
        parsed.data.requirementDescription !== undefined
          ? parsed.data.requirementDescription
          : existing.requirementDescription,
      requiredSkills:
        parsed.data.requiredSkills !== undefined
          ? parsed.data.requiredSkills
          : existing.requiredSkills,
      hiringType:
        parsed.data.hiringType !== undefined
          ? parsed.data.hiringType
          : existing.hiringType,
      expectedBudget:
        parsed.data.expectedBudget !== undefined
          ? parsed.data.expectedBudget
          : existing.expectedBudget,
      currency:
        parsed.data.currency !== undefined
          ? parsed.data.currency
          : existing.currency,
      openings:
        parsed.data.openings !== undefined
          ? parsed.data.openings
          : existing.openings,
      priority: (parsed.data.priority ?? existing.priority) as
        | "Low"
        | "Medium"
        | "High",
      dataSource: parsed.data.dataSource ?? existing.dataSource,
      sourceUrl:
        parsed.data.sourceUrl !== undefined
          ? parsed.data.sourceUrl
          : existing.sourceUrl,
      verificationStatus: (parsed.data.verificationStatus ??
        existing.verificationStatus) as "Pending" | "Verified" | "Invalid",
      verificationEvidence:
        parsed.data.verificationEvidence !== undefined
          ? parsed.data.verificationEvidence
          : existing.verificationEvidence,
      leadStatus: (parsed.data.leadStatus ?? existing.leadStatus) as
        | "New"
        | "Interested"
        | "Contacted"
        | "Follow-up"
        | "Qualified"
        | "Converted"
        | "Rejected",
      tags: parsed.data.tags ?? existing.tags,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
    };

    const dbValues = prepareBuyerDbValues(merged);

    if (useDemo) {
      if (dbValues.normalizedEmail) {
        const conflict = demoFindBuyerByNormalizedEmail(
          authResult.user.id,
          dbValues.normalizedEmail,
          id
        );
        if (conflict) {
          return jsonError(
            `Another buyer (${conflict.companyName}) already uses ${dbValues.normalizedEmail}.`,
            409
          );
        }
      }
      const updatedDemo = demoUpdateBuyer(authResult.user.id, id, dbValues);
      if (!updatedDemo) {
        return jsonError("Buyer not found.", 404);
      }
      const verificationChanged =
        parsed.data.verificationStatus !== undefined &&
        parsed.data.verificationStatus !== existing.verificationStatus;

      await logActivity({
        userId: authResult.user.id,
        buyerId: updatedDemo.id,
        activityType: verificationChanged
          ? "Buyer Verification Updated"
          : "Buyer Updated",
        recordCount: 1,
        description: verificationChanged
          ? `Updated verification for ${updatedDemo.companyName} to ${updatedDemo.verificationStatus}`
          : `Updated buyer ${updatedDemo.companyName}`,
      });
      return jsonSuccess(updatedDemo, "Buyer updated successfully.");
    }

    const db = getDb();
    if (dbValues.normalizedEmail) {
      const [conflict] = await db
        .select({ id: buyers.id, companyName: buyers.companyName })
        .from(buyers)
        .where(
          and(
            eq(buyers.userId, authResult.user.id),
            eq(buyers.normalizedEmail, dbValues.normalizedEmail),
            ne(buyers.id, id)
          )
        )
        .limit(1);

      if (conflict) {
        return jsonError(
          `Another buyer (${conflict.companyName}) already uses ${dbValues.normalizedEmail}.`,
          409
        );
      }
    }

    const [updated] = await db
      .update(buyers)
      .set({
        ...dbValues,
        updatedAt: new Date(),
      })
      .where(and(eq(buyers.id, id), eq(buyers.userId, authResult.user.id)))
      .returning();

    const verificationChanged =
      parsed.data.verificationStatus !== undefined &&
      parsed.data.verificationStatus !== existing.verificationStatus;

    await logActivity({
      userId: authResult.user.id,
      buyerId: updated.id,
      activityType: verificationChanged
        ? "Buyer Verification Updated"
        : "Buyer Updated",
      recordCount: 1,
      description: verificationChanged
        ? `Updated verification for ${updated.companyName} to ${updated.verificationStatus}`
        : `Updated buyer ${updated.companyName}`,
    });

    return jsonSuccess(updated, "Buyer updated successfully.");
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
      return jsonError("Invalid buyer ID.", 400);
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const deletedDemo = demoDeleteBuyer(authResult.user.id, id);
      if (!deletedDemo) {
        return jsonError("Buyer not found.", 404);
      }
      await logActivity({
        userId: authResult.user.id,
        buyerId: null,
        activityType: "Buyer Deleted",
        recordCount: 1,
        description: `Deleted buyer ${deletedDemo.companyName}`,
      });
      return jsonSuccess({ id: deletedDemo.id }, "Buyer deleted successfully.");
    }

    const db = getDb();
    const [deleted] = await db
      .delete(buyers)
      .where(and(eq(buyers.id, id), eq(buyers.userId, authResult.user.id)))
      .returning({ id: buyers.id, companyName: buyers.companyName });

    if (!deleted) {
      return jsonError("Buyer not found.", 404);
    }

    await logActivity({
      userId: authResult.user.id,
      buyerId: null,
      activityType: "Buyer Deleted",
      recordCount: 1,
      description: `Deleted buyer ${deleted.companyName}`,
    });

    return jsonSuccess({ id: deleted.id }, "Buyer deleted successfully.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
