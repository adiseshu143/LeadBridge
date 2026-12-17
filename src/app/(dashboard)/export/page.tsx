import { requirePageUser } from "@/lib/auth/session";
import { ExportClient } from "@/components/export/ExportClient";
import type { ExportFormat } from "@/types";

export default async function ExportPage() {
  const user = await requirePageUser();
  return (
    <ExportClient
      defaultFormat={(user.defaultExportFormat as ExportFormat) || "xlsx"}
    />
  );
}
