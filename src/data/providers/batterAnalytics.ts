import type { BatterProfile, Game, ProviderResult } from "../../lib/types";
import { localDateString } from "./games";
import { createProviderCache } from "./providerCache";

type BoxscoreResponse = {
  teams: {
    away: BoxscoreTeam;
    home: BoxscoreTeam;
  };
};

type BoxscoreTeam = {
  players?: Record<string, BoxscorePlayer>;
};

type BoxscorePlayer = {
  person: {
    id: number;
    fullName: string;
  };
  battingOrder?: string;
  seasonStats?: {
    batting?: BatterStat;
  };
};

type PeopleStatsResponse = {
  people?: Array<{
    id: number;
    stats?: Array<{
      splits?: BatterSplit[];
    }>;
  }>;
};

type BatterSplit = {
  date?: string;
  isHome?: boolean;
  stat?: BatterStat;
  split?: {
    code?: string;
    description?: string;
  };
};

type BatterStarter = {
  game: Game;
  player: BoxscorePlayer;
  teamAbbr: string;
};

type BatterSplits = {
  homeRunsVsRhp?: number;
  homeRunsVsLhp?: number;
  homeRunsHome?: number;
  homeRunsAway?: number;
};

type BatterStat = {
  summary?: string;
  homeRuns?: number;
  hits?: number;
  atBats?: number;
  totalBases?: number;
  avg?: string;
  slg?: string;
  ops?: string;
  groundOuts?: number;
  airOuts?: number;
};

const MLB_API_BASE_URL = "https://statsapi.mlb.com/api/v1";
const UNAVAILABLE = "Unavailable";
const getCachedBatters = createProviderCache<BatterProfile[]>();

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`MLB batter request failed with ${response.status}`);
  }
  return (await response.json()) as T;
}

function formatUnavailable(value: string | number | undefined): string {
  return value === undefined || value === "" ? UNAVAILABLE : `${value}`;
}

function isoFromStats(stat: BatterStat | undefined): string {
  const slugging = Number(stat?.slg);
  const average = Number(stat?.avg);
  if (Number.isNaN(slugging) || Number.isNaN(average)) {
    return UNAVAILABLE;
  }
  return (slugging - average).toFixed(3).replace(/^0/, "");
}

function flyBallRateFromStats(stat: BatterStat | undefined): string {
  const airOuts = stat?.airOuts;
  const groundOuts = stat?.groundOuts;
  if (airOuts === undefined || groundOuts === undefined || airOuts + groundOuts === 0) {
    return UNAVAILABLE;
  }
  return `${Math.round((airOuts / (airOuts + groundOuts)) * 100)}%`;
}

function aggregateGameLogs(splits: BatterSplit[] | undefined, count: number): string {
  const recent = [...(splits ?? [])]
    .filter((split) => split.stat)
    .sort((left, right) => Date.parse(right.date ?? "") - Date.parse(left.date ?? ""))
    .slice(0, count);
  const atBats = recent.reduce((total, split) => total + (split.stat?.atBats ?? 0), 0);
  const hits = recent.reduce((total, split) => total + (split.stat?.hits ?? 0), 0);
  const totalBases = recent.reduce((total, split) => total + (split.stat?.totalBases ?? 0), 0);
  const homeRuns = recent.reduce((total, split) => total + (split.stat?.homeRuns ?? 0), 0);

  if (!recent.length || atBats === 0) {
    return UNAVAILABLE;
  }

  const avg = (hits / atBats).toFixed(3).replace(/^0/, "");
  const slg = (totalBases / atBats).toFixed(3).replace(/^0/, "");
  return `${recent.length}G: ${avg} AVG, ${slg} SLG, ${homeRuns} HR`;
}

function playerIds(starters: BatterStarter[]): string {
  return [...new Set(starters.map((starter) => starter.player.person.id))].join(",");
}

async function fetchGameLogMap(starters: BatterStarter[], season: string): Promise<Map<number, BatterSplit[]>> {
  const ids = playerIds(starters);
  if (!ids) {
    return new Map();
  }

  const payload = await fetchJson<PeopleStatsResponse>(
    `${MLB_API_BASE_URL}/people?personIds=${ids}&hydrate=stats(group=[hitting],type=[gameLog],season=${season})`
  );
  return new Map((payload.people ?? []).map((person) => [person.id, person.stats?.[0]?.splits ?? []]));
}

async function fetchSplitMap(starters: BatterStarter[], season: string): Promise<Map<number, BatterSplits>> {
  const ids = playerIds(starters);
  if (!ids) {
    return new Map();
  }

  const payload = await fetchJson<PeopleStatsResponse>(
    `${MLB_API_BASE_URL}/people?personIds=${ids}&hydrate=stats(group=[hitting],type=[statSplits],season=${season},sitCodes=[vr,vl,h,a])`
  );

  return new Map(
    (payload.people ?? []).map((person) => {
      const splits = person.stats?.[0]?.splits ?? [];
      const splitByCode = new Map(splits.map((split) => [split.split?.code, split.stat]));

      return [
        person.id,
        {
          homeRunsVsRhp: splitByCode.get("vr")?.homeRuns,
          homeRunsVsLhp: splitByCode.get("vl")?.homeRuns,
          homeRunsHome: splitByCode.get("h")?.homeRuns,
          homeRunsAway: splitByCode.get("a")?.homeRuns
        }
      ];
    })
  );
}

function startersFromTeam(team: BoxscoreTeam | undefined): BoxscorePlayer[] {
  return Object.values(team?.players ?? {})
    .filter((player) => {
      const order = Number(player.battingOrder);
      return Boolean(player.battingOrder) && order >= 100 && order <= 900 && order % 100 === 0;
    })
    .sort((left, right) => Number(left.battingOrder) - Number(right.battingOrder));
}

function buildProfile(
  starter: BatterStarter,
  gameLogs: BatterSplit[] | undefined,
  splits: BatterSplits | undefined
): BatterProfile {
  const { game, player, teamAbbr } = starter;
  const seasonStats = player.seasonStats?.batting;
  const splitStats = splits ?? {};
  const last7Games = aggregateGameLogs(gameLogs, 7);
  const last15Games = aggregateGameLogs(gameLogs, 15);
  const flyBallPct = flyBallRateFromStats(seasonStats);
  const powerNote = [
    `HR ${formatUnavailable(seasonStats?.homeRuns)}`,
    `AVG ${formatUnavailable(seasonStats?.avg)}`,
    `OPS ${formatUnavailable(seasonStats?.ops)}`,
    `ISO ${isoFromStats(seasonStats)}`,
    `Barrel% ${UNAVAILABLE}`,
    `Hard Hit% ${UNAVAILABLE}`,
    `Fly Ball% ${flyBallPct}`,
    `Pull% ${UNAVAILABLE}`,
    `Avg EV ${UNAVAILABLE}`,
    `Last 7 ${last7Games}`,
    `Last 15 ${last15Games}`,
    `HR vs RHP ${formatUnavailable(splitStats.homeRunsVsRhp)}`,
    `HR vs LHP ${formatUnavailable(splitStats.homeRunsVsLhp)}`,
    `HR home ${formatUnavailable(splitStats.homeRunsHome)}`,
    `HR away ${formatUnavailable(splitStats.homeRunsAway)}`
  ].join(" | ");

  return {
    playerId: `${player.person.id}`,
    playerName: player.person.fullName,
    teamAbbr,
    gameId: game.id,
    battingOrder: player.battingOrder,
    isConfirmedStarter: true,
    barrelTrend: 0,
    hardHitTrend: 0,
    preferredPitchZone: `Barrel% ${UNAVAILABLE}, Hard Hit% ${UNAVAILABLE}, Pull% ${UNAVAILABLE}, Avg EV ${UNAVAILABLE}`,
    powerNote,
    homeRuns: seasonStats?.homeRuns,
    avg: seasonStats?.avg,
    ops: seasonStats?.ops,
    iso: isoFromStats(seasonStats),
    barrelPct: UNAVAILABLE,
    hardHitPct: UNAVAILABLE,
    flyBallPct,
    pullPct: UNAVAILABLE,
    averageExitVelocity: UNAVAILABLE,
    last7Games,
    last15Games,
    homeRunsVsRhp: splitStats.homeRunsVsRhp,
    homeRunsVsLhp: splitStats.homeRunsVsLhp,
    homeRunsHome: splitStats.homeRunsHome,
    homeRunsAway: splitStats.homeRunsAway
  };
}

async function fetchGameBatters(game: Game, season: string): Promise<BatterProfile[]> {
  const payload = await fetchJson<BoxscoreResponse>(`${MLB_API_BASE_URL}/game/${game.sourceGameId}/boxscore`);
  const awayStarters = startersFromTeam(payload.teams.away).map((player) => ({
    game,
    player,
    teamAbbr: game.awayAbbr
  }));
  const homeStarters = startersFromTeam(payload.teams.home).map((player) => ({
    game,
    player,
    teamAbbr: game.homeAbbr
  }));

  const starters = [...awayStarters, ...homeStarters];
  const [gameLogMap, splitMap] = await Promise.all([
    fetchGameLogMap(starters, season).catch(() => new Map<number, BatterSplit[]>()),
    fetchSplitMap(starters, season).catch(() => new Map<number, BatterSplits>())
  ]);

  return starters.map((starter) =>
    buildProfile(starter, gameLogMap.get(starter.player.person.id), splitMap.get(starter.player.person.id))
  );
}

function slateCacheKey(date: string, games: Game[]): string {
  return `${date}:${games.map((game) => game.sourceGameId).join("|") || "empty-slate"}`;
}

async function loadBatterAnalytics(
  games: Game[] = [],
  date = localDateString()
): Promise<ProviderResult<BatterProfile[]>> {
  try {
    const season = date.slice(0, 4);
    const data = (await Promise.all(games.map((game) => fetchGameBatters(game, season)))).flat();

    return {
      status: data.length ? "connected" : "stale",
      source: data.length ? `statsapi.mlb.com batter analytics ${date}` : `statsapi.mlb.com no confirmed lineups ${date}`,
      updatedAt: new Date().toISOString(),
      data
    };
  } catch {
    return {
      status: "stale",
      source: "statsapi.mlb.com batter analytics unavailable",
      updatedAt: new Date().toISOString(),
      data: []
    };
  }
}

export async function getBatterAnalytics(
  games: Game[] = [],
  date = localDateString()
): Promise<ProviderResult<BatterProfile[]>> {
  return getCachedBatters(slateCacheKey(date, games), () => loadBatterAnalytics(games, date));
}
