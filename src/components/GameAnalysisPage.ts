import type { GameAnalysisPageData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";
import { TeamLogo } from "./TeamLogo";

export function GameAnalysisPage(data: GameAnalysisPageData): HTMLElement {
  const page = createElement("main", "main-content page-content");

  const back = createElement("a", "button button-ghost back-link", "Back to Today's Games");
  back.href = data.backHref;

  const hero = createElement("section", "analysis-hero panel");
  const matchup = createElement("div", "analysis-matchup");
  const away = createElement("div", "team-line large");
  mountChildren(away, [TeamLogo(data.game.awayLogo), createElement("strong", "", data.game.awayAbbr)]);
  const home = createElement("div", "team-line large");
  mountChildren(home, [TeamLogo(data.game.homeLogo), createElement("strong", "", data.game.homeAbbr)]);
  mountChildren(matchup, [away, createElement("span", "at-divider", "at"), home]);

  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", "Detailed game analysis"),
    createElement("h1", "page-title", data.game.matchup),
    createElement("p", "page-summary", data.analysis.headline),
    FreshnessStamp(data.freshness)
  ]);

  const scoreRow = createElement("div", "game-score-row analysis-scores");
  const environment = createElement("div", "score-pill");
  mountChildren(environment, [
    createElement("span", "", "HR environment"),
    createElement("strong", "", `${data.game.homeRunEnvironmentScore}`)
  ]);
  const confidence = createElement("div", "score-pill");
  mountChildren(confidence, [
    createElement("span", "", "AI confidence"),
    createElement("strong", "", data.game.aiConfidenceScore)
  ]);
  mountChildren(scoreRow, [environment, confidence]);

  mountChildren(hero, [matchup, titleBlock, scoreRow]);

  const analysis = createElement("section", "panel analysis-panel");
  const list = createElement("ul", "angle-list");
  data.analysis.bullets.forEach((bullet) => list.appendChild(createElement("li", "", bullet)));
  mountChildren(analysis, [
    createElement("p", "eyebrow", "Provider-driven read"),
    createElement("h2", "", "Research Notes"),
    list
  ]);

  return mountChildren(page, [back, hero, analysis]);
}
