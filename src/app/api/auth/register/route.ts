import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { demoCreateUser, demoFindUserByEmail } from "@/lib/demo/store";
import { registerSchema } from "@/lib/validations/auth";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }

    const dbReady = isDatabaseConfigured();
    const demoMode = isDemoModeEnabled();
    if (!dbReady && !demoMode) {
      return jsonError(
        "Database is not configured. Set DATABASE_URL in .env.local before registering.",
        503
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return jsonError("Invalid JSON request body.", 400);
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Validation failed.",
        400,
        parsed.error.flatten()
      );
    }

    const { name, email, password, companyName } = parsed.data;
    const passwordHash = await bcrypt.hash(password, 12);

    if (!dbReady && demoMode) {
      const existingDemo = demoFindUserByEmail(email);
      if (existingDemo) {
        return jsonError("An account with this email already exists.", 409);
      }
      const createdDemo = demoCreateUser({
        name,
        email,
        passwordHash,
        companyName: companyName || null,
      });
      return jsonSuccess(
        {
          id: createdDemo.id,
          name: createdDemo.name,
          email: createdDemo.email,
          companyName: createdDemo.companyName,
          createdAt: createdDemo.createdAt,
        },
        "Demo account created successfully.",
        201
      );
    }

    const db = getDb();
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing) {
      return jsonError("An account with this email already exists.", 409);
    }

    const [created] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash,
        companyName: companyName || null,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        companyName: users.companyName,
        createdAt: users.createdAt,
      });

    return jsonSuccess(created, "Account created successfully.", 201);
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 500);
  }
}
