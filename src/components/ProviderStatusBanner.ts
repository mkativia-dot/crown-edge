import type { ProviderStatusItem } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";

function statusClass(status: ProviderStatusItem["status"]): string {
  if (status === "Connected") {
    return "connected";
  }
  if (status === "Partial") {
    return "partial";
  }
  if (status === "API Key Required") {
    return "key-required";
  }
  return "unavailable";
}

export function ProviderStatusBanner(items: ProviderStatusItem[]): HTMLElement {
  const banner = createElement("div", "provider-status-banner");
  items.forEach((item) => {
    const chip = createElement("span", `provider-status-chip ${statusClass(item.status)}`);
    mountChildren(chip, [
      createElement("strong", "", item.label),
      createElement("span", "", item.status)
    ]);
    banner.appendChild(chip);
  });
  return banner;
}
