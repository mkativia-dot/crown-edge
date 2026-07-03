import type {
  AiScore,
  BallparkFactor,
  BatterProfile,
  FeaturedGame,
  Game,
  HomepageData,
  PitcherProfile,
  SportsbookLine,
  WeatherSnapshot
} from "../lib/types";
import { byId, matchupLabel } from "./dataUtils";
import { getAiScores } from "./providers/aiScores";
import { getBallparkFactors } from "./providers/ballparkFactors";
import { getBatterAnalytics } from "./providers/batterAnalytics";
import { getGames } from "./providers/games";
import { getPitcherAnalytics } from "./providers/pitcherAnalytics";
import { getSportsbookOdds } from "./providers/sportsbookOdds";
import { getWeather } from "./providers/weather";
import { freshnessFromProviders } from "./providerMeta";

function providerUnavailableBallpark(venueId: string, venueName: string): BallparkFactor {
  return {
    venueId,
    venueName,
    homeRunIndex: 0,
    handednessEdge: "Unavailable",
    parkNotes: "Live ballpark factor unavailable."
  };
}

function findFeaturedGame(games: Game[], aiScores: AiScore[]): Game {
  const environmentScores = byId(
    aiScores.filter((score) => score.category === "environment"),
    "gameId"
  );

  return [...games].sort((left, right) => {
    const leftScore = environmentScores.get(left.id)?.score ?? 0;
    const rightScore = environmentScores.get(right.id)?.score ?? 0;
    return right.priority + rightScore - (left.priority + leftScore);
  })[0];
}

function buildFeaturedGame(
  game: Game,
  weather: WeatherSnapshot,
  environmentScore: AiScore,
  ballpark: BallparkFactor
): Omit<FeaturedGame, "freshness"> {
  const weatherValue = weather.isAvailable ? `${weather.temperatureF}°F, ${weather.humidityPct}% humidity` : "Weather unavailable";
  const windValue = weather.isAvailable ? `${weather.windMph} mph ${weather.windDirection}` : "Weather unavailable";

  return {
    eyebrow: "Featured game",
    title: `${game.awayTeam} at ${game.homeTeam}`,
    metaItems: [
      { label: "Venue", value: game.venueName },
      { label: "First pitch", value: game.startTime },
      { label: "Weather", value: weatherValue },
      { label: "Wind", value: windValue },
      { label: "Game status", value: game.gameStatus }
    ],
    environmentLabel: "Home run environment",
    environmentScore: environmentScore.score,
    environmentDescription:
      "Composite score calculated from available live slate fields.",
    matchupNote: `${matchupLabel(game)} selected from available live schedule and AI score data. ${ballpark.parkNotes}`,
    angles: environmentScore.drivers
  };
}

function buildPicks(
  batters: BatterProfile[],
  pitchers: PitcherProfile[],
  games: Game[],
  ballparks: BallparkFactor[],
  odds: SportsbookLine[],
  aiScores: AiScore[]
) {
  const gamesById = byId(games, "id");
  const ballparksByVenue = byId(ballparks, "venueId");
  const pitcherByGame = byId(pitchers, "gameId");
  const scoresByPlayer = byId(
    aiScores.filter((score) => score.category === "player" && score.playerId),
    "playerId"
  );

  const signals = batters
    .map((batter) => {
      const game = gamesById.get(batter.gameId);
      const pitcher = pitcherByGame.get(batter.gameId);
      const ballpark = game ? ballparksByVenue.get(game.venueId) : undefined;
      const score = scoresByPlayer.get(batter.playerId);
      const gameOdds = game ? odds.find((line) => line.awayTeam === game.awayTeam && line.homeTeam === game.homeTeam) : undefined;
      const bestHomeRun = gameOdds?.playerProps
        ?.filter((prop) => prop.propType === "Home Run" && prop.player.toLowerCase() === batter.playerName.toLowerCase())
        .sort((left, right) => Number(right.odds.replace("+", "")) - Number(left.odds.replace("+", "")))[0];

      return {
        gameId: batter.gameId,
        player: batter.playerName,
        team: batter.teamAbbr,
        opponent: game ? matchupLabel(game) : "Matchup unavailable",
        park: game?.venueName ?? "Ballpark unavailable",
        edgeScore: score?.score ?? 0,
        odds: bestHomeRun?.odds ?? "Player market unavailable",
        confidence: score?.confidence ?? "Insufficient live data",
        factors: [
          ...(score?.drivers ?? []),
          `Live batter data: ${batter.powerNote}`,
          pitcher?.contactNote ?? "Probable pitcher not announced",
          ballpark?.handednessEdge ?? "Ballpark factor unavailable"
        ]
      };
    })
    .sort((left, right) => right.edgeScore - left.edgeScore);

  return {
    eyebrow: "Tonight's board",
    title: "AI Home Run Scores",
    columns: ["Player", "Matchup", "Park", "AI Score", "HR Odds", "Drivers"],
    topPlays: signals.slice(0, 10),
    signals
  };
}

export async function getHomepageData(date?: string): Promise<HomepageData> {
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
  const aiScores = aiScoresProvider.data;
  const topLine =
    [...odds].sort((left, right) => right.bookCount - left.bookCount)[0] ??
    ({
      playerId: "odds-unavailable",
      bookCount: 0,
      bestOdds: oddsProvider.status === "api-key-required" ? "Odds API Key Required" : "Sportsbook odds unavailable",
      fairOdds: "Unavailable",
      staleLineValue: 0
    } satisfies SportsbookLine);

  if (!games.length) {
    return {
      emptySlateMessage: "No MLB games scheduled.",
      hero: {
        eyebrow: "Premium MLB home run intelligence",
        title: "Crown Edge",
        copy:
          "A dark-room command center for bettors and baseball researchers tracking power form, pitcher vulnerability, weather carry, ballpark lift, and prop market movement.",
        visualLabel: "Home run trajectory analytics visualization",
        primaryAction: { label: "View HR Signals", href: "#signals" },
        secondaryAction: { label: "Explore Research", href: "#games" },
        overlayCards: [
          {
            meta: "Slate status",
            value: "No games",
            detail: "No MLB games scheduled."
          },
          {
            meta: "Market edge",
            value: topLine.bestOdds,
            detail: oddsProvider.status === "api-key-required" ? "Odds API Key Required" : "Sportsbook odds unavailable"
          }
        ]
      },
      dashboard: {
        freshness: freshnessFromProviders(
          gamesProvider,
          weatherProvider,
          ballparksProvider,
          battersProvider,
          oddsProvider,
          aiScoresProvider
        ),
        cards: [
          {
            label: "Market Watch",
            value: `${topLine.bookCount} books`,
            detail:
              oddsProvider.status === "connected"
                ? "Live sportsbook markets are connected, but this slate has no games."
                : topLine.bestOdds,
            accent:
              oddsProvider.status === "connected"
                ? `${topLine.sportsbookName ?? "Sportsbook"} live`
                : "Live odds not connected",
            meta: oddsProvider.status === "connected" ? "Live odds" : "Odds setup"
          }
        ]
      },
      picks: {
        eyebrow: "Tonight's board",
        title: "Top AI Home Run Picks",
        freshness: freshnessFromProviders(
          gamesProvider,
          battersProvider,
          pitchersProvider,
          ballparksProvider,
          oddsProvider,
          aiScoresProvider
        ),
        columns: ["Player", "Matchup", "Park", "Edge", "Odds", "Drivers"],
        topPlays: [],
        signals: []
      },
      ballparks: {
        eyebrow: "Best ballparks today",
        title: "Where the ball should travel",
        chip: "Park factors",
        freshness: freshnessFromProviders(gamesProvider, ballparksProvider, weatherProvider),
        ballparks: []
      },
      news: {
        eyebrow: "Recent news",
        title: "Signals moving the slate",
        chip: "Live research feed",
        freshness: freshnessFromProviders(weatherProvider, oddsProvider, pitchersProvider),
        items: []
      },
      footer: "Crown Edge · Premium MLB home run research for sharper slate decisions"
    };
  }

  const featured = findFeaturedGame(games, aiScores);
  const weatherByGame = byId(weather, "gameId");
  const ballparkByVenue = byId(ballparks, "venueId");
  const environmentScore = aiScores.find(
    (score) => score.category === "environment" && score.gameId === featured.id
  );
  const featuredWeather = weatherByGame.get(featured.id);
  const featuredBallpark = ballparkByVenue.get(featured.venueId);

  const safeEnvironmentScore =
    environmentScore ??
    ({
      gameId: featured.id,
      category: "environment",
      score: 0,
      confidence: "Insufficient live data",
      drivers: ["Insufficient live data"]
    } satisfies AiScore);
  const safeWeather =
    featuredWeather ??
    ({
      gameId: featured.id,
      temperatureF: 0,
      humidityPct: 0,
      windMph: 0,
      windDirection: "Weather unavailable",
      precipitationChancePct: 0,
      roofStatus: "Weather unavailable",
      weatherLastUpdated: "Weather unavailable",
      isAvailable: false,
      carryRating: 0,
      summary: "Weather unavailable"
    } satisfies WeatherSnapshot);
  const safeBallpark =
    featuredBallpark ??
    providerUnavailableBallpark(featured.venueId, featured.venueName);

  return {
    hero: {
      eyebrow: "Premium MLB home run intelligence",
      title: "Crown Edge",
      copy:
        "A dark-room command center for bettors and baseball researchers tracking power form, pitcher vulnerability, weather carry, ballpark lift, and prop market movement.",
      visualLabel: "Home run trajectory analytics visualization",
      primaryAction: { label: "View HR Signals", href: "#signals" },
      secondaryAction: { label: "Explore Research", href: "#featured" },
      overlayCards: [
        {
          meta: "Slate heat",
          value: `${safeEnvironmentScore.score}/100`,
          detail: safeEnvironmentScore.confidence
        },
        {
          meta: "Market edge",
          value: topLine.bestOdds,
          detail: oddsProvider.status === "connected" ? "Live sportsbook odds available" : topLine.bestOdds
        }
      ]
    },
    dashboard: {
      freshness: freshnessFromProviders(
        gamesProvider,
        weatherProvider,
        ballparksProvider,
        battersProvider,
        oddsProvider,
        aiScoresProvider
      ),
      cards: [
        {
          label: "Today's Game",
          value: matchupLabel(featured),
          detail:
            "Highest available game score from live schedule and AI data.",
          accent: `${featured.venueName} · ${featured.startTime}`,
          meta: "Slate priority"
        },
        {
          label: "HR Environment Score",
          value: `${safeEnvironmentScore.score}`,
          detail:
            safeEnvironmentScore.confidence === "Insufficient live data"
              ? "Insufficient live data."
              : "Calculated from available live slate data.",
          accent: safeBallpark.homeRunIndex ? `${safeBallpark.homeRunIndex} park index` : "Ballpark factor unavailable",
          meta: "AI composite"
        },
        {
          label: "Weather",
          value: safeWeather.isAvailable ? `${safeWeather.temperatureF}°F` : "Unavailable",
          detail: safeWeather.summary,
          accent: safeWeather.isAvailable
            ? `Wind ${safeWeather.windMph} mph ${safeWeather.windDirection}`
            : "Weather unavailable",
          meta: weatherProvider.status === "connected" ? "Live weather" : "Weather unavailable"
        },
        {
          label: "Market Watch",
          value: `${topLine.bookCount} books`,
          detail:
            oddsProvider.status === "connected"
              ? "Live moneyline, run line, total, and player home run markets are available from the sportsbook provider."
              : topLine.bestOdds,
          accent:
            oddsProvider.status === "connected"
              ? `${topLine.sportsbookName ?? "Sportsbook"} live`
              : topLine.bestOdds,
          meta: oddsProvider.status === "connected" ? "Live odds" : "Odds setup"
        }
      ]
    },
    featuredGame: {
      ...buildFeaturedGame(featured, safeWeather, safeEnvironmentScore, safeBallpark),
      freshness: freshnessFromProviders(gamesProvider, weatherProvider, ballparksProvider, aiScoresProvider)
    },
    picks: {
      ...buildPicks(batters, pitchers, games, ballparks, odds, aiScores),
      freshness: freshnessFromProviders(
        gamesProvider,
        battersProvider,
        pitchersProvider,
        ballparksProvider,
        oddsProvider,
        aiScoresProvider
      )
    },
    ballparks: {
      eyebrow: "Best ballparks today",
      title: "Where the ball should travel",
      chip: "Park factors",
      freshness: freshnessFromProviders(gamesProvider, ballparksProvider, weatherProvider),
      ballparks: [...ballparks]
        .sort((left, right) => right.homeRunIndex - left.homeRunIndex)
        .slice(0, 4)
        .map((park) => {
          const game = games.find((item) => item.venueId === park.venueId);
          return {
            park: park.venueName,
            matchup: game ? matchupLabel(game) : "Matchup unavailable",
            score: park.homeRunIndex,
            driver: park.parkNotes
          };
        })
    },
    news: {
      eyebrow: "Recent news",
      title: "Signals moving the slate",
      chip: "Live research feed",
      freshness: freshnessFromProviders(weatherProvider, oddsProvider, pitchersProvider),
      items: []
    },
    footer: "Crown Edge · Premium MLB home run research for sharper slate decisions"
  };
}
