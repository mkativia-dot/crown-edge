import type { Game, ProviderResult, TeamLogo } from "../../lib/types";
import { createProviderCache } from "./providerCache";

type MlbScheduleResponse = {
  dates?: Array<{
    games?: MlbGame[];
  }>;
};

type MlbTeam = {
  id: number;
  name: string;
  abbreviation?: string;
  fileCode?: string;
  teamName?: string;
};

type MlbGameTeam = {
  team: MlbTeam;
  probablePitcher?: {
    fullName?: string;
  };
};

type MlbGame = {
  gamePk: number;
  gameDate: string;
  status?: {
    detailedState?: string;
  };
  teams: {
    away: MlbGameTeam;
    home: MlbGameTeam;
  };
  venue?: {
    id?: number;
    name?: string;
  };
};

const teamColors: Record<string, { background: string; foreground: string }> = {
  ARI: { background: "#a71930", foreground: "#ffffff" },
  ATH: { background: "#003831", foreground: "#efb21e" },
  ATL: { background: "#13274f", foreground: "#ce1141" },
  BAL: { background: "#df4601", foreground: "#000000" },
  BOS: { background: "#bd3039", foreground: "#ffffff" },
  CHC: { background: "#0e3386", foreground: "#ffffff" },
  CWS: { background: "#27251f", foreground: "#ffffff" },
  CIN: { background: "#c6011f", foreground: "#ffffff" },
  CLE: { background: "#00385d", foreground: "#ffffff" },
  COL: { background: "#33006f", foreground: "#ffffff" },
  DET: { background: "#0c2340", foreground: "#ffffff" },
  HOU: { background: "#002d62", foreground: "#f4911e" },
  KC: { background: "#004687", foreground: "#ffffff" },
  LAA: { background: "#ba0021", foreground: "#ffffff" },
  LAD: { background: "#005a9c", foreground: "#ffffff" },
  MIA: { background: "#00a3e0", foreground: "#000000" },
  MIL: { background: "#12284b", foreground: "#ffc52f" },
  MIN: { background: "#002b5c", foreground: "#ffffff" },
  NYM: { background: "#ff5910", foreground: "#002d72" },
  NYY: { background: "#132448", foreground: "#ffffff" },
  PHI: { background: "#e81828", foreground: "#ffffff" },
  PIT: { background: "#27251f", foreground: "#fdb827" },
  SD: { background: "#2f241d", foreground: "#ffc425" },
  SEA: { background: "#0c2c56", foreground: "#ffffff" },
  SF: { background: "#fd5a1e", foreground: "#000000" },
  STL: { background: "#c41e3a", foreground: "#ffffff" },
  TB: { background: "#092c5c", foreground: "#ffffff" },
  TEX: { background: "#003278", foreground: "#ffffff" },
  TOR: { background: "#134a8e", foreground: "#ffffff" },
  WSH: { background: "#ab0003", foreground: "#ffffff" }
};
const getCachedGames = createProviderCache<Game[]>();

export function localDateString(date = new Date()): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addLocalDays(days: number, date = new Date()): string {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return localDateString(next);
}

function formatGameTime(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"
  });
}

function abbreviation(team: MlbTeam): string {
  return (team.abbreviation ?? team.fileCode ?? team.teamName ?? team.name).toUpperCase();
}

function logoFor(team: MlbTeam): TeamLogo {
  const abbr = abbreviation(team);
  const colors = teamColors[abbr] ?? { background: "#11315a", foreground: "#ffffff" };
  return {
    label: abbr.slice(0, 3),
    ...colors
  };
}

function mapGame(game: MlbGame, index: number): Game {
  const awayAbbr = abbreviation(game.teams.away.team);
  const homeAbbr = abbreviation(game.teams.home.team);

  return {
    id: `mlb-${game.gamePk}`,
    sourceGameId: `${game.gamePk}`,
    awayTeam: game.teams.away.team.name,
    awayAbbr,
    awayLogo: logoFor(game.teams.away.team),
    homeTeam: game.teams.home.team.name,
    homeAbbr,
    homeLogo: logoFor(game.teams.home.team),
    venueId: `mlb-venue-${game.venue?.id ?? "unknown"}`,
    venueName: game.venue?.name ?? "Venue unavailable",
    startTime: formatGameTime(game.gameDate),
    gameStatus: game.status?.detailedState ?? "Status unavailable",
    probablePitchers: [
      {
        team: awayAbbr,
        name: game.teams.away.probablePitcher?.fullName ?? "TBD",
        role: "away"
      },
      {
        team: homeAbbr,
        name: game.teams.home.probablePitcher?.fullName ?? "TBD",
        role: "home"
      }
    ],
    totalRuns: 0,
    priority: 100 - index
  };
}

async function loadGames(date: string): Promise<ProviderResult<Game[]>> {
  try {
    const response = await fetch(
      `https://statsapi.mlb.com/api/v1/schedule?sportId=1&date=${date}&hydrate=probablePitcher,team`
    );

    if (!response.ok) {
      throw new Error(`MLB schedule request failed with ${response.status}`);
    }

    const payload = (await response.json()) as MlbScheduleResponse;
    const games = payload.dates?.flatMap((dateItem) => dateItem.games ?? []) ?? [];

    return {
      status: "connected",
      source: `statsapi.mlb.com schedule ${date}`,
      updatedAt: new Date().toISOString(),
      data: games.map(mapGame)
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown MLB schedule error";
    return {
      status: "stale",
      source: `statsapi.mlb.com schedule unavailable: ${message}`,
      updatedAt: new Date().toISOString(),
      data: []
    };
  }
}

export async function getGames(date = localDateString()): Promise<ProviderResult<Game[]>> {
  return getCachedGames(date, () => loadGames(date));
}
