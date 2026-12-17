import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth/config";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { demoFindUserById } from "@/lib/demo/store";

export async function getCurrentUser() {
  const dbReady = isDatabaseConfigured();
  const demoMode = isDemoModeEnabled();
  if (!dbReady && !demoMode) {
    return null;
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  if (!dbReady && demoMode) {
    const demoUser = demoFindUserById(userId);
    if (!demoUser) return null;
    return {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      companyName: demoUser.companyName,
      role: demoUser.role,
      defaultExportFormat: demoUser.defaultExportFormat,
      defaultCountry: demoUser.defaultCountry,
      defaultPaginationSize: demoUser.defaultPaginationSize,
      createdAt: new Date(demoUser.createdAt),
    };
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      companyName: users.companyName,
      role: users.role,
      defaultExportFormat: users.defaultExportFormat,
      defaultCountry: users.defaultCountry,
      defaultPaginationSize: users.defaultPaginationSize,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ?? null;
}

export async function requirePageUser() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireApiUser() {
  const dbReady = isDatabaseConfigured();
  const demoMode = isDemoModeEnabled();

  if (!dbReady && !demoMode) {
    return {
      error: "Database is not configured. Set DATABASE_URL in environment variables.",
      status: 503 as const,
      user: null,
    };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      error: "Unauthorized. Please sign in.",
      status: 401 as const,
      user: null,
    };
  }

  if (!dbReady && demoMode) {
    const demoUser = demoFindUserById(userId);
    if (!demoUser) {
      return {
        error: "Unauthorized session.",
        status: 401 as const,
        user: null,
      };
    }
    return {
      error: null,
      status: 200 as const,
      user: {
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        companyName: demoUser.companyName,
        role: demoUser.role,
        defaultExportFormat: demoUser.defaultExportFormat,
        defaultCountry: demoUser.defaultCountry,
        defaultPaginationSize: demoUser.defaultPaginationSize,
      },
    };
  }

  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      companyName: users.companyName,
      role: users.role,
      defaultExportFormat: users.defaultExportFormat,
      defaultCountry: users.defaultCountry,
      defaultPaginationSize: users.defaultPaginationSize,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    return {
      error: "Unauthorized session.",
      status: 401 as const,
      user: null,
    };
  }

  return { error: null, status: 200 as const, user };
}
