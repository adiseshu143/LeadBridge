import { normalizeDomain, standardizeCountry } from "@/lib/validations/cleaning";
import type { DiscoveredBuyer, ProviderCapability, VerificationStatus } from "@/types";
import type {
  DiscoveryProvider,
  ProviderSearchParams,
  ProviderSearchResult,
} from "./types";

interface HunterEmailItem {
  value?: string;
  type?: string;
  confidence?: number;
  first_name?: string;
  last_name?: string;
  position?: string;
  department?: string;
  linkedin?: string;
  phone_number?: string;
  verification?: {
    status?: string;
    date?: string;
  };
}

interface HunterDomainSearchResponse {
  data?: {
    domain?: string;
    organization?: string;
    country?: string;
    state?: string;
    industry?: string;
    emails?: HunterEmailItem[];
  };
  meta?: {
    results?: number;
    limit?: number;
    offset?: number;
  };
  errors?: Array<{ id?: string; code?: number; details?: string }>;
}

const HUNTER_DEPARTMENTS = new Set([
  "executive",
  "it",
  "finance",
  "management",
  "sales",
  "legal",
  "support",
  "hr",
  "marketing",
  "communication",
  "education",
  "design",
  "health",
  "operations",
]);

function mapHunterVerification(status?: string): VerificationStatus {
  if (status === "valid") return "Verified";
  if (status === "invalid") return "Invalid";
  return "Pending";
}

export class HunterProvider implements DiscoveryProvider {
  readonly id = "hunter" as const;

  private getApiKey(): string | null {
    const key = process.env.HUNTER_API_KEY?.trim();
    return key && key.length > 0 ? key : null;
  }

  isConfigured(): boolean {
    return this.getApiKey() !== null;
  }

  getCapability(): ProviderCapability {
    return {
      id: "hunter",
      name: "Hunter.io Domain Search",
      configured: this.isConfigured(),
      description:
        "Finds publicly listed business contacts and emails for a company domain or organization name via Hunter.io v2 Domain Search.",
      supportedFilters: ["domain", "companyName", "department"],
      setupEnvVar: "HUNTER_API_KEY",
      setupInstructions:
        "Add HUNTER_API_KEY=your_hunter_api_key to .env.local (or Vercel Environment Variables) and restart the server.",
    };
  }

  async search(params: ProviderSearchParams): Promise<ProviderSearchResult> {
    const apiKey = this.getApiKey();
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(20, Math.max(1, params.limit ?? 10));

    if (!apiKey) {
      return {
        provider: "hunter",
        configured: false,
        items: [],
        total: 0,
        page,
        limit,
        warning: "API provider not configured",
      };
    }

    const domain = normalizeDomain(params.domain);
    const company = params.companyName?.trim();
    if (!domain && !company) {
      throw new Error(
        "Hunter.io Domain Search requires either a Website Domain (e.g. acme.com) or a Company Name."
      );
    }

    const query = new URLSearchParams();
    if (domain) query.set("domain", domain);
    else if (company) query.set("company", company);

    query.set("limit", String(limit));
    query.set("offset", String((page - 1) * limit));

    if (params.department) {
      const normalizedDept = params.department.trim().toLowerCase();
      if (HUNTER_DEPARTMENTS.has(normalizedDept)) {
        query.set("department", normalizedDept);
      }
    }
    query.set("api_key", apiKey);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `https://api.hunter.io/v2/domain-search?${query.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
          cache: "no-store",
        }
      );

      const rateLimitRemainingHeader = response.headers.get(
        "X-RateLimit-Remaining"
      );
      const rateLimitRemaining = rateLimitRemainingHeader
        ? Number(rateLimitRemainingHeader)
        : undefined;

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "Hunter.io rejected the API key (invalid or unauthorized HUNTER_API_KEY)."
        );
      }
      if (response.status === 429) {
        throw new Error(
          "Hunter.io API rate limit or monthly quota reached. Try again later."
        );
      }
      if (!response.ok) {
        throw new Error(
          `Hunter.io API request failed with status ${response.status}.`
        );
      }

      const payload = (await response.json()) as HunterDomainSearchResponse;
      if (payload.errors && payload.errors.length > 0) {
        throw new Error(
          payload.errors[0]?.details || "Hunter.io returned an API error."
        );
      }

      const data = payload.data;
      const emails = data?.emails ?? [];
      const resolvedDomain = data?.domain ?? domain ?? "";
      const orgName =
        data?.organization || company || resolvedDomain || "Unknown Company";
      const country = standardizeCountry(
        data?.country || params.country || "Other"
      );

      const items: DiscoveredBuyer[] = emails.map((entry, idx) => {
        const fullName = [entry.first_name, entry.last_name]
          .filter(Boolean)
          .join(" ")
          .trim();

        const verificationStatus = mapHunterVerification(
          entry.verification?.status
        );
        const verificationEvidence =
          verificationStatus !== "Pending"
            ? `Hunter.io verification status: ${entry.verification?.status}${entry.verification?.date ? ` (${entry.verification.date})` : ""}`
            : null;

        return {
          externalId: `hunter:${resolvedDomain}:${entry.value ?? idx}`,
          provider: "Hunter.io",
          companyName: orgName,
          companyWebsite: resolvedDomain ? `https://${resolvedDomain}` : null,
          country: country || "Other",
          state: data?.state ?? null,
          city: null,
          industry: data?.industry ?? params.industry ?? null,
          companySize: null,
          contactName: fullName || null,
          designation: entry.position ?? null,
          department: entry.department ?? null,
          businessEmail: entry.value ?? null,
          businessPhone: entry.phone_number ?? null,
          professionalProfile: entry.linkedin ?? null,
          companyLinkedin: null,
          sourceUrl: resolvedDomain
            ? `https://hunter.io/search/${resolvedDomain}`
            : null,
          verificationStatus,
          verificationEvidence,
          lastUpdated: entry.verification?.date ?? null,
        };
      });

      return {
        provider: "hunter",
        configured: true,
        items,
        total: payload.meta?.results ?? items.length,
        page,
        limit,
        rateLimitRemaining: Number.isFinite(rateLimitRemaining)
          ? rateLimitRemaining
          : undefined,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Hunter.io API request timed out after 12 seconds.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
