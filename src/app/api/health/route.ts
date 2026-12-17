import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { DEMO_USER_EMAIL } from "@/lib/demo/store";
import { getProviderCapabilities } from "@/lib/providers";
import { jsonSuccess } from "@/lib/security/api-response";

export async function GET() {
  const dbConfigured = isDatabaseConfigured();
  const demoMode = isDemoModeEnabled();
  let dbConnected = false;

  if (dbConfigured) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      dbConnected = true;
    } catch {
      dbConnected = false;
    }
  }

  return jsonSuccess(
    {
      databaseConfigured: dbConfigured,
      databaseConnected: dbConnected,
      demoMode,
      demoEmail: demoMode ? DEMO_USER_EMAIL : null,
      providers: getProviderCapabilities().map((p) => ({
        id: p.id,
        name: p.name,
        configured: p.configured,
      })),
    },
    "System health status"
  );
}
