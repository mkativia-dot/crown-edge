import type { DashboardSection } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

export function DashboardGrid(sectionData: DashboardSection): HTMLElement {
  const section = createElement("section", "dashboard-section");
  section.id = "dashboard";
  section.appendChild(FreshnessStamp(sectionData.freshness));

  const grid = createElement("div", "dashboard-grid");

  sectionData.cards.forEach((item) => {
    const card = createElement("article", "dashboard-card interactive-card");
    mountChildren(card, [
      createElement("span", "card-meta", item.meta),
      createElement("p", "metric-label", item.label),
      createElement("strong", "metric-value", item.value),
      createElement("p", "metric-detail", item.detail),
      createElement("span", "metric-accent", item.accent)
    ]);
    grid.appendChild(card);
  });

  section.appendChild(grid);
  return section;
}
