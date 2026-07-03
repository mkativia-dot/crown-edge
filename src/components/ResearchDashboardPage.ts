import type { ResearchDashboardPageData, ResearchPlayerCard } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

type ResearchHrefOverrides = {
  date?: string;
  team?: string;
  game?: string;
  sportsbook?: string;
  confidence?: string;
  minScore?: string;
  sort?: string;
};

const SORT_OPTIONS = ["Highest AI Score", "Best HR Odds", "Highest Barrel %", "Most Hard Hit %"];

function researchHref(data: ResearchDashboardPageData, overrides: ResearchHrefOverrides = {}): string {
  const params = new URLSearchParams();
  params.set("date", overrides.date ?? data.slateDate);

  const team = overrides.team ?? data.filters.team;
  const game = overrides.game ?? data.filters.game;
  const sportsbook = overrides.sportsbook ?? data.filters.sportsbook;
  const confidence = overrides.confidence ?? data.filters.confidence;
  const minScore = overrides.minScore ?? data.filters.minScore;
  const sort = overrides.sort ?? data.filters.sort;

  if (team) params.set("team", team);
  if (game) params.set("game", game);
  if (sportsbook) params.set("sportsbook", sportsbook);
  if (confidence) params.set("confidence", confidence);
  if (minScore) params.set("minScore", minScore);
  if (sort && sort !== SORT_OPTIONS[0]) params.set("sort", sort);

  return `#research?${params.toString()}`;
}

function SelectFilter(
  label: string,
  value: string,
  options: string[],
  onChange: (value: string) => void
): HTMLElement {
  const wrapper = createElement("label", "button button-ghost");
  const select = createElement("select") as HTMLSelectElement;
  select.setAttribute("aria-label", label);
  select.appendChild(new Option(label, ""));
  options.forEach((option) => select.appendChild(new Option(option, option)));
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  mountChildren(wrapper, [select]);
  return wrapper;
}

function DateSelector(data: ResearchDashboardPageData): HTMLElement {
  const controls = createElement("div", "hero-actions");
  const today = createElement("a", "button button-ghost", "Today");
  today.href = researchHref(data, { date: data.todayDate });
  const tomorrow = createElement("a", "button button-ghost", "Tomorrow");
  tomorrow.href = researchHref(data, { date: data.tomorrowDate });
  const input = createElement("input", "button button-ghost") as HTMLInputElement;
  input.type = "date";
  input.value = data.slateDate;
  input.setAttribute("aria-label", "Choose research slate date");
  input.addEventListener("change", () => {
    if (input.value) {
      window.location.hash = researchHref(data, { date: input.value });
    }
  });

  return mountChildren(controls, [today, tomorrow, input]);
}

function ResearchFilters(data: ResearchDashboardPageData): HTMLElement {
  const controls = createElement("div", "hero-actions");
  const navigate = (overrides: ResearchHrefOverrides) => {
    window.location.hash = researchHref(data, overrides);
  };

  const minScore = createElement("label", "button button-ghost");
  const input = createElement("input") as HTMLInputElement;
  input.type = "number";
  input.min = "0";
  input.max = "100";
  input.value = data.filters.minScore;
  input.setAttribute("aria-label", "Minimum AI score");
  input.addEventListener("change", () => navigate({ minScore: input.value }));
  mountChildren(minScore, [input]);

  return mountChildren(controls, [
    SelectFilter("Team", data.filters.team, data.filters.teamOptions, (team) => navigate({ team })),
    SelectFilter("Game", data.filters.game, data.filters.gameOptions, (game) => navigate({ game })),
    SelectFilter("Sportsbook", data.filters.sportsbook, data.filters.sportsbookOptions, (sportsbook) =>
      navigate({ sportsbook })
    ),
    SelectFilter("Confidence", data.filters.confidence, data.filters.confidenceOptions, (confidence) =>
      navigate({ confidence })
    ),
    minScore,
    SelectFilter("Sort", data.filters.sort, SORT_OPTIONS, (sort) => navigate({ sort }))
  ]);
}

function MetaGrid(items: Array<[string, string]>): HTMLElement {
  const grid = createElement("div", "game-card-meta");
  items.forEach(([label, value]) => {
    const item = createElement("div", "game-card-meta-item");
    mountChildren(item, [createElement("span", "", label), createElement("strong", "", value)]);
    grid.appendChild(item);
  });
  return grid;
}

function ResearchCard(card: ResearchPlayerCard): HTMLElement {
  const article = createElement("article", "today-game-card interactive-card");

  const header = createElement("div", "game-card-matchup");
  const player = createElement("div", "team-line");
  mountChildren(player, [createElement("strong", "", card.playerName), createElement("span", "", card.team)]);
  const score = createElement("div", "score-pill");
  mountChildren(score, [createElement("span", "", "AI Score"), createElement("strong", "", `${card.aiScore}`)]);
  mountChildren(header, [player, score]);

  const matchup = createElement("p", "game-card-teams", `${card.team} vs ${card.opponent} · ${card.matchup}`);

  const playerInfo = MetaGrid([
    ["Batting order", card.battingOrder],
    ["Starter", card.starterStatus],
    ["Ballpark", card.ballpark],
    ["Game time", card.gameTime],
    ["Weather", card.weatherSummary],
    ["Wind", card.wind],
    ["Temperature", card.temperature]
  ]);

  const pitcherBlock = createElement("div", "pitcher-block");
  pitcherBlock.appendChild(createElement("span", "mini-label", "Pitcher matchup"));
  const pitcherRow = createElement("div", "pitcher-row");
  mountChildren(pitcherRow, [
    createElement("strong", "", card.opposingPitcher),
    createElement(
      "span",
      "",
      `Throws ${card.pitcherThrows} · ERA ${card.pitcherEra} · WHIP ${card.pitcherWhip} · HR allowed ${card.pitcherHrAllowed}`
    )
  ]);
  pitcherBlock.appendChild(pitcherRow);

  const batterStats = MetaGrid([
    ["Home runs", card.homeRuns],
    ["Barrel %", card.barrelPct],
    ["Hard Hit %", card.hardHitPct],
    ["Fly Ball %", card.flyBallPct],
    ["Pull %", card.pullPct],
    ["Exit Velocity", card.exitVelocity],
    ["Last 7", card.last7Games],
    ["Last 15", card.last15Games]
  ]);

  const oddsBlock = createElement("div", "sportsbook-block");
  oddsBlock.appendChild(createElement("span", "mini-label", "Sportsbook odds"));
  [
    ["Best Home Run odds", card.bestHrOdds],
    ["Best sportsbook", card.bestSportsbook],
    ["Other books", card.otherSportsbooks.length ? card.otherSportsbooks.join(" · ") : "Player market unavailable"]
  ].forEach(([label, value]) => {
    const row = createElement("div", "odds-row");
    mountChildren(row, [createElement("span", "", label), createElement("strong", "", value)]);
    oddsBlock.appendChild(row);
  });

  const analysisBlock = createElement("div", "sportsbook-block");
  analysisBlock.appendChild(createElement("span", "mini-label", "AI analysis"));
  const confidence = createElement("div", "game-score-row");
  const confidencePill = createElement("div", "score-pill");
  mountChildren(confidencePill, [createElement("span", "", "Confidence"), createElement("strong", "", card.confidence)]);
  mountChildren(confidence, [confidencePill]);
  analysisBlock.appendChild(confidence);
  card.reasons.slice(0, 4).forEach((reason) => {
    const row = createElement("div", "odds-row");
    mountChildren(row, [createElement("span", "", "Reason"), createElement("strong", "", reason)]);
    analysisBlock.appendChild(row);
  });

  return mountChildren(article, [header, matchup, playerInfo, pitcherBlock, batterStats, oddsBlock, analysisBlock]);
}

export function ResearchDashboardPage(data: ResearchDashboardPageData): HTMLElement {
  const page = createElement("main", "main-content page-content");

  const header = createElement("section", "page-hero panel");
  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", data.eyebrow),
    createElement("h1", "page-title", data.title),
    createElement("span", "section-chip", `Slate date ${data.slateDate}`),
    createElement("p", "page-summary", data.summary),
    DateSelector(data),
    ResearchFilters(data),
    FreshnessStamp(data.freshness)
  ]);
  mountChildren(header, [titleBlock, createElement("span", "section-chip", `${data.cards.length} players`)]);

  const grid = createElement("section", "today-games-grid");
  if (data.cards.length) {
    data.cards.forEach((card) => grid.appendChild(ResearchCard(card)));
  } else {
    grid.appendChild(
      createElement(
        "article",
        "panel",
        data.emptySlateMessage ?? "No live batter analytics available for this slate yet."
      )
    );
  }

  return mountChildren(page, [header, grid]);
}
