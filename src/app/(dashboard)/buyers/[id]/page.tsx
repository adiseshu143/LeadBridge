import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { requirePageUser } from "@/lib/auth/session";
import { getDb, isDatabaseConfigured, isDemoModeEnabled } from "@/lib/db";
import { activityLogs, buyers, savedListBuyers, savedLists } from "@/lib/db/schema";
import {
  demoGetBuyerById,
  demoGetListsForBuyer,
  demoQueryActivity,
} from "@/lib/demo/store";
import { BuyerDetailClient } from "@/components/buyers/BuyerDetailClient";

export default async function BuyerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  if (!isDatabaseConfigured() && isDemoModeEnabled()) {
    const demoBuyer = demoGetBuyerById(user.id, id);
    if (!demoBuyer) {
      notFound();
    }
    const activities = demoQueryActivity(user.id, "all", 1, 20, demoBuyer.id).items;
    const lists = demoGetListsForBuyer(user.id, demoBuyer.id);
    return (
      <BuyerDetailClient
        initialBuyer={demoBuyer}
        activities={activities}
        lists={lists}
      />
    );
  }

  const db = getDb();
  const [buyer] = await db
    .select()
    .from(buyers)
    .where(and(eq(buyers.id, id), eq(buyers.userId, user.id)))
    .limit(1);

  if (!buyer) {
    notFound();
  }

  const [activities, lists] = await Promise.all([
    db
      .select()
      .from(activityLogs)
      .where(
        and(eq(activityLogs.userId, user.id), eq(activityLogs.buyerId, buyer.id))
      )
      .orderBy(desc(activityLogs.createdAt))
      .limit(20),
    db
      .select({ id: savedLists.id, name: savedLists.name })
      .from(savedListBuyers)
      .innerJoin(savedLists, eq(savedListBuyers.listId, savedLists.id))
      .where(
        and(
          eq(savedListBuyers.buyerId, buyer.id),
          eq(savedLists.userId, user.id)
        )
      ),
  ]);

  return (
    <BuyerDetailClient
      initialBuyer={buyer}
      activities={activities}
      lists={lists}
    />
  );
}
