import type { SectionFreshness } from "../lib/types";
import { createElement } from "../lib/dom";

export function FreshnessStamp(freshness: SectionFreshness): HTMLElement {
  return createElement("span", "freshness-stamp", freshness.label);
}
