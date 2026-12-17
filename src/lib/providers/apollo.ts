import { standardizeCountry } from "@/lib/validations/cleaning";
import type { DiscoveredBuyer, ProviderCapability, VerificationStatus } from "@/types";
import type {
  DiscoveryProvider,
  ProviderSearchParams,
  ProviderSearchResult,
} from "./types";

interface ApolloPerson {
  id?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  title?: string;
  email?: string;
  email_status?: string;
  linkedin_url?: string;
  city?: string;
  state?: string;
  country?: string;
  departments?: string[];
  organization?: {
    name?: string;
    website_url?: string;
    primary_domain?: string;
    industry?: string;
    estimated_num_employees?: number;
    linkedin_url?: string;
    phone?: string;
  };
}

interface ApolloSearchResponse {
  people?: ApolloPerson[];
  pagination?: {
    page?: number;
    per_page?: number;
    total_entries?: number;
  };
  error?: string;
}

function mapApolloVerification(emailStatus?: string): VerificationStatus {
  if (emailStatus === "verified") return "Verified";
  if (emailStatus === "bounced" || emailStatus === "invalid") return "Invalid";
  return "Pending";
}

function mapEmployeeRange(count?: number): string | null {
  if (!count || count <= 0) return null;
  if (count <= 10) return "1-10";
  if (count <= 50) return "11-50";
  if (count <= 200) return "51-200";
  if (count <= 500) return "201-500";
  if (count <= 1000) return "501-1000";
  if (count <= 5000) return "1001-5000";
  return "5000+";
}

export class ApolloProvider implements DiscoveryProvider {
  readonly id = "apollo" as const;

  private getApiKey(): string | null {
    const key = process.env.APOLLO_API_KEY?.trim();
    return key && key.length > 0 ? key : null;
  }

  isConfigured(): boolean {
    return this.getApiKey() !== null;
  }

  getCapability(): ProviderCapability {
    return {
      id: "apollo",
      name: "Apollo.io People Search",
      configured: this.isConfigured(),
      description:
        "Searches B2B organizations and decision-makers by country, title, company keywords, and industry via Apollo.io API v1.",
      supportedFilters: [
        "country",
        "designation",
        "keywords",
        "companyName",
        "domain",
      ],
      setupEnvVar: "APOLLO_API_KEY",
      setupInstructions:
        "Add APOLLO_API_KEY=your_apollo_api_key to .env.local (or Vercel Environment Variables) and restart the server.",
    };
  }

  async search(params: ProviderSearchParams): Promise<ProviderSearchResult> {
    const apiKey = this.getApiKey();
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(25, Math.max(1, params.limit ?? 10));

    if (!apiKey) {
      return {
        provider: "apollo",
        configured: false,
        items: [],
        total: 0,
        page,
        limit,
        warning: "API provider not configured",
      };
    }

    const body: Record<string, unknown> = {
      page,
      per_page: limit,
    };

    const keywordParts = [
      params.keywords?.trim(),
      params.companyName?.trim(),
      params.industry?.trim(),
    ].filter(Boolean);

    if (keywordParts.length > 0) {
      body.q_keywords = keywordParts.join(" ");
    }
    if (params.designation?.trim()) {
      body.person_titles = [params.designation.trim()];
    }
    if (params.country?.trim()) {
      const location = [params.city?.trim(), params.state?.trim(), params.country.trim()]
        .filter(Boolean)
        .join(", ");
      body.organization_locations = [location];
    }
    if (params.domain?.trim()) {
      body.q_organization_domains = params.domain.trim();
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        "https://api.apollo.io/api/v1/mixed_people/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-cache",
            "X-Api-Key": apiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
          cache: "no-store",
        }
      );

      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "Apollo.io rejected the API key or your plan does not authorize this endpoint."
        );
      }
      if (response.status === 429) {
        throw new Error(
          "Apollo.io API rate limit or credit quota exceeded. Try again later."
        );
      }
      if (!response.ok) {
        throw new Error(
          `Apollo.io API request failed with status ${response.status}.`
        );
      }

      const payload = (await response.json()) as ApolloSearchResponse;
      if (payload.error) {
        throw new Error(payload.error);
      }

      const people = payload.people ?? [];
      const items: DiscoveredBuyer[] = people.map((person, idx) => {
        const org = person.organization;
        const website =
          org?.website_url ||
          (org?.primary_domain ? `https://${org.primary_domain}` : null);
        const verificationStatus = mapApolloVerification(person.email_status);

        return {
          externalId: `apollo:${person.id ?? idx}`,
          provider: "Apollo.io",
          companyName: org?.name || "Unknown Organization",
          companyWebsite: website,
          country: standardizeCountry(person.country || params.country || "Other"),
          state: person.state ?? null,
          city: person.city ?? null,
          industry: org?.industry ?? params.industry ?? null,
          companySize: mapEmployeeRange(org?.estimated_num_employees),
          contactName:
            person.name ||
            [person.first_name, person.last_name].filter(Boolean).join(" ") ||
            null,
          designation: person.title ?? null,
          department: person.departments?.[0] ?? null,
          businessEmail: person.email ?? null,
          businessPhone: org?.phone ?? null,
          professionalProfile: person.linkedin_url ?? null,
          companyLinkedin: org?.linkedin_url ?? null,
          sourceUrl: website,
          verificationStatus,
          verificationEvidence:
            verificationStatus !== "Pending"
              ? `Apollo.io email_status: ${person.email_status}`
              : null,
          lastUpdated: null,
        };
      });

      return {
        provider: "apollo",
        configured: true,
        items,
        total: payload.pagination?.total_entries ?? items.length,
        page,
        limit,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("Apollo.io API request timed out after 12 seconds.");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
