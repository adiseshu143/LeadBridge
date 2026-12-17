import { requireApiUser } from "@/lib/auth/session";
import { getProviderCapabilities } from "@/lib/providers";
import { jsonError, jsonSuccess } from "@/lib/security/api-response";

export async function GET() {
  const authResult = await requireApiUser();
  if (authResult.error || !authResult.user) {
    return jsonError(authResult.error || "Unauthorized", authResult.status);
  }

  return jsonSuccess(
    { providers: getProviderCapabilities() },
    "Discovery providers retrieved."
  );
}
