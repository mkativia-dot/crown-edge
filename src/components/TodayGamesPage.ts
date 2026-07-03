import type { TodayGameCard, TodayGamesPageData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";
import { TeamLogo } from "./TeamLogo";

type GamesHrefOverrides = {
  date?: string;
  sportsbook?: string;
  game?: string;
  team?: string;
  player?: string;
  propType?: string;
  bestOddsOnly?: boolean;
};

function gamesHref(data: TodayGamesPageData, overrides: GamesHrefOverrides = {}): string {
  const params = new URLSearchParams();
  params.set("date", overrides.date ?? data.slateDate);

  const sportsbook = overrides.sportsbook ?? data.filters.sportsbook;
  const game = overrides.game ?? data.filters.game;
  const team = overrides.team ?? data.filters.team;
  const player = overrides.player ?? data.filters.player;
  const propType = overrides.propType ?? data.filters.propType;
  const bestOddsOnly = overrides.bestOddsOnly ?? data.filters.bestOddsOnly;

  if (sportsbook) params.set("sportsbook", sportsbook);
  if (game) params.set("game", game);
  if (team) params.set("team", team);
  if (player) params.set("player", player);
  if (propType) params.set("propType", propType);
  if (bestOddsOnly) params.set("bestOddsOnly", "1");

  return `#games?${params.toString()}`;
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

function GameCard(game: TodayGameCard): HTMLElement {
  const card = createElement("article", "today-game-card interactive-card");

  const matchup = createElement("div", "game-card-matchup");
  const away = createElement("div", "team-line");
  mountChildren(away, [TeamLogo(game.awayLogo), createElement("strong", "", game.awayAbbr)]);
  const at = createElement("span", "at-divider", "at");
  const home = createElement("div", "team-line");
  mountChildren(home, [TeamLogo(game.homeLogo), createElement("strong", "", game.homeAbbr)]);
  mountChildren(matchup, [away, at, home]);

  const fullNames = createElement("p", "game-card-teams", `${game.awayTeam} at ${game.homeTeam}`);

  const metaGrid = createElement("div", "game-card-meta");
  [
    ["Game id", game.sourceGameId],
    ["Game time", game.gameTime],
    ["Game status", game.gameStatus],
    ["Ballpark", game.ballpark],
    ["Temperature", game.temperature],
    ["Wind", game.wind],
    ["Humidity", game.humidity],
    ["Precipitation", game.precipitationChance],
    ["Roof status", game.roofStatus],
    ["Weather updated", game.weatherLastUpdated]
  ].forEach(([label, value]) => {
    const item = createElement("div", "game-card-meta-item");
    mountChildren(item, [createElement("span", "", label), createElement("strong", "", value)]);
    metaGrid.appendChild(item);
  });

  const pitcherBlock = createElement("div", "pitcher-block");
  pitcherBlock.appendChild(createElement("span", "mini-label", "Probable pitchers"));
  game.probablePitchers.forEach((pitcher) => {
    const row = createElement("div", "pitcher-row");
    const statParts = [
      pitcher.throwingHand ? `${pitcher.throwingHand} hand` : undefined,
      pitcher.era ? `ERA ${pitcher.era}` : undefined,
      pitcher.whip ? `WHIP ${pitcher.whip}` : undefined,
      pitcher.strikeouts === undefined ? undefined : `${pitcher.strikeouts} K`,
      pitcher.homeRunsAllowed === undefined ? undefined : `${pitcher.homeRunsAllowed} HR allowed`
    ].filter(Boolean);
    const recentStarts = pitcher.lastFiveStarts?.length
      ? ` · Last 5: ${pitcher.lastFiveStarts.join(" | ")}`
      : "";
    const detail = pitcher.name === "Probable pitcher not announced"
      ? "Probable pitcher not announced"
      : `${statParts.join(" · ") || "Live MLB probable pitcher"}${recentStarts}`;
    mountChildren(row, [
      createElement("strong", "", `${pitcher.team} · ${pitcher.name}`),
      createElement("span", "", detail)
    ]);
    pitcherBlock.appendChild(row);
  });

  const sportsbookBlock = createElement("div", "sportsbook-block");
  sportsbookBlock.appendChild(createElement("span", "mini-label", "Sportsbook odds"));
  if (game.sportsbook) {
    [
      ["Sportsbook", game.sportsbook.sportsbookName],
      ["Moneyline", game.sportsbook.moneyline],
      ["Run line", game.sportsbook.runLine],
      ["Total", game.sportsbook.total]
    ].forEach(([label, value]) => {
      const row = createElement("div", "odds-row");
      mountChildren(row, [createElement("span", "", label), createElement("strong", "", value)]);
      sportsbookBlock.appendChild(row);
    });

    if (game.sportsbook.gameOdds.length) {
      game.sportsbook.gameOdds.forEach((book) => {
        const row = createElement("div", "odds-row");
        mountChildren(row, [
          createElement("span", "", `${book.sportsbookLogo} · ${book.sportsbookName}`),
          createElement(
            "strong",
            "",
            book.isAvailable ? `ML ${book.moneyline} · RL ${book.runLine} · ${book.total}` : "Sportsbook odds unavailable"
          )
        ]);
        sportsbookBlock.appendChild(row);
      });
    }

    const props = game.sportsbook.playerProps;
    if (props.length) {
      props.forEach((prop) => {
        const row = createElement("div", "odds-row hr-prop-row");
        const line = prop.line === undefined ? "" : ` O ${prop.line}`;
        const badge = prop.isBest ? " · Best Odds" : "";
        mountChildren(row, [
          createElement("span", "", `${prop.propType}: ${prop.player}${line}`),
          createElement("strong", "", `${prop.odds} · ${prop.sportsbookLogo} ${prop.sportsbookName}${badge}`)
        ]);
        sportsbookBlock.appendChild(row);
      });
    } else {
      const empty = createElement("div", "odds-row");
      mountChildren(empty, [
        createElement("span", "", "Player props"),
        createElement("strong", "", "Player market unavailable")
      ]);
      sportsbookBlock.appendChild(empty);
    }
  } else {
    const empty = createElement("div", "odds-row");
    mountChildren(empty, [
      createElement("span", "", "Status"),
      createElement("strong", "", "Sportsbook odds unavailable")
    ]);
    sportsbookBlock.appendChild(empty);
  }

  const scoreRow = createElement("div", "game-score-row");
  const environment = createElement("div", "score-pill");
  mountChildren(environment, [
    createElement("span", "", "HR environment"),
    createElement("strong", "", `${game.homeRunEnvironmentScore}`)
  ]);
  const confidence = createElement("div", "score-pill");
  mountChildren(confidence, [
    createElement("span", "", "AI confidence"),
    createElement("strong", "", game.aiConfidenceScore)
  ]);
  mountChildren(scoreRow, [environment, confidence]);

  const action = createElement("a", "button button-primary game-card-action", "Open Analysis");
  action.href = game.detailHref;

  return mountChildren(card, [matchup, fullNames, metaGrid, pitcherBlock, sportsbookBlock, scoreRow, action]);
}

function DateSelector(data: TodayGamesPageData): HTMLElement {
  const controls = createElement("div", "hero-actions");
  const today = createElement("a", "button button-ghost", "Today");
  today.href = gamesHref(data, { date: data.todayDate });
  const tomorrow = createElement("a", "button button-ghost", "Tomorrow");
  tomorrow.href = gamesHref(data, { date: data.tomorrowDate });
  const input = createElement("input", "button button-ghost") as HTMLInputElement;
  input.type = "date";
  input.value = data.slateDate;
  input.setAttribute("aria-label", "Choose MLB slate date");
  input.addEventListener("change", () => {
    if (input.value) {
      window.location.hash = gamesHref(data, { date: input.value });
    }
  });

  return mountChildren(controls, [today, tomorrow, input]);
}

function OddsFilters(data: TodayGamesPageData): HTMLElement {
  const controls = createElement("div", "hero-actions");
  const navigate = (overrides: GamesHrefOverrides) => {
    window.location.hash = gamesHref(data, overrides);
  };
  const bestOdds = createElement("label", "button button-ghost");
  const checkbox = createElement("input") as HTMLInputElement;
  checkbox.type = "checkbox";
  checkbox.checked = data.filters.bestOddsOnly;
  checkbox.addEventListener("change", () => navigate({ bestOddsOnly: checkbox.checked }));
  mountChildren(bestOdds, [checkbox, createElement("span", "", "Best odds only")]);

  return mountChildren(controls, [
    SelectFilter("Sportsbook", data.filters.sportsbook, data.filters.sportsbookOptions, (sportsbook) => navigate({ sportsbook })),
    SelectFilter("Game", data.filters.game, data.filters.gameOptions, (game) => navigate({ game })),
    SelectFilter("Team", data.filters.team, data.filters.teamOptions, (team) => navigate({ team })),
    SelectFilter("Player", data.filters.player, data.filters.playerOptions, (player) => navigate({ player })),
    SelectFilter("Prop type", data.filters.propType, data.filters.propTypeOptions, (propType) => navigate({ propType })),
    bestOdds
  ]);
}

export function TodayGamesPage(data: TodayGamesPageData): HTMLElement {
  const page = createElement("main", "main-content page-content");

  const header = createElement("section", "page-hero panel");
  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", data.eyebrow),
    createElement("h1", "page-title", data.title),
    createElement("span", "section-chip", `Slate date ${data.slateDate}`),
    createElement("p", "page-summary", data.summary),
    DateSelector(data),
    OddsFilters(data),
    FreshnessStamp(data.freshness)
  ]);
  mountChildren(header, [titleBlock, createElement("span", "section-chip", `${data.cards.length} games`)]);

  const grid = createElement("section", "today-games-grid");
  if (data.cards.length) {
    data.cards.forEach((game) => grid.appendChild(GameCard(game)));
  } else {
    grid.appendChild(createElement("article", "panel", "No MLB games scheduled."));
  }

  return mountChildren(page, [header, grid]);
}
