import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  demoFindUserById,
  demoUpdateUserPassword,
  demoUpdateUserProfile,
} from "@/lib/demo/store";
import { getProviderCapabilities } from "@/lib/providers";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import {
  changePasswordSchema,
  profileUpdateSchema,
} from "@/lib/validations/auth";

export async function GET() {
  const authResult = await requireApiUser();
  if (authResult.error || !authResult.user) {
    return jsonError(authResult.error || "Unauthorized", authResult.status);
  }

  return jsonSuccess(
    {
      profile: authResult.user,
      providers: getProviderCapabilities(),
      demoMode: isDemoModeEnabled(),
    },
    "Settings retrieved"
  );
}

export async function PATCH(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const body = await request.json().catch(() => null);
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid settings values.",
        400
      );
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const updated = demoUpdateUserProfile(authResult.user.id, {
        name: parsed.data.name,
        companyName: parsed.data.companyName ?? null,
        defaultExportFormat: parsed.data.defaultExportFormat,
        defaultCountry: parsed.data.defaultCountry,
        defaultPaginationSize: parsed.data.defaultPaginationSize,
      });
      return jsonSuccess(updated, "Settings updated successfully.");
    }

    const db = getDb();
    const [updated] = await db
      .update(users)
      .set({
        name: parsed.data.name,
        companyName: parsed.data.companyName ?? null,
        defaultExportFormat: parsed.data.defaultExportFormat,
        defaultCountry: parsed.data.defaultCountry,
        defaultPaginationSize: parsed.data.defaultPaginationSize,
        updatedAt: new Date(),
      })
      .where(eq(users.id, authResult.user.id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        companyName: users.companyName,
        defaultExportFormat: users.defaultExportFormat,
        defaultCountry: users.defaultCountry,
        defaultPaginationSize: users.defaultPaginationSize,
      });

    return jsonSuccess(updated, "Settings updated successfully.");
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
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid password input.",
        400
      );
    }

    if (!isDatabaseConfigured() && isDemoModeEnabled()) {
      const demoUser = demoFindUserById(authResult.user.id);
      if (!demoUser) {
        return jsonError("User not found.", 404);
      }
      const matches = await bcrypt.compare(
        parsed.data.currentPassword,
        demoUser.passwordHash
      );
      if (!matches) {
        return jsonError("Current password is incorrect.", 400);
      }
      const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
      demoUpdateUserPassword(authResult.user.id, newHash);
      return jsonSuccess(null, "Password changed successfully.");
    }

    const db = getDb();
    const [userRow] = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, authResult.user.id))
      .limit(1);

    if (!userRow) {
      return jsonError("User not found.", 404);
    }

    const matches = await bcrypt.compare(
      parsed.data.currentPassword,
      userRow.passwordHash
    );
    if (!matches) {
      return jsonError("Current password is incorrect.", 400);
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, authResult.user.id));

    return jsonSuccess(null, "Password changed successfully.");
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
