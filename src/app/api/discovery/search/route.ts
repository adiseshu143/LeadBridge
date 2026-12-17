import { NextRequest } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth/session";
import { getProvider } from "@/lib/providers";
import {
  jsonError,
  jsonSuccess,
  sanitizeErrorMessage,
  verifySameOrigin,
} from "@/lib/security/api-response";
import { logActivity } from "@/services/activity";
import { buildUserBuyerDuplicateIndex } from "@/services/buyers";
import { buildDuplicateKeys } from "@/lib/validations/cleaning";

const searchSchema = z.object({
  provider: z.enum(["hunter", "apollo"]),
  domain: z.string().optional(),
  companyName: z.string().optional(),
  country: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  industry: z.string().optional(),
  companySize: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  keywords: z.string().optional(),
  page: z.number().int().min(1).max(20).optional(),
  limit: z.number().int().min(1).max(25).optional(),
});

export async function POST(request: NextRequest) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin.", 403);
    }
    const authResult = await requireApiUser();
    if (authResult.error || !authResult.user) {
      return jsonError(authResult.error || "Unauthorized", authResult.status);
    }

    const body = await request.json().catch(() => null);
    const parsed = searchSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid discovery query.",
        400
      );
    }

    const provider = getProvider(parsed.data.provider);
    if (!provider.isConfigured()) {
      return jsonSuccess(
        {
          provider: parsed.data.provider,
          configured: false,
          items: [],
          total: 0,
          page: parsed.data.page ?? 1,
          limit: parsed.data.limit ?? 10,
          warning: "API provider not configured",
          capability: provider.getCapability(),
        },
        "API provider not configured."
      );
    }

    const result = await provider.search(parsed.data);
    const existingIndex = await buildUserBuyerDuplicateIndex(authResult.user.id);

    const annotatedItems = result.items.map((item) => {
      const keys = buildDuplicateKeys({
        businessEmail: item.businessEmail,
        companyWebsite: item.companyWebsite,
        contactName: item.contactName,
        companyName: item.companyName,
        country: item.country,
      });
      const alreadyExists = Boolean(
        (keys.normalizedEmail && existingIndex.byEmail.has(keys.normalizedEmail)) ||
          (keys.domainContactKey &&
            existingIndex.byDomainContact.has(keys.domainContactKey))
      );
      return { ...item, alreadyExists };
    });

    await logActivity({
      userId: authResult.user.id,
      activityType: "API Search Performed",
      recordCount: annotatedItems.length,
      description: `Performed ${provider.getCapability().name} search (${annotatedItems.length} results)`,
      metadata: {
        provider: parsed.data.provider,
        domain: parsed.data.domain,
        country: parsed.data.country,
      },
    });

    return jsonSuccess(
      { ...result, items: annotatedItems },
      "Discovery search completed."
    );
  } catch (error) {
    return jsonError(sanitizeErrorMessage(error), 400);
  }
}
