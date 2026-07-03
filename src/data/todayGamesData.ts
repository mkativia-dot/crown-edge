import type {
  AiScore,
  BallparkFactor,
  Game,
  GameAnalysisPageData,
  PitcherProfile,
  SportsbookLine,
  TodayGameCard,
  TodayGamesPageData,
  WeatherSnapshot
} from "../lib/types";
import { byId, matchupLabel, normalized, uniqueSorted } from "./dataUtils";
import { getAiScores } from "./providers/aiScores";
import { getBallparkFactors } from "./providers/ballparkFactors";
import { addLocalDays, getGames, localDateString } from "./providers/games";
import { getPitcherAnalytics } from "./providers/pitcherAnalytics";
import { getSportsbookOdds } from "./providers/sportsbookOdds";
import { getWeather } from "./providers/weather";
import { freshnessFromProviders } from "./providerMeta";

export type TodayGamesFilters = {
  sportsbook?: string;
  game?: string;
  team?: string;
  player?: string;
  propType?: string;
  bestOddsOnly?: boolean;
};

function groupByGame<T extends { gameId: string }>(items: T[]): Map<string, T[]> {
  return items.reduce((groups, item) => {
    const current = groups.get(item.gameId) ?? [];
    current.push(item);
    groups.set(item.gameId, current);
    return groups;
  }, new Map<string, T[]>());
}

function environmentScores(scores: AiScore[]): Map<string, AiScore> {
  return byId(
    scores.filter((score) => score.category === "environment"),
    "gameId"
  );
}

function formatGameOdds(
  game: Game,
  odds: NonNullable<SportsbookLine["gameOdds"]>[number]
): NonNullable<TodayGameCard["sportsbook"]>["gameOdds"][number] {
  if (!odds.isAvailable) {
    return {
      sportsbookKey: odds.sportsbookKey,
      sportsbookName: odds.sportsbookName,
      sportsbookLogo: odds.sportsbookLogo,
      isAvailable: false,
      moneyline: "Unavailable",
      runLine: "Unavailable",
      total: "Unavailable"
    };
  }

  return {
    sportsbookKey: odds.sportsbookKey,
    sportsbookName: odds.sportsbookName,
    sportsbookLogo: odds.sportsbookLogo,
    isAvailable: true,
    moneyline: `${game.awayAbbr} ${odds.moneyline?.away ?? "N/A"} / ${game.homeAbbr} ${odds.moneyline?.home ?? "N/A"}`,
    runLine: `${game.awayAbbr} ${odds.runLine?.awayPoint ?? "N/A"} (${odds.runLine?.away ?? "N/A"}) / ${game.homeAbbr} ${odds.runLine?.homePoint ?? "N/A"} (${odds.runLine?.home ?? "N/A"})`,
    total: `O/U ${odds.total?.point ?? "N/A"} · O ${odds.total?.over ?? "N/A"} / U ${odds.total?.under ?? "N/A"}`
  };
}

function firstAvailableGameOdds(
  game: Game,
  odds: SportsbookLine | undefined
): NonNullable<TodayGameCard["sportsbook"]>["gameOdds"][number] | undefined {
  const available = odds?.gameOdds?.find((book) => book.isAvailable);
  return available ? formatGameOdds(game, available) : undefined;
}

function oddsUnavailableMessage(providerStatus: string): string {
  return providerStatus === "api-key-required" ? "Odds API Key Required" : "Sportsbook odds unavailable";
}

function buildGameCard(
  game: Game,
  weather: WeatherSnapshot | undefined,
  ballpark: BallparkFactor | undefined,
  pitchers: PitcherProfile[],
  aiScore: AiScore | undefined,
  odds: SportsbookLine | undefined,
  oddsStatusMessage: string,
  slateDate: string
): TodayGameCard {
  const sortedPitchers = [...pitchers].sort((left, right) => {
    const roleOrder = { away: 0, home: 1 };
    return roleOrder[left.role] - roleOrder[right.role];
  });
  const gameOdds = odds?.gameOdds?.map((book) => formatGameOdds(game, book)) ?? [];
  const primaryOdds = firstAvailableGameOdds(game, odds);
  const playerHomeRuns = odds?.playerHomeRuns ?? [];
  const playerProps = odds?.playerProps ?? [];

  return {
    id: game.id,
    sourceGameId: game.sourceGameId,
    matchup: matchupLabel(game),
    awayTeam: game.awayTeam,
    awayAbbr: game.awayAbbr,
    awayLogo: game.awayLogo,
    homeTeam: game.homeTeam,
    homeAbbr: game.homeAbbr,
    homeLogo: game.homeLogo,
    gameTime: game.startTime,
    gameStatus: game.gameStatus,
    probablePitchers: game.probablePitchers.map((pitcher) => {
      const analytics = sortedPitchers.find(
        (item) => item.teamAbbr === pitcher.team || item.role === pitcher.role
      );
      return {
        team: pitcher.team,
        name: analytics?.isAnnounced === false ? "Probable pitcher not announced" : analytics?.pitcherName ?? pitcher.name,
        primaryPitch: analytics?.primaryPitch,
        risk: analytics?.homeRunRisk,
        throwingHand: analytics?.throwingHand,
        era: analytics?.era,
        whip: analytics?.whip,
        strikeouts: analytics?.strikeouts,
        homeRunsAllowed: analytics?.homeRunsAllowed,
        lastFiveStarts: analytics?.lastFiveStarts
      };
    }),
    ballpark: ballpark?.venueName ?? game.venueName,
    temperature: weather?.isAvailable ? `${weather.temperatureF}°F` : "Weather unavailable",
    wind: weather?.isAvailable ? `${weather.windMph} mph ${weather.windDirection}` : "Weather unavailable",
    humidity: weather?.isAvailable ? `${weather.humidityPct}%` : "Weather unavailable",
    precipitationChance: weather?.isAvailable ? `${weather.precipitationChancePct}%` : "Weather unavailable",
    roofStatus: weather?.isAvailable ? weather.roofStatus : "Weather unavailable",
    weatherLastUpdated: weather?.isAvailable
      ? new Date(weather.weatherLastUpdated).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit"
        })
      : "Weather unavailable",
    sportsbook: odds
      ? {
          sportsbookName: primaryOdds?.sportsbookName ?? odds.sportsbookName ?? oddsStatusMessage,
          moneyline: primaryOdds?.moneyline ?? oddsStatusMessage,
          runLine: primaryOdds?.runLine ?? oddsStatusMessage,
          total: primaryOdds?.total ?? oddsStatusMessage,
          gameOdds,
          playerHomeRuns,
          playerProps
        }
      : {
          sportsbookName: oddsStatusMessage,
          moneyline: oddsStatusMessage,
          runLine: oddsStatusMessage,
          total: oddsStatusMessage,
          gameOdds: [],
          playerHomeRuns: [],
          playerProps: []
        },
    homeRunEnvironmentScore: aiScore?.score ?? 0,
    aiConfidenceScore: aiScore?.confidence ?? "Insufficient live data",
    detailHref: `#game/${game.id}?date=${slateDate}`
  };
}

function buildFilterOptions(cards: TodayGameCard[]) {
  const sportsbookOptions = cards.flatMap((card) => card.sportsbook?.gameOdds.map((book) => book.sportsbookName) ?? []);
  const gameOptions = cards.map((card) => card.matchup);
  const teamOptions = cards.flatMap((card) => [card.awayTeam, card.awayAbbr, card.homeTeam, card.homeAbbr]);
  const playerOptions = cards.flatMap((card) => card.sportsbook?.playerProps.map((prop) => prop.player) ?? []);
  const propTypeOptions = cards.flatMap((card) => card.sportsbook?.playerProps.map((prop) => prop.propType) ?? []);

  return {
    sportsbookOptions: uniqueSorted(sportsbookOptions),
    gameOptions: uniqueSorted(gameOptions),
    teamOptions: uniqueSorted(teamOptions),
    playerOptions: uniqueSorted(playerOptions),
    propTypeOptions: uniqueSorted(propTypeOptions)
  };
}

function filterSportsbookData(card: TodayGameCard, filters: TodayGamesFilters): TodayGameCard {
  if (!card.sportsbook) {
    return card;
  }

  const sportsbookFilter = normalized(filters.sportsbook);
  const playerFilter = normalized(filters.player);
  const propTypeFilter = normalized(filters.propType);
  const gameOdds = card.sportsbook.gameOdds.filter(
    (book) => !sportsbookFilter || normalized(book.sportsbookName) === sportsbookFilter || normalized(book.sportsbookKey) === sportsbookFilter
  );
  const playerProps = card.sportsbook.playerProps.filter((prop) => {
    const sportsbookMatches = !sportsbookFilter || normalized(prop.sportsbookName) === sportsbookFilter;
    const playerMatches = !playerFilter || normalized(prop.player) === playerFilter;
    const propTypeMatches = !propTypeFilter || normalized(prop.propType) === propTypeFilter;
    const bestMatches = !filters.bestOddsOnly || prop.isBest;
    return sportsbookMatches && playerMatches && propTypeMatches && bestMatches;
  });
  const playerHomeRuns = card.sportsbook.playerHomeRuns.filter((prop) => {
    const sportsbookMatches = !sportsbookFilter || normalized(prop.sportsbookName) === sportsbookFilter;
    const playerMatches = !playerFilter || normalized(prop.player) === playerFilter;
    const bestMatches = !filters.bestOddsOnly || prop.isBest;
    return sportsbookMatches && playerMatches && bestMatches;
  });
  const primaryOdds = gameOdds.find((book) => book.isAvailable);

  return {
    ...card,
    sportsbook: {
      ...card.sportsbook,
      sportsbookName: primaryOdds?.sportsbookName ?? card.sportsbook.sportsbookName,
      moneyline: primaryOdds?.moneyline ?? (card.sportsbook.moneyline || "Sportsbook odds unavailable"),
      runLine: primaryOdds?.runLine ?? (card.sportsbook.runLine || "Sportsbook odds unavailable"),
      total: primaryOdds?.total ?? (card.sportsbook.total || "Sportsbook odds unavailable"),
      gameOdds,
      playerHomeRuns,
      playerProps
    }
  };
}

function cardMatchesFilters(card: TodayGameCard, filters: TodayGamesFilters): boolean {
  const gameFilter = normalized(filters.game);
  const teamFilter = normalized(filters.team);
  const sportsbookFilter = normalized(filters.sportsbook);
  const playerFilter = normalized(filters.player);
  const propTypeFilter = normalized(filters.propType);

  if (gameFilter && normalized(card.matchup) !== gameFilter) {
    return false;
  }

  if (teamFilter) {
    const teams = [card.awayTeam, card.awayAbbr, card.homeTeam, card.homeAbbr].map(normalized);
    if (!teams.includes(teamFilter)) {
      return false;
    }
  }

  if (sportsbookFilter) {
    const hasBook =
      card.sportsbook?.gameOdds.some(
        (book) =>
          (normalized(book.sportsbookName) === sportsbookFilter || normalized(book.sportsbookKey) === sportsbookFilter) &&
          book.isAvailable
      ) || card.sportsbook?.playerProps.some((prop) => normalized(prop.sportsbookName) === sportsbookFilter);
    if (!hasBook) {
      return false;
    }
  }

  if (playerFilter && !card.sportsbook?.playerProps.some((prop) => normalized(prop.player) === playerFilter)) {
    return false;
  }

  if (propTypeFilter && !card.sportsbook?.playerProps.some((prop) => normalized(prop.propType) === propTypeFilter)) {
    return false;
  }

  if (filters.bestOddsOnly && !card.sportsbook?.playerProps.some((prop) => prop.isBest)) {
    return false;
  }

  return true;
}

async function loadSlate(date: string) {
  const gamesProvider = await getGames(date);
  const weatherProvider = await getWeather(gamesProvider.data);
  const ballparksProvider = getBallparkFactors();
  const pitchersProvider = await getPitcherAnalytics(gamesProvider.data, date);
  const oddsProvider = await getSportsbookOdds(date);
  const games = gamesProvider.data;
  const weather = weatherProvider.data;
  const ballparks = ballparksProvider.data;
  const pitchers = pitchersProvider.data;
  const odds = oddsProvider.data;
  const aiScoresProvider = getAiScores({ games, pitchers, weather, ballparks, odds });
  const aiScores = aiScoresProvider.data;

  return {
    providers: {
      gamesProvider,
      weatherProvider,
      ballparksProvider,
      pitchersProvider,
      oddsProvider,
      aiScoresProvider
    },
    games,
    weather,
    ballparks,
    pitchers,
    odds,
    aiScores
  };
}

export async function getTodayGamesPageData(
  date = localDateString(),
  filters: TodayGamesFilters = {}
): Promise<TodayGamesPageData> {
  const { providers, games, weather, ballparks, pitchers, aiScores } = await loadSlate(date);
  const weatherByGame = byId(weather, "gameId");
  const ballparkByVenue = byId(ballparks, "venueId");
  const pitchersByGame = groupByGame(pitchers);
  const scoreByGame = environmentScores(aiScores);
  const oddsByMatchup = new Map(
    providers.oddsProvider.data.map((line) => [
      `${line.awayTeam ?? ""}__${line.homeTeam ?? ""}`.toLowerCase(),
      line
    ])
  );

  const allCards = games
    .map((game) => {
      const gameWeather = weatherByGame.get(game.id);
      const ballpark = ballparkByVenue.get(game.venueId);
      const score = scoreByGame.get(game.id);
      const odds = oddsByMatchup.get(`${game.awayTeam}__${game.homeTeam}`.toLowerCase());

      return buildGameCard(
        game,
        gameWeather,
        ballpark,
        pitchersByGame.get(game.id) ?? [],
        score,
        odds,
        oddsUnavailableMessage(providers.oddsProvider.status),
        date
      );
    })
    .sort((left, right) => Number(left.sourceGameId) - Number(right.sourceGameId));
  const filterOptions = buildFilterOptions(allCards);
  const cards = allCards
    .filter((card) => cardMatchesFilters(card, filters))
    .map((card) => filterSportsbookData(card, filters));

  return {
    eyebrow: "Today's MLB slate",
    title: "Live MLB Games",
    summary:
      providers.oddsProvider.status === "connected"
        ? "Game ids, teams, start times, stadiums, statuses, probable pitchers, stadium weather, moneylines, run lines, totals, sportsbook names, player home run odds, and AI scores are connected to live providers."
        : `Game ids, teams, start times, stadiums, statuses, probable pitchers, stadium weather, and AI scores come from live providers. ${oddsUnavailableMessage(providers.oddsProvider.status)}.`,
    slateDate: date,
    todayDate: localDateString(),
    tomorrowDate: addLocalDays(1),
    freshness: freshnessFromProviders(
      providers.gamesProvider,
      providers.weatherProvider,
      providers.ballparksProvider,
      providers.pitchersProvider,
      providers.aiScoresProvider
    ),
    filters: {
      sportsbook: filters.sportsbook ?? "",
      game: filters.game ?? "",
      team: filters.team ?? "",
      player: filters.player ?? "",
      propType: filters.propType ?? "",
      bestOddsOnly: Boolean(filters.bestOddsOnly),
      ...filterOptions
    },
    cards
  };
}

export async function getGameAnalysisPageData(gameId: string, date = localDateString()): Promise<GameAnalysisPageData | undefined> {
  const { providers, games, weather, ballparks, pitchers, odds, aiScores } = await loadSlate(date);
  const weatherByGame = byId(weather, "gameId");
  const ballparkByVenue = byId(ballparks, "venueId");
  const pitchersByGame = groupByGame(pitchers);
  const scoreByGame = environmentScores(aiScores);
  const game = games.find((item) => item.id === gameId);

  if (!game) {
    return undefined;
  }

  const gameWeather = weatherByGame.get(game.id);
  const ballpark = ballparkByVenue.get(game.venueId);
  const score = scoreByGame.get(game.id);

  const gamePitchers = pitchersByGame.get(game.id) ?? [];
  const maxPitcherRisk = gamePitchers.length
    ? Math.max(...gamePitchers.map((pitcher) => pitcher.homeRunRisk))
    : undefined;
  const matchingOdds = odds.find(
    (line) => line.awayTeam === game.awayTeam && line.homeTeam === game.homeTeam
  );
  const strongestMarket = [...odds].sort((left, right) => right.bookCount - left.bookCount)[0];
  const card = buildGameCard(
    game,
    gameWeather,
    ballpark,
    gamePitchers,
    score,
    matchingOdds,
    oddsUnavailableMessage(providers.oddsProvider.status),
    date
  );

  return {
    backHref: `#games?date=${date}`,
    game: card,
    freshness: freshnessFromProviders(
      providers.gamesProvider,
      providers.weatherProvider,
      providers.ballparksProvider,
      providers.pitchersProvider,
      providers.oddsProvider,
      providers.aiScoresProvider
    ),
    analysis: {
      headline: `${matchupLabel(game)} is loaded from live providers with Crown Edge AI scores calculated from available slate factors.`,
      bullets: [
        `MLB game id: ${game.sourceGameId}.`,
        `Game status: ${game.gameStatus}.`,
        `Probable pitchers: ${game.probablePitchers.map((pitcher) => `${pitcher.team} ${pitcher.name}`).join(" / ")}.`,
        gameWeather?.summary ?? "Weather unavailable",
        ballpark?.parkNotes ?? "Live ballpark factor unavailable.",
        maxPitcherRisk
          ? `Highest live probable pitcher home run risk in this matchup is ${maxPitcherRisk}/100.`
          : "Probable pitcher not announced",
        matchingOdds
          ? `Live sportsbook odds from ${matchingOdds.sportsbookName}: moneyline ${card.sportsbook?.moneyline}, run line ${card.sportsbook?.runLine}, total ${card.sportsbook?.total}.`
          : strongestMarket
            ? `Sportsbook odds unavailable for this MLB schedule matchup.`
            : oddsUnavailableMessage(providers.oddsProvider.status)
      ]
    }
  };
}
