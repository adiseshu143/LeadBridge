import type { DiscoveredBuyer, ProviderCapability } from "@/types";

export interface ProviderSearchParams {
  provider: "hunter" | "apollo";
  domain?: string;
  companyName?: string;
  country?: string;
  state?: string;
  city?: string;
  industry?: string;
  companySize?: string;
  designation?: string;
  department?: string;
  keywords?: string;
  page?: number;
  limit?: number;
}

export interface ProviderSearchResult {
  provider: "hunter" | "apollo";
  configured: boolean;
  items: DiscoveredBuyer[];
  total: number;
  page: number;
  limit: number;
  rateLimitRemaining?: number;
  warning?: string;
}

export interface DiscoveryProvider {
  readonly id: "hunter" | "apollo";
  getCapability(): ProviderCapability;
  isConfigured(): boolean;
  search(params: ProviderSearchParams): Promise<ProviderSearchResult>;
}
