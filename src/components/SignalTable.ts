import type { PicksSection, PlayerSignal } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

type SignalDisplayMode = "top2" | "top3" | "all";

const displayModes: Array<{ label: string; value: SignalDisplayMode }> = [
  { label: "Top 2 per Game", value: "top2" },
  { label: "Top 3 per Game", value: "top3" },
  { label: "Show All Players", value: "all" }
];

function currentMode(): SignalDisplayMode {
  const [, query = ""] = window.location.hash.slice(1).split("?");
  const mode = new URLSearchParams(query).get("aiMode");
  return mode === "top3" || mode === "all" ? mode : "top2";
}

function modeHref(mode: SignalDisplayMode): string {
  const [, query = ""] = window.location.hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  if (mode === "top2") {
    params.delete("aiMode");
  } else {
    params.set("aiMode", mode);
  }
  const nextQuery = params.toString();
  return nextQuery ? `#signals?${nextQuery}` : "#signals";
}

function topPerGame(signals: PlayerSignal[], count: number): PlayerSignal[] {
  const byGame = signals.reduce((groups, signal) => {
    const current = groups.get(signal.gameId) ?? [];
    current.push(signal);
    groups.set(signal.gameId, current);
    return groups;
  }, new Map<string, PlayerSignal[]>());

  return [...byGame.values()]
    .flatMap((gameSignals) => [...gameSignals].sort((left, right) => right.edgeScore - left.edgeScore).slice(0, count))
    .sort((left, right) => right.edgeScore - left.edgeScore);
}

function visibleSignals(signals: PlayerSignal[], mode: SignalDisplayMode): PlayerSignal[] {
  if (mode === "all") {
    return signals;
  }
  return topPerGame(signals, mode === "top3" ? 3 : 2);
}

function SignalRow(signal: PlayerSignal): HTMLElement {
  const row = createElement("div", "signal-row");
  const player = createElement("span", "player-cell");
  const playerName = createElement("strong", "", signal.player);
  const playerMeta = createElement("small", "", `${signal.team} · ${signal.confidence}`);
  mountChildren(player, [playerName, playerMeta]);
  const matchup = createElement("span", "", signal.opponent);
  const park = createElement("span", "", signal.park);
  const edge = createElement("span", "edge-score", `${signal.edgeScore}`);
  const odds = createElement("span", "odds", signal.odds);
  const factors = createElement("span", "factor-list", signal.factors.join(" / "));
  mountChildren(row, [player, matchup, park, edge, odds, factors]);
  return row;
}

function TopTenPlays(signals: PlayerSignal[]): HTMLElement {
  const block = createElement("div", "top-ai-plays");
  const header = createElement("div", "section-header");
  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", "Slate-wide ranking"),
    createElement("h3", "", "Today's Top 10 AI Home Run Plays")
  ]);
  mountChildren(header, [titleBlock, createElement("span", "section-chip", "Slate-wide ranking")]);

  const grid = createElement("div", "top-ai-grid");
  signals.forEach((signal, index) => {
    const card = createElement("article", "top-ai-card interactive-card");
    mountChildren(card, [
      createElement("span", "rank", `${index + 1}`.padStart(2, "0")),
      createElement("strong", "", signal.player),
      createElement("span", "", `${signal.team} · ${signal.opponent}`),
      createElement("span", "edge-score", `${signal.edgeScore}`),
      createElement("small", "", signal.confidence)
    ]);
    grid.appendChild(card);
  });

  return mountChildren(block, [header, grid]);
}

function DisplayToggle(mode: SignalDisplayMode): HTMLElement {
  const controls = createElement("div", "signal-toggle");
  displayModes.forEach((displayMode) => {
    const link = createElement(
      "a",
      `button ${displayMode.value === mode ? "button-primary" : "button-ghost"}`,
      displayMode.label
    );
    link.href = modeHref(displayMode.value);
    controls.appendChild(link);
  });
  return controls;
}

export function SignalTable(sectionData: PicksSection): HTMLElement {
  const mode = currentMode();
  const displayedSignals = visibleSignals(sectionData.signals, mode);
  const section = createElement("section", "panel signal-panel");
  section.id = "signals";
  const header = createElement("div", "section-header");
  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", sectionData.eyebrow),
    createElement("h2", "", sectionData.title),
    createElement(
      "p",
      "page-summary",
      `${displayedSignals.length} players shown from ${sectionData.signals.length} scored hitters.`
    ),
    FreshnessStamp(sectionData.freshness)
  ]);
  mountChildren(header, [
    titleBlock,
    DisplayToggle(mode)
  ]);

  const table = createElement("div", "signal-table");
  const head = createElement("div", "signal-row signal-head");
  sectionData.columns.forEach((column) => head.appendChild(createElement("span", "", column)));
  table.appendChild(head);

  displayedSignals.forEach((signal) => table.appendChild(SignalRow(signal)));

  if (!sectionData.signals.length) {
    table.appendChild(createElement("div", "signal-row", "No AI Home Run Scores available for this slate."));
  }

  return mountChildren(section, [
    ...(sectionData.topPlays.length ? [TopTenPlays(sectionData.topPlays)] : []),
    header,
    table
  ]);
}
