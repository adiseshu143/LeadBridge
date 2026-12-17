import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { activityLogs } from "@/lib/db/schema";
import { demoAddActivity } from "@/lib/demo/store";

export type ActivityType =
  | "Buyer Created"
  | "Buyer Updated"
  | "Buyer Deleted"
  | "Buyers Imported"
  | "Buyers Exported"
  | "API Search Performed"
  | "Saved List Created"
  | "Buyer Verification Updated";

export async function logActivity(params: {
  userId: string;
  buyerId?: string | null;
  activityType: ActivityType;
  recordCount?: number;
  description: string;
  metadata?: Record<string, unknown>;
}) {
  if (!isDatabaseConfigured() && isDemoModeEnabled()) {
    demoAddActivity(params);
    return;
  }

  const db = getDb();
  await db.insert(activityLogs).values({
    userId: params.userId,
    buyerId: params.buyerId ?? null,
    activityType: params.activityType,
    recordCount: params.recordCount ?? 1,
    description: params.description,
    metadata: params.metadata ?? {},
  });
}
