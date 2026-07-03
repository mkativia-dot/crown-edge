import type { ProviderResult, SectionFreshness } from "../lib/types";

export function freshnessFromProviders(...providers: Array<ProviderResult<unknown>>): SectionFreshness {
  const latest = providers
    .map((provider) => provider.updatedAt)
    .sort((left, right) => Date.parse(right) - Date.parse(left))[0];

  return {
    label: `Data freshness: ${new Date(latest).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    })}`
  };
}
