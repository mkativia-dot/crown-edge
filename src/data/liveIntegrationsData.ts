import type { IntegrationProvider, LiveIntegrationPageData } from "../lib/types";
import { getAiScores } from "./providers/aiScores";
import { getBallparkFactors } from "./providers/ballparkFactors";
import { getBatterAnalytics } from "./providers/batterAnalytics";
import { getGames, localDateString } from "./providers/games";
import { getPitcherAnalytics } from "./providers/pitcherAnalytics";
import { getSportsbookOdds } from "./providers/sportsbookOdds";
import { getWeather } from "./providers/weather";

const providers: IntegrationProvider[] = [
  {
    id: "mlb-schedule",
    name: "MLB Schedule",
    purpose: "Live MLB schedule by selected date: team matchups, game ids, start times, venues, game status, and probable pitchers.",
    status: "connected",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "probable-pitchers",
    name: "Probable Pitchers",
    purpose: "Probable starting pitchers joined to each game on the slate.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "weather",
    name: "Weather",
    purpose: "Temperature, humidity, wind speed, wind direction, precipitation, and roof-sensitive conditions by ballpark.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "ballpark-data",
    name: "Ballpark Data",
    purpose: "Live park dimensions, home run factors, handedness edges, altitude, roof rules, and field orientation.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "batter-analytics",
    name: "Batter Analytics",
    purpose: "Barrel trend, hard-hit trend, launch profile, pitch-type damage, handedness splits, and lineup context.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "pitcher-analytics",
    name: "Pitcher Analytics",
    purpose: "Pitch mix, home run risk, contact allowed, handedness splits, recent workload, and probable-starter volatility.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "sportsbook-odds",
    name: "Sportsbook Odds",
    purpose: "Home run prop prices, book count, best available odds, market movement, and stale-line detection.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "news",
    name: "News",
    purpose: "Lineup notes, injuries, transactions, game context, beat updates, and late-breaking availability changes.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  },
  {
    id: "ai-engine",
    name: "AI Engine",
    purpose: "Model scoring, confidence grades, explanation drivers, stale-source checks, and research summaries.",
    status: "error",
    apiKeyConfigured: false,
    lastUpdated: new Date().toISOString(),
    testActionLabel: "Test Connection",
    refreshActionLabel: "Refresh"
  }
];

function formatLastUpdated(value: string): string {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export async function getLiveIntegrationPageData(date = localDateString()): Promise<LiveIntegrationPageData> {
  const gamesProvider = await getGames(date);
  const weatherProvider = await getWeather(gamesProvider.data);
  const ballparksProvider = getBallparkFactors();
  const batterProvider = await getBatterAnalytics(gamesProvider.data, date);
  const pitcherProvider = await getPitcherAnalytics(gamesProvider.data, date);
  const oddsProvider = await getSportsbookOdds(date);
  const aiProvider = getAiScores({
    games: gamesProvider.data,
    batters: batterProvider.data,
    pitchers: pitcherProvider.data,
    weather: weatherProvider.data,
    ballparks: ballparksProvider.data,
    odds: oddsProvider.data
  });
  const oddsApiKeyConfigured = Boolean(import.meta.env.VITE_ODDS_API_KEY);
  const hydratedProviders = providers.map((provider) => {
    if (provider.id === "mlb-schedule") {
      return {
        ...provider,
        status: gamesProvider.status === "connected" ? "connected" : "error",
        apiKeyConfigured: false,
        lastUpdated: gamesProvider.updatedAt,
        purpose:
          gamesProvider.status === "connected"
            ? "Live MLB schedule by selected date: team matchups, game ids, start times, venues, game status, and probable pitchers."
            : gamesProvider.source
      } satisfies IntegrationProvider;
    }

    if (provider.id === "weather") {
      return {
        ...provider,
        status: weatherProvider.status === "connected" ? "connected" : "error",
        apiKeyConfigured: true,
        lastUpdated: weatherProvider.updatedAt,
        purpose:
          weatherProvider.status === "connected"
            ? "Live stadium temperature, wind speed, wind direction, humidity, precipitation chance, roof status, and update timestamps."
            : "Weather unavailable from live API."
      } satisfies IntegrationProvider;
    }

    if (provider.id === "probable-pitchers") {
      return {
        ...provider,
        status: pitcherProvider.status === "connected" ? "connected" : "error",
        apiKeyConfigured: false,
        lastUpdated: pitcherProvider.updatedAt,
        purpose:
          pitcherProvider.status === "connected"
            ? "Live MLB probable starters, throwing hand, ERA, WHIP, strikeouts, home runs allowed, and recent-start summaries."
            : "Probable pitcher data unavailable from live MLB provider."
      } satisfies IntegrationProvider;
    }

    if (provider.id === "batter-analytics") {
      return {
        ...provider,
        status: batterProvider.status === "connected" ? "connected" : "error",
        apiKeyConfigured: false,
        lastUpdated: batterProvider.updatedAt,
        purpose:
          batterProvider.status === "connected"
            ? "Live MLB confirmed starter batting stats, recent-game trends, home/away HR, and handedness split HR."
            : batterProvider.source
      } satisfies IntegrationProvider;
    }

    if (provider.id === "ballpark-data") {
      return {
        ...provider,
        status: ballparksProvider.status === "connected" ? "connected" : "error",
        apiKeyConfigured: false,
        lastUpdated: ballparksProvider.updatedAt,
        purpose: ballparksProvider.status === "connected" ? "Live ballpark factor provider connected." : ballparksProvider.source
      } satisfies IntegrationProvider;
    }

    if (provider.id === "ai-engine") {
      return {
        ...provider,
        status: aiProvider.status === "connected" || aiProvider.status === "partial-live" ? "connected" : "error",
        apiKeyConfigured: false,
        lastUpdated: aiProvider.updatedAt,
        purpose:
          aiProvider.status === "connected"
            ? "Live Crown Edge Home Run Score engine with player rankings, confidence labels, and partial-factor handling."
            : "AI scoring engine unavailable."
      } satisfies IntegrationProvider;
    }

    if (provider.id === "news") {
      return {
        ...provider,
        status: "error",
        lastUpdated: new Date().toISOString(),
        purpose: "Live news provider unavailable."
      } satisfies IntegrationProvider;
    }

    return {
      ...provider,
      status:
        oddsProvider.status === "connected"
          ? "connected"
          : oddsProvider.status === "api-key-required"
            ? "api-key-required"
            : "error",
      apiKeyConfigured: oddsApiKeyConfigured,
      lastUpdated: oddsProvider.updatedAt,
      purpose:
        oddsProvider.status === "connected"
          ? "Live moneylines, run lines, totals, sportsbook names, market updates, and player home run odds."
          : oddsProvider.source
    } satisfies IntegrationProvider;
  });

  const latest = [...hydratedProviders].sort(
    (left, right) => Date.parse(right.lastUpdated) - Date.parse(left.lastUpdated)
  )[0];

  return {
    eyebrow: "Live page integration",
    title: "Provider Control Center",
    summary:
      "Monitor every external data source Crown Edge is designed to connect to before any live MLB, weather, odds, stats, news, or AI outputs are enabled.",
    freshness: {
      label: `Integration registry freshness: ${formatLastUpdated(latest.lastUpdated)}`
    },
    providers: hydratedProviders.map((provider) => ({
      ...provider,
      lastUpdated: formatLastUpdated(provider.lastUpdated)
    }))
  };
}
