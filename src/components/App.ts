import { getHomepageData } from "../data/homepageData";
import { getLiveIntegrationPageData } from "../data/liveIntegrationsData";
import { getProviderStatusItems } from "../data/providerStatusData";
import { getResearchDashboardData } from "../data/researchDashboardData";
import { getGameAnalysisPageData, getTodayGamesPageData } from "../data/todayGamesData";
import { createElement, mountChildren } from "../lib/dom";
import { BallparkBoard } from "./BallparkBoard";
import { DashboardGrid } from "./DashboardGrid";
import { FeaturedGame } from "./FeaturedGame";
import { GameAnalysisPage } from "./GameAnalysisPage";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { LiveIntegrationsPage } from "./LiveIntegrationsPage";
import { NewsSection } from "./NewsSection";
import { ProviderStatusBanner } from "./ProviderStatusBanner";
import { ResearchDashboardPage } from "./ResearchDashboardPage";
import { SignalTable } from "./SignalTable";
import { TodayGamesPage } from "./TodayGamesPage";

async function Homepage(date?: string): Promise<HTMLElement> {
  const homepageData = await getHomepageData(date);
  const main = createElement("main", "main-content");
  const sections = [
    Hero(homepageData.hero),
    DashboardGrid(homepageData.dashboard)
  ];

  if (homepageData.emptySlateMessage) {
    sections.push(createElement("section", "panel", homepageData.emptySlateMessage));
  }

  if (homepageData.featuredGame) {
    sections.push(FeaturedGame(homepageData.featuredGame));
  }

  mountChildren(main, [
    ...sections,
    SignalTable(homepageData.picks),
    BallparkBoard(homepageData.ballparks),
    NewsSection(homepageData.news)
  ]);

  return main;
}

async function CurrentPage(): Promise<HTMLElement> {
  const hash = window.location.hash;
  const [route, query = ""] = hash.slice(1).split("?");
  const params = new URLSearchParams(query);
  const selectedDate = params.get("date") ?? undefined;
  const oddsFilters = {
    sportsbook: params.get("sportsbook") ?? "",
    game: params.get("game") ?? "",
    team: params.get("team") ?? "",
    player: params.get("player") ?? "",
    propType: params.get("propType") ?? "",
    bestOddsOnly: params.get("bestOddsOnly") === "1"
  };
  const researchFilters = {
    team: params.get("team") ?? "",
    game: params.get("game") ?? "",
    sportsbook: params.get("sportsbook") ?? "",
    confidence: params.get("confidence") ?? "",
    minScore: params.get("minScore") ?? "",
    sort: params.get("sort") ?? ""
  };

  if (route === "games") {
    return TodayGamesPage(await getTodayGamesPageData(selectedDate, oddsFilters));
  }

  if (route === "research") {
    return ResearchDashboardPage(await getResearchDashboardData(selectedDate, researchFilters));
  }

  if (route === "integrations") {
    return LiveIntegrationsPage(await getLiveIntegrationPageData(selectedDate));
  }

  if (route.startsWith("game/")) {
    const gameId = route.replace("game/", "");
    const data = await getGameAnalysisPageData(gameId, selectedDate);
    if (data) {
      return GameAnalysisPage(data);
    }
    return TodayGamesPage(await getTodayGamesPageData(selectedDate));
  }

  return Homepage(selectedDate);
}

function selectedDateFromHash(): string | undefined {
  const [, query = ""] = window.location.hash.slice(1).split("?");
  return new URLSearchParams(query).get("date") ?? undefined;
}

export function App(): HTMLElement {
  const app = createElement("div", "app-shell");
  const statusMount = createElement("div", "provider-status-mount");
  const pageMount = createElement("div", "route-mount");
  let renderVersion = 0;

  function LoadingState(): HTMLElement {
    const main = createElement("main", "main-content page-content");
    const panel = createElement("section", "panel loading-panel");
    const title = createElement("h1", "page-title", "Loading Crown Edge");
    const steps = createElement("div", "loading-steps");
    ["Loading Schedule...", "Loading Weather...", "Loading Odds...", "Loading Batter Analytics..."].forEach((step) => {
      steps.appendChild(createElement("span", "loading-step", step));
    });
    return mountChildren(main, [mountChildren(panel, [title, steps])]);
  }

  function ErrorState(): HTMLElement {
    const main = createElement("main", "main-content page-content");
    const panel = createElement("section", "panel");
    mountChildren(panel, [
      createElement("p", "eyebrow", "Provider unavailable"),
      createElement("h1", "page-title", "Crown Edge"),
      createElement(
        "p",
        "page-summary",
        "Crown Edge could not refresh this page. Schedule, weather, odds, or analytics may be temporarily unavailable."
      ),
      createElement("p", "page-summary", "Try another date or refresh the page in a moment.")
    ]);
    return mountChildren(main, [panel]);
  }

  async function renderRoute(): Promise<void> {
    const currentRender = ++renderVersion;
    statusMount.replaceChildren(createElement("div", "provider-status-banner", "Loading provider status..."));
    pageMount.replaceChildren(LoadingState());
    try {
      const [providerStatus, page] = await Promise.all([
        getProviderStatusItems(selectedDateFromHash()),
        CurrentPage()
      ]);
      if (currentRender === renderVersion) {
        statusMount.replaceChildren(ProviderStatusBanner(providerStatus));
        pageMount.replaceChildren(page);
      }
    } catch (error) {
      console.error("Crown Edge route load failed", error);
      if (currentRender === renderVersion) {
        statusMount.replaceChildren(ProviderStatusBanner([
          { label: "Schedule", status: "Unavailable" },
          { label: "Weather", status: "Unavailable" },
          { label: "Odds", status: "Unavailable" },
          { label: "Pitchers", status: "Unavailable" },
          { label: "Batter Analytics", status: "Unavailable" },
          { label: "AI Score", status: "Unavailable" }
        ]));
        pageMount.replaceChildren(ErrorState());
      }
    }
  }

  const footer = createElement("footer", "site-footer", "Crown Edge · Premium MLB home run research for sharper slate decisions");
  window.addEventListener("hashchange", renderRoute);
  void renderRoute();

  return mountChildren(app, [statusMount, Header(), pageMount, footer]);
}
