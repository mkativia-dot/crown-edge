import type {
  AiScore,
  BallparkFactor,
  BatterProfile,
  Game,
  PitcherProfile,
  ProviderResult,
  SportsbookLine,
  WeatherSnapshot
} from "../../lib/types";

type AiScoreInput = {
  games?: Game[];
  batters?: BatterProfile[];
  pitchers?: PitcherProfile[];
  weather?: WeatherSnapshot[];
  ballparks?: BallparkFactor[];
  odds?: SportsbookLine[];
};

type Factor = {
  label: string;
  value?: number;
  weight: number;
  driver: string;
};

const UNAVAILABLE = "Unavailable";

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function percentageValue(value: string | undefined): number | undefined {
  if (!value || value === UNAVAILABLE) {
    return undefined;
  }
  const parsed = Number(value.replace("%", ""));
  return Number.isNaN(parsed) ? undefined : parsed;
}

function numericValue(value: string | number | undefined): number | undefined {
  if (value === undefined || value === UNAVAILABLE) {
    return undefined;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function homeRunOddsValue(odds: SportsbookLine | undefined, batter: BatterProfile): number | undefined {
  const offers = odds?.playerProps?.filter(
    (prop) => prop.propType === "Home Run" && prop.player.toLowerCase() === batter.playerName.toLowerCase()
  );
  if (!offers?.length) {
    return undefined;
  }
  const bestOdds = Math.max(...offers.map((offer) => Number(offer.odds.replace("+", ""))));
  if (Number.isNaN(bestOdds)) {
    return undefined;
  }
  return clamp(100 - Math.max(0, bestOdds - 150) / 8);
}

function recentFormValue(summary: string | undefined): number | undefined {
  if (!summary || summary === UNAVAILABLE) {
    return undefined;
  }
  const avg = Number(summary.match(/([.\d]+) AVG/)?.[1]);
  const slg = Number(summary.match(/([.\d]+) SLG/)?.[1]);
  const hr = Number(summary.match(/(\d+) HR/)?.[1]);
  if (Number.isNaN(avg) && Number.isNaN(slg) && Number.isNaN(hr)) {
    return undefined;
  }
  return clamp((Number.isNaN(avg) ? 0 : avg * 120) + (Number.isNaN(slg) ? 0 : slg * 65) + (Number.isNaN(hr) ? 0 : hr * 5));
}

function weatherValue(snapshot: WeatherSnapshot | undefined): number | undefined {
  if (!snapshot?.isAvailable) {
    return undefined;
  }
  const windBoost = snapshot.windDirection === "out" ? snapshot.windMph * 1.2 : snapshot.windDirection === "in" ? -snapshot.windMph : 0;
  return clamp(50 + (snapshot.temperatureF - 70) * 0.8 + windBoost - snapshot.precipitationChancePct * 0.15);
}

function confidenceLabel(score: number, available: number, total: number): string {
  if (available < 3) {
    return "Insufficient live data";
  }
  const partial = available < total ? " · Partial confidence" : "";
  if (score >= 90) {
    return `🟢 Elite${partial}`;
  }
  if (score >= 80) {
    return `🟡 Strong${partial}`;
  }
  if (score >= 70) {
    return `🟠 Value${partial}`;
  }
  return `⚪ Below 70${partial}`;
}

function weightedScore(factors: Factor[]): { score: number; available: number; drivers: string[] } {
  const availableFactors = factors.filter((factor) => factor.value !== undefined);
  const totalWeight = availableFactors.reduce((total, factor) => total + factor.weight, 0);
  const score = totalWeight
    ? availableFactors.reduce((total, factor) => total + (factor.value ?? 0) * factor.weight, 0) / totalWeight
    : 0;

  return {
    score: Math.round(clamp(score)),
    available: availableFactors.length,
    drivers: [
      ...availableFactors
        .sort((left, right) => (right.value ?? 0) * right.weight - (left.value ?? 0) * left.weight)
        .slice(0, 5)
        .map((factor) => factor.driver),
      ...(availableFactors.length < factors.length ? ["Partial confidence"] : [])
    ]
  };
}

function findOpponentPitcher(batter: BatterProfile, game: Game | undefined, pitchers: PitcherProfile[]): PitcherProfile | undefined {
  if (!game) {
    return undefined;
  }
  const opponentRole = batter.teamAbbr === game.awayAbbr ? "home" : "away";
  return pitchers.find((pitcher) => pitcher.gameId === batter.gameId && pitcher.role === opponentRole);
}

function pitcherHandSplitValue(batter: BatterProfile, pitcher: PitcherProfile | undefined): number | undefined {
  if (!pitcher?.throwingHand) {
    return undefined;
  }
  const hrTotal = pitcher.throwingHand === "Right" ? batter.homeRunsVsRhp : batter.homeRunsVsLhp;
  return hrTotal === undefined ? undefined : clamp(45 + hrTotal * 4);
}

function homeAwaySplitValue(batter: BatterProfile, game: Game | undefined): number | undefined {
  if (!game) {
    return undefined;
  }
  const isHome = batter.teamAbbr === game.homeAbbr;
  const hrTotal = isHome ? batter.homeRunsHome : batter.homeRunsAway;
  return hrTotal === undefined ? undefined : clamp(45 + hrTotal * 3);
}

function playerScore(
  batter: BatterProfile,
  input: Required<AiScoreInput>
): AiScore {
  const game = input.games.find((item) => item.id === batter.gameId);
  const pitcher = findOpponentPitcher(batter, game, input.pitchers);
  const ballpark = game ? input.ballparks.find((park) => park.venueId === game.venueId) : undefined;
  const gameWeather = input.weather.find((snapshot) => snapshot.gameId === batter.gameId);
  const gameOdds = game
    ? input.odds.find((line) => line.awayTeam === game.awayTeam && line.homeTeam === game.homeTeam)
    : undefined;
  const factors: Factor[] = [
    { label: "Barrel %", value: percentageValue(batter.barrelPct), weight: 10, driver: `Barrel% ${batter.barrelPct ?? UNAVAILABLE}` },
    { label: "Hard Hit %", value: percentageValue(batter.hardHitPct), weight: 9, driver: `Hard Hit% ${batter.hardHitPct ?? UNAVAILABLE}` },
    { label: "Fly Ball %", value: percentageValue(batter.flyBallPct), weight: 8, driver: `Fly Ball% ${batter.flyBallPct ?? UNAVAILABLE}` },
    { label: "Pull %", value: percentageValue(batter.pullPct), weight: 6, driver: `Pull% ${batter.pullPct ?? UNAVAILABLE}` },
    { label: "Exit Velocity", value: numericValue(batter.averageExitVelocity), weight: 7, driver: `Avg EV ${batter.averageExitVelocity ?? UNAVAILABLE}` },
    { label: "Last 7", value: recentFormValue(batter.last7Games), weight: 8, driver: `Last 7 ${batter.last7Games ?? UNAVAILABLE}` },
    { label: "Last 15", value: recentFormValue(batter.last15Games), weight: 6, driver: `Last 15 ${batter.last15Games ?? UNAVAILABLE}` },
    { label: "Home/Away split", value: homeAwaySplitValue(batter, game), weight: 7, driver: `Home/away HR split for ${batter.teamAbbr}` },
    { label: "Pitcher handedness split", value: pitcherHandSplitValue(batter, pitcher), weight: 8, driver: `HR split vs ${pitcher?.throwingHand ?? "unknown"}-handed pitching` },
    { label: "Pitcher HR allowed", value: pitcher?.homeRunsAllowed === undefined ? undefined : clamp(35 + pitcher.homeRunsAllowed * 4), weight: 9, driver: `${pitcher?.pitcherName ?? "Pitcher"} HR allowed ${pitcher?.homeRunsAllowed ?? UNAVAILABLE}` },
    { label: "Ballpark", value: ballpark?.homeRunIndex, weight: 8, driver: `${ballpark?.venueName ?? "Ballpark"} factor ${ballpark?.homeRunIndex ?? UNAVAILABLE}` },
    { label: "Weather", value: weatherValue(gameWeather), weight: 7, driver: gameWeather?.summary ?? "Weather unavailable" },
    { label: "Sportsbook HR odds", value: homeRunOddsValue(gameOdds, batter), weight: 8, driver: "Sportsbook HR odds signal" },
    {
      label: "Confirmed lineup",
      value: batter.isConfirmedStarter ? 100 : undefined,
      weight: 6,
      driver: batter.isConfirmedStarter ? "Confirmed starter in MLB boxscore lineup." : "Lineup status unavailable"
    }
  ];
  const result = weightedScore(factors);

  return {
    gameId: batter.gameId,
    playerId: batter.playerId,
    category: "player",
    score: result.score,
    confidence: confidenceLabel(result.score, result.available, factors.length),
    drivers: result.drivers
  };
}

function environmentScore(game: Game, playerScores: AiScore[], weather: WeatherSnapshot[], ballparks: BallparkFactor[]): AiScore {
  const gamePlayerScores = playerScores.filter((score) => score.gameId === game.id);
  const topPlayerScore = gamePlayerScores.length ? Math.max(...gamePlayerScores.map((score) => score.score)) : undefined;
  const averagePlayerScore = gamePlayerScores.length
    ? gamePlayerScores.reduce((total, score) => total + score.score, 0) / gamePlayerScores.length
    : undefined;
  const ballpark = ballparks.find((park) => park.venueId === game.venueId);
  const gameWeather = weather.find((snapshot) => snapshot.gameId === game.id);
  const factors: Factor[] = [
    { label: "Top batter", value: topPlayerScore, weight: 10, driver: `Top batter score ${topPlayerScore ?? UNAVAILABLE}` },
    { label: "Average batter", value: averagePlayerScore, weight: 6, driver: `Lineup average score ${averagePlayerScore ? Math.round(averagePlayerScore) : UNAVAILABLE}` },
    { label: "Ballpark", value: ballpark?.homeRunIndex, weight: 7, driver: `${ballpark?.venueName ?? "Ballpark"} factor ${ballpark?.homeRunIndex ?? UNAVAILABLE}` },
    { label: "Weather", value: weatherValue(gameWeather), weight: 7, driver: gameWeather?.summary ?? "Weather unavailable" }
  ];
  const result = weightedScore(factors);

  return {
    gameId: game.id,
    category: "environment",
    score: result.score,
    confidence: confidenceLabel(result.score, result.available, factors.length),
    drivers: result.drivers
  };
}

export function getAiScores(input: AiScoreInput = {}): ProviderResult<AiScore[]> {
  const normalizedInput: Required<AiScoreInput> = {
    games: input.games ?? [],
    batters: input.batters ?? [],
    pitchers: input.pitchers ?? [],
    weather: input.weather ?? [],
    ballparks: input.ballparks ?? [],
    odds: input.odds ?? []
  };
  const playerScores = normalizedInput.batters.map((batter) => playerScore(batter, normalizedInput));
  const environmentScores = normalizedInput.games.map((game) =>
    environmentScore(game, playerScores, normalizedInput.weather, normalizedInput.ballparks)
  );
  const scores = [...environmentScores, ...playerScores].sort((left, right) => right.score - left.score);
  const hasInsufficientScores = scores.some((score) => score.confidence === "Insufficient live data");
  const hasPartialScores = scores.some((score) => score.confidence.includes("Partial confidence"));
  const hasScoredLiveData = scores.some((score) => score.confidence !== "Insufficient live data");

  return {
    status: !scores.length
      ? "stale"
      : hasPartialScores || (hasInsufficientScores && hasScoredLiveData)
        ? "partial-live"
        : hasInsufficientScores
          ? "stale"
          : "connected",
    source: "crown-edge-ai-home-run-score-engine",
    updatedAt: new Date().toISOString(),
    data: scores
  };
}
