import { requirePageUser } from "@/lib/auth/session";
import { isDemoModeEnabled } from "@/lib/db";
import { AppShell } from "@/components/layout/AppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser();

  return (
    <AppShell user={user} demoMode={isDemoModeEnabled()}>
      {children}
    </AppShell>
  );
}
