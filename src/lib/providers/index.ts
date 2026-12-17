import type { ProviderCapability } from "@/types";
import { ApolloProvider } from "./apollo";
import { HunterProvider } from "./hunter";
import type { DiscoveryProvider } from "./types";

const providers: Record<"hunter" | "apollo", DiscoveryProvider> = {
  hunter: new HunterProvider(),
  apollo: new ApolloProvider(),
};

export function getProvider(id: "hunter" | "apollo"): DiscoveryProvider {
  return providers[id];
}

export function getProviderCapabilities(): ProviderCapability[] {
  return [providers.hunter.getCapability(), providers.apollo.getCapability()];
}

export * from "./types";
