import type { NewsSectionData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

export function NewsSection(sectionData: NewsSectionData): HTMLElement {
  const section = createElement("section", "news-section");
  section.id = "news";

  const header = createElement("div", "section-header");
  const title = createElement("div", "section-title-block");
  mountChildren(title, [
    createElement("p", "eyebrow", sectionData.eyebrow),
    createElement("h2", "", sectionData.title),
    FreshnessStamp(sectionData.freshness)
  ]);
  mountChildren(header, [title, createElement("span", "section-chip", sectionData.chip)]);

  const grid = createElement("div", "news-grid");
  sectionData.items.forEach((item) => {
    const card = createElement("article", "news-card interactive-card");
    mountChildren(card, [
      createElement("span", "news-source", `${item.source} · ${item.time}`),
      createElement("h3", "", item.title),
      createElement("p", "", item.summary)
    ]);
    grid.appendChild(card);
  });

  return mountChildren(section, [header, grid]);
}
