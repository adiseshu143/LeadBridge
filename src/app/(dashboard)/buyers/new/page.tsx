import { requirePageUser } from "@/lib/auth/session";
import { BuyerForm } from "@/components/forms/BuyerForm";

export default async function AddBuyerPage() {
  const user = await requirePageUser();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-[#0F172A]">Add New Buyer</h2>
        <p className="text-sm text-[#64748B]">
          Record company, contact, and requirement details for an international buyer.
        </p>
      </div>
      <BuyerForm
        mode="create"
        defaultCountry={user.defaultCountry || "United States"}
      />
    </div>
  );
}
