import type {
  AiScore,
  BallparkFactor,
  BatterProfile,
  Game,
  PitcherProfile,
  ResearchDashboardPageData,
  ResearchPlayerCard,
  SportsbookLine,
  WeatherSnapshot
} from "../lib/types";
import { byId, matchupLabel, normalized, uniqueSorted } from "./dataUtils";
import { getAiScores } from "./providers/aiScores";
import { getBallparkFactors } from "./providers/ballparkFactors";
import { getBatterAnalytics } from "./providers/batterAnalytics";
import { addLocalDays, getGames, localDateString } from "./providers/games";
import { getPitcherAnalytics } from "./providers/pitcherAnalytics";
import { getSportsbookOdds } from "./providers/sportsbookOdds";
import { getWeather } from "./providers/weather";
import { freshnessFromProviders } from "./providerMeta";

export type ResearchDashboardFilters = {
  team?: string;
  game?: string;
  sportsbook?: string;
  confidence?: string;
  minScore?: string;
  sort?: string;
};

const UNAVAILABLE = "Unavailable";
const DEFAULT_SORT = "Highest AI Score";

function formatBattingOrder(order: string | undefined): string {
  const parsed = Number(order);
  if (!order || Number.isNaN(parsed)) {
    return UNAVAILABLE;
  }
  return `${parsed / 100}`;
}

function formatStat(value: string | number | undefined, suffix = ""): string {
  if (value === undefined || value === "") {
    return UNAVAILABLE;
  }
  return `${value}${suffix}`;
}

function percentageValue(value: string | undefined): number | undefined {
  if (!value || value === UNAVAILABLE) {
    return undefined;
  }
  const parsed = Number(value.replace("%", ""));
  return Number.isNaN(parsed) ? undefined : parsed;
}

function americanOddsValue(value: string | undefined): number | undefined {
  if (!value || value === UNAVAILABLE) {
    return undefined;
  }
  const parsed = Number(value.replace("+", ""));
  return Number.isNaN(parsed) ? undefined : parsed;
}

function findOpponentPitcher(
  batter: BatterProfile,
  game: Game | undefined,
  pitchers: PitcherProfile[]
): PitcherProfile | undefined {
  if (!game) {
    return undefined;
  }
  const opponentRole = batter.teamAbbr === game.awayAbbr ? "home" : "away";
  return pitchers.find((pitcher) => pitcher.gameId === batter.gameId && pitcher.role === opponentRole);
}

function oddsForGame(game: Game, odds: SportsbookLine[]): SportsbookLine | undefined {
  return odds.find((line) => line.awayTeam === game.awayTeam && line.homeTeam === game.homeTeam);
}

function sortedHomeRunOffers(
  batter: BatterProfile,
  gameOdds: SportsbookLine | undefined
): NonNullable<SportsbookLine["playerProps"]> {
  return [...(gameOdds?.playerProps ?? [])]
    .filter((prop) => prop.propType === "Home Run" && normalized(prop.player) === normalized(batter.playerName))
    .sort((left, right) => (americanOddsValue(right.odds) ?? -9999) - (americanOddsValue(left.odds) ?? -9999));
}

function confidenceBase(confidence: string): string {
  return confidence.replace(" · Partial confidence", "");
}

function weatherSummary(weather: WeatherSnapshot | undefined): {
  summary: string;
  wind: string;
  temperature: string;
} {
  if (!weather?.isAvailable) {
    return {
      summary: "Weather unavailable",
      wind: "Weather unavailable",
      temperature: "Weather unavailable"
    };
  }

  return {
    summary: weather.summary,
    wind: `${weather.windMph} mph ${weather.windDirection}`,
    temperature: `${weather.temperatureF}°F`
  };
}

function buildCard(
  batter: BatterProfile,
  gamesById: Map<string, Game>,
  weatherByGame: Map<string, WeatherSnapshot>,
  ballparksByVenue: Map<string, BallparkFactor>,
  pitchers: PitcherProfile[],
  odds: SportsbookLine[],
  scoresByPlayer: Map<string, AiScore>,
  oddsStatusMessage: string
): ResearchPlayerCard | undefined {
  const game = gamesById.get(batter.gameId);
  if (!game) {
    return undefined;
  }

  const opponent = batter.teamAbbr === game.awayAbbr ? game.homeAbbr : game.awayAbbr;
  const pitcher = findOpponentPitcher(batter, game, pitchers);
  const weather = weatherSummary(weatherByGame.get(game.id));
  const ballpark = ballparksByVenue.get(game.venueId);
  const gameOdds = oddsForGame(game, odds);
  const hrOffers = sortedHomeRunOffers(batter, gameOdds);
  const bestOffer = hrOffers[0];
  const score = scoresByPlayer.get(batter.playerId);

  return {
    id: `${batter.gameId}-${batter.playerId}`,
    playerName: batter.playerName,
    team: batter.teamAbbr,
    opponent,
    matchup: matchupLabel(game),
    battingOrder: formatBattingOrder(batter.battingOrder),
    starterStatus: batter.isConfirmedStarter ? "Confirmed starter" : "Projected starter",
    ballpark: ballpark?.venueName ?? game.venueName,
    gameTime: game.startTime,
    weatherSummary: weather.summary,
    wind: weather.wind,
    temperature: weather.temperature,
    opposingPitcher:
      pitcher?.isAnnounced === false ? "Probable pitcher not announced" : pitcher?.pitcherName ?? "Probable pitcher not announced",
    pitcherEra: formatStat(pitcher?.era),
    pitcherWhip: formatStat(pitcher?.whip),
    pitcherHrAllowed: formatStat(pitcher?.homeRunsAllowed),
    pitcherThrows: formatStat(pitcher?.throwingHand),
    homeRuns: formatStat(batter.homeRuns),
    barrelPct: formatStat(batter.barrelPct),
    hardHitPct: formatStat(batter.hardHitPct),
    flyBallPct: formatStat(batter.flyBallPct),
    pullPct: formatStat(batter.pullPct),
    exitVelocity: formatStat(batter.averageExitVelocity),
    last7Games: formatStat(batter.last7Games),
    last15Games: formatStat(batter.last15Games),
    bestHrOdds: bestOffer?.odds ?? "Player market unavailable",
    bestSportsbook: bestOffer?.sportsbookName ?? oddsStatusMessage,
    otherSportsbooks: hrOffers.slice(1).map((offer) => `${offer.sportsbookName} ${offer.odds}`),
    aiScore: score?.score ?? 0,
    confidence: score?.confidence ?? "Insufficient live data",
    reasons: score?.drivers ?? ["Insufficient live data"],
    sortValues: {
      bestOdds: americanOddsValue(bestOffer?.odds),
      barrelPct: percentageValue(batter.barrelPct),
      hardHitPct: percentageValue(batter.hardHitPct)
    }
  };
}

function cardMatchesFilters(card: ResearchPlayerCard, filters: ResearchDashboardFilters): boolean {
  const team = normalized(filters.team);
  const game = normalized(filters.game);
  const sportsbook = normalized(filters.sportsbook);
  const confidence = normalized(filters.confidence);
  const minScore = Number(filters.minScore);

  if (team && normalized(card.team) !== team) {
    return false;
  }

  if (game && normalized(card.matchup) !== game) {
    return false;
  }

  if (sportsbook) {
    const books = [card.bestSportsbook, ...card.otherSportsbooks].map(normalized);
    if (!books.some((book) => book.includes(sportsbook))) {
      return false;
    }
  }

  if (confidence && normalized(confidenceBase(card.confidence)) !== confidence) {
    return false;
  }

  if (!Number.isNaN(minScore) && card.aiScore < minScore) {
    return false;
  }

  return true;
}

function sortCards(cards: ResearchPlayerCard[], sort: string | undefined): ResearchPlayerCard[] {
  const mode = sort || DEFAULT_SORT;
  const sorted = [...cards];

  if (mode === "Best HR Odds") {
    return sorted.sort((left, right) => (right.sortValues.bestOdds ?? -9999) - (left.sortValues.bestOdds ?? -9999));
  }

  if (mode === "Highest Barrel %") {
    return sorted.sort((left, right) => (right.sortValues.barrelPct ?? -1) - (left.sortValues.barrelPct ?? -1));
  }

  if (mode === "Most Hard Hit %") {
    return sorted.sort((left, right) => (right.sortValues.hardHitPct ?? -1) - (left.sortValues.hardHitPct ?? -1));
  }

  return sorted.sort((left, right) => right.aiScore - left.aiScore);
}

function buildFilterOptions(cards: ResearchPlayerCard[]) {
  return {
    teamOptions: uniqueSorted(cards.map((card) => card.team)),
    gameOptions: uniqueSorted(cards.map((card) => card.matchup)),
    sportsbookOptions: uniqueSorted(
      cards.flatMap((card) => [
        card.bestSportsbook === UNAVAILABLE ? "" : card.bestSportsbook,
        ...card.otherSportsbooks.map((book) => book.replace(/\s[+-]?\d+$/, ""))
      ])
    ),
    confidenceOptions: uniqueSorted(cards.map((card) => confidenceBase(card.confidence)))
  };
}

export async function getResearchDashboardData(
  date = localDateString(),
  filters: ResearchDashboardFilters = {}
): Promise<ResearchDashboardPageData> {
  const gamesProvider = await getGames(date);
  const weatherProvider = await getWeather(gamesProvider.data);
  const ballparksProvider = getBallparkFactors();
  const battersProvider = await getBatterAnalytics(gamesProvider.data, date);
  const pitchersProvider = await getPitcherAnalytics(gamesProvider.data, date);
  const oddsProvider = await getSportsbookOdds(date);
  const games = gamesProvider.data;
  const weather = weatherProvider.data;
  const ballparks = ballparksProvider.data;
  const batters = battersProvider.data;
  const pitchers = pitchersProvider.data;
  const odds = oddsProvider.data;
  const aiScoresProvider = getAiScores({ games, batters, pitchers, weather, ballparks, odds });
  const playerScores = aiScoresProvider.data.filter((score) => score.category === "player" && score.playerId);

  const gamesById = byId(games, "id");
  const weatherByGame = byId(weather, "gameId");
  const ballparksByVenue = byId(ballparks, "venueId");
  const scoresByPlayer = byId(playerScores, "playerId");
  const oddsStatusMessage = oddsProvider.status === "api-key-required" ? "Odds API Key Required" : "Sportsbook odds unavailable";
  const allCards = batters
    .map((batter) =>
      buildCard(batter, gamesById, weatherByGame, ballparksByVenue, pitchers, odds, scoresByPlayer, oddsStatusMessage)
    )
    .filter((card): card is ResearchPlayerCard => Boolean(card));
  const filterOptions = buildFilterOptions(allCards);
  const cards = sortCards(
    allCards.filter((card) => cardMatchesFilters(card, filters)),
    filters.sort
  );

  return {
    eyebrow: "Research dashboard",
    title: "Player Home Run Research",
    summary:
      "Every available hitter on the selected slate is scored from live MLB player data, probable pitchers, stadium weather, available sportsbook props, and Crown Edge AI.",
    slateDate: date,
    todayDate: localDateString(),
    tomorrowDate: addLocalDays(1),
    freshness: freshnessFromProviders(
      gamesProvider,
      weatherProvider,
      ballparksProvider,
      battersProvider,
      pitchersProvider,
      oddsProvider,
      aiScoresProvider
    ),
    emptySlateMessage: games.length ? undefined : "No MLB games scheduled.",
    filters: {
      team: filters.team ?? "",
      game: filters.game ?? "",
      sportsbook: filters.sportsbook ?? "",
      confidence: filters.confidence ?? "",
      minScore: filters.minScore ?? "",
      sort: filters.sort ?? DEFAULT_SORT,
      ...filterOptions
    },
    cards
  };
}
