import type { BallparkSection } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

export function BallparkBoard(sectionData: BallparkSection): HTMLElement {
  const section = createElement("section", "panel ballpark-panel");
  section.id = "parks";

  const header = createElement("div", "section-header");
  mountChildren(header, [
    createElement("div", "section-title-block"),
    createElement("span", "section-chip", sectionData.chip)
  ]);
  header.querySelector(".section-title-block")?.append(
    createElement("p", "eyebrow", sectionData.eyebrow),
    createElement("h2", "", sectionData.title),
    FreshnessStamp(sectionData.freshness)
  );

  const list = createElement("div", "ballpark-list");
  sectionData.ballparks.forEach((park, index) => {
    const row = createElement("article", "ballpark-row interactive-card");
    mountChildren(row, [
      createElement("span", "rank", `0${index + 1}`),
      createElement("div", "park-copy"),
      createElement("strong", "park-score", `${park.score}`)
    ]);
    row.querySelector(".park-copy")?.append(
      createElement("h3", "", park.park),
      createElement("p", "park-matchup", park.matchup),
      createElement("p", "park-driver", park.driver)
    );
    list.appendChild(row);
  });

  return mountChildren(section, [header, list]);
}
