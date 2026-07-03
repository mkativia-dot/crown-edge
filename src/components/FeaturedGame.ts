import type { FeaturedGame as FeaturedGameData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

export function FeaturedGame(game: FeaturedGameData): HTMLElement {
  const section = createElement("section", "featured-game");
  section.id = "featured";

  const overview = createElement("article", "featured-main panel");
  const title = createElement("div", "section-title-block");
  mountChildren(title, [
    createElement("p", "eyebrow", game.eyebrow),
    createElement("h2", "", game.title),
    FreshnessStamp(game.freshness)
  ]);

  const gameMeta = createElement("div", "game-meta-grid");
  game.metaItems.forEach(({ label, value }) => {
    const item = createElement("div", "game-meta-item");
    mountChildren(item, [createElement("span", "", label), createElement("strong", "", value)]);
    gameMeta.appendChild(item);
  });

  const note = createElement("p", "featured-note", game.matchupNote);
  const angleList = createElement("ul", "angle-list");
  game.angles.forEach((angle) => {
    angleList.appendChild(createElement("li", "", angle));
  });

  const score = createElement("aside", "environment-score panel interactive-card");
  mountChildren(score, [
    createElement("span", "card-meta", game.environmentLabel),
    createElement("strong", "score-number", `${game.environmentScore}`),
    createElement("p", "", game.environmentDescription)
  ]);

  mountChildren(overview, [title, gameMeta, note, angleList]);
  return mountChildren(section, [overview, score]);
}
