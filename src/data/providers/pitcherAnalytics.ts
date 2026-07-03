import type { Game, PitcherProfile, ProviderResult } from "../../lib/types";
import { localDateString } from "./games";
import { createProviderCache } from "./providerCache";

type MlbScheduleResponse = {
  dates?: Array<{
    games?: MlbScheduleGame[];
  }>;
};

type MlbScheduleGame = {
  gamePk: number;
  teams: {
    away: MlbScheduleTeam;
    home: MlbScheduleTeam;
  };
};

type MlbScheduleTeam = {
  probablePitcher?: {
    id?: number;
    fullName?: string;
  };
};

type PersonResponse = {
  people?: MlbPerson[];
};

type MlbPerson = {
  id: number;
  fullName: string;
  pitchHand?: {
    description?: string;
  };
};

type StatsResponse = {
  stats?: Array<{
    splits?: MlbStatSplit[];
  }>;
};

type MlbStatSplit = {
  date?: string;
  stat?: MlbPitchingStat;
};

type MlbPitchingStat = {
  summary?: string;
  era?: string;
  whip?: string;
  strikeOuts?: number;
  homeRuns?: number;
  gamesStarted?: number;
};

type ProbablePitcher = {
  id?: number;
  name?: string;
};

const MLB_API_BASE_URL = "https://statsapi.mlb.com/api/v1";
const getCachedPitchers = createProviderCache<PitcherProfile[]>();

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`MLB pitcher request failed with ${response.status}`);
  }
  return (await response.json()) as T;
}

function probablePitcherNotAnnounced(game: Game, role: "away" | "home"): PitcherProfile {
  return {
    pitcherId: `${game.id}-${role}-probable-unavailable`,
    pitcherName: "Probable pitcher not announced",
    teamAbbr: role === "away" ? game.awayAbbr : game.homeAbbr,
    gameId: game.id,
    role,
    primaryPitch: "Live MLB probable pitcher",
    homeRunRisk: 0,
    contactNote: "Probable pitcher not announced",
    isAnnounced: false
  };
}

function pitcherLookupKey(sourceGameId: string, role: "away" | "home"): string {
  return `${sourceGameId}-${role}`;
}

async function fetchScheduleProbables(date: string): Promise<Map<string, ProbablePitcher>> {
  const payload = await fetchJson<MlbScheduleResponse>(
    `${MLB_API_BASE_URL}/schedule?sportId=1&date=${date}&hydrate=probablePitcher,team`
  );
  const games = payload.dates?.flatMap((dateItem) => dateItem.games ?? []) ?? [];
  const probables = new Map<string, ProbablePitcher>();

  games.forEach((game) => {
    probables.set(pitcherLookupKey(`${game.gamePk}`, "away"), {
      id: game.teams.away.probablePitcher?.id,
      name: game.teams.away.probablePitcher?.fullName
    });
    probables.set(pitcherLookupKey(`${game.gamePk}`, "home"), {
      id: game.teams.home.probablePitcher?.id,
      name: game.teams.home.probablePitcher?.fullName
    });
  });

  return probables;
}

async function fetchPerson(pitcherId: number): Promise<MlbPerson | undefined> {
  const payload = await fetchJson<PersonResponse>(`${MLB_API_BASE_URL}/people/${pitcherId}`);
  return payload.people?.[0];
}

async function fetchSeasonStats(pitcherId: number, season: string): Promise<MlbPitchingStat | undefined> {
  const payload = await fetchJson<StatsResponse>(
    `${MLB_API_BASE_URL}/people/${pitcherId}/stats?stats=season&group=pitching&season=${season}`
  );
  return payload.stats?.[0]?.splits?.[0]?.stat;
}

async function fetchLastFiveStarts(pitcherId: number, season: string): Promise<string[]> {
  const payload = await fetchJson<StatsResponse>(
    `${MLB_API_BASE_URL}/people/${pitcherId}/stats?stats=gameLog&group=pitching&season=${season}`
  );
  return (payload.stats?.[0]?.splits ?? [])
    .filter((split) => (split.stat?.gamesStarted ?? 0) > 0 && split.stat?.summary)
    .sort((left, right) => Date.parse(right.date ?? "") - Date.parse(left.date ?? ""))
    .slice(0, 5)
    .map((split) => `${split.date}: ${split.stat?.summary}`);
}

function homeRunRiskFromStats(homeRunsAllowed?: number): number {
  if (homeRunsAllowed === undefined) {
    return 0;
  }
  return Math.max(0, Math.min(100, 45 + homeRunsAllowed * 3));
}

async function buildPitcherProfile(
  game: Game,
  role: "away" | "home",
  probable: ProbablePitcher | undefined,
  season: string
): Promise<PitcherProfile> {
  if (!probable?.id || !probable.name || probable.name === "TBD") {
    return probablePitcherNotAnnounced(game, role);
  }

  const [person, seasonStats, lastFiveStarts] = await Promise.all([
    fetchPerson(probable.id),
    fetchSeasonStats(probable.id, season),
    fetchLastFiveStarts(probable.id, season)
  ]);
  const homeRunsAllowed = seasonStats?.homeRuns;

  return {
    pitcherId: `${probable.id}`,
    pitcherName: person?.fullName ?? probable.name,
    teamAbbr: role === "away" ? game.awayAbbr : game.homeAbbr,
    gameId: game.id,
    role,
    primaryPitch: person?.pitchHand?.description ? `${person.pitchHand.description}-handed` : "Live MLB probable pitcher",
    homeRunRisk: homeRunRiskFromStats(homeRunsAllowed),
    contactNote:
      seasonStats
        ? `ERA ${seasonStats.era ?? "N/A"}, WHIP ${seasonStats.whip ?? "N/A"}, ${seasonStats.strikeOuts ?? 0} K, ${homeRunsAllowed ?? 0} HR allowed.`
        : "Live MLB probable pitcher stats unavailable.",
    throwingHand: person?.pitchHand?.description,
    era: seasonStats?.era,
    whip: seasonStats?.whip,
    strikeouts: seasonStats?.strikeOuts,
    homeRunsAllowed,
    lastFiveStarts,
    isAnnounced: true
  };
}

function slateCacheKey(date: string, games: Game[]): string {
  return `${date}:${games.map((game) => game.sourceGameId).join("|") || "empty-slate"}`;
}

async function loadPitcherAnalytics(
  games: Game[] = [],
  date = localDateString()
): Promise<ProviderResult<PitcherProfile[]>> {
  try {
    const season = date.slice(0, 4);
    const probables = await fetchScheduleProbables(date);
    const profiles = await Promise.all(
      games.flatMap((game) =>
        (["away", "home"] as const).map((role) =>
          buildPitcherProfile(game, role, probables.get(pitcherLookupKey(game.sourceGameId, role)), season)
        )
      )
    );

    return {
      status: "connected",
      source: `statsapi.mlb.com probable pitchers ${date}`,
      updatedAt: new Date().toISOString(),
      data: profiles
    };
  } catch {
    return {
      status: "stale",
      source: "statsapi.mlb.com probable pitchers unavailable",
      updatedAt: new Date().toISOString(),
      data: games.flatMap((game) => [
        probablePitcherNotAnnounced(game, "away"),
        probablePitcherNotAnnounced(game, "home")
      ])
    };
  }
}

export async function getPitcherAnalytics(
  games: Game[] = [],
  date = localDateString()
): Promise<ProviderResult<PitcherProfile[]>> {
  return getCachedPitchers(slateCacheKey(date, games), () => loadPitcherAnalytics(games, date));
}
