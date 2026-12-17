import { requirePageUser } from "@/lib/auth/session";
import { BuyersTableClient } from "@/components/buyers/BuyersTableClient";

export default async function AllBuyersPage() {
  const user = await requirePageUser();

  return (
    <BuyersTableClient defaultPageSize={user.defaultPaginationSize || 25} />
  );
}
