import type { ProviderResult, SportsbookLine } from "../../lib/types";
import { createProviderCache } from "./providerCache";

type OddsOutcome = {
  name: string;
  description?: string;
  price: number;
  point?: number;
};

type OddsMarket = {
  key: string;
  outcomes: OddsOutcome[];
};

type OddsBookmaker = {
  key: string;
  title: string;
  last_update: string;
  markets: OddsMarket[];
};

type OddsEvent = {
  id: string;
  home_team: string;
  away_team: string;
  bookmakers: OddsBookmaker[];
};

type PropType = NonNullable<SportsbookLine["playerProps"]>[number]["propType"];
type PropOffer = NonNullable<SportsbookLine["playerProps"]>[number];

const ODDS_API_BASE_URL = "https://api.the-odds-api.com/v4";
const SPORT_KEY = "baseball_mlb";
const ODDS_FORMAT = "american";
const MAIN_MARKETS = ["h2h", "spreads", "totals"];
const CACHE_TTL_MS = 5 * 60 * 1000;
const PROP_MARKETS: Record<string, PropType> = {
  batter_home_runs: "Home Run",
  batter_rbis: "RBI",
  batter_hits: "Hits",
  batter_total_bases: "Total Bases"
};

const BOOKMAKERS = [
  { key: "draftkings", name: "DraftKings", logo: "DK" },
  { key: "fanduel", name: "FanDuel", logo: "FD" },
  { key: "betmgm", name: "BetMGM", logo: "MGM" },
  { key: "bet365", name: "bet365", logo: "365" },
  { key: "caesars", name: "Caesars", logo: "CZR" },
  { key: "espnbet", name: "ESPN BET", logo: "ESPN" },
  { key: "fanatics", name: "Fanatics", logo: "FAN" }
];
const getCachedOdds = createProviderCache<SportsbookLine[]>(CACHE_TTL_MS);

function apiKey(): string | undefined {
  return import.meta.env.VITE_ODDS_API_KEY as string | undefined;
}

function localDateString(date = new Date()): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function cacheKey(date?: string): string {
  return date ?? localDateString();
}

function formatOdds(value: number | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value > 0 ? `+${value}` : `${value}`;
}

function market(book: OddsBookmaker | undefined, key: string): OddsMarket | undefined {
  return book?.markets.find((item) => item.key === key);
}

function outcomeByName(marketData: OddsMarket | undefined, name: string): OddsOutcome | undefined {
  return marketData?.outcomes.find((outcome) => outcome.name === name);
}

function totalOutcome(marketData: OddsMarket | undefined, name: "Over" | "Under"): OddsOutcome | undefined {
  return marketData?.outcomes.find((outcome) => outcome.name === name);
}

function bookmakerMeta(key: string, bookName: string) {
  return BOOKMAKERS.find((book) => book.key === key) ?? { key, name: bookName, logo: bookName.slice(0, 4).toUpperCase() };
}

function oddsApiUrl(path: string, key: string, markets: string[]): string {
  const params = new URLSearchParams({
    apiKey: key,
    bookmakers: BOOKMAKERS.map((book) => book.key).join(","),
    markets: markets.join(","),
    oddsFormat: ODDS_FORMAT
  });
  return `${ODDS_API_BASE_URL}${path}?${params.toString()}`;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Odds API request failed with ${response.status} ${response.statusText}: ${message}`);
  }
  return (await response.json()) as T;
}

async function fetchEventProps(eventId: string, key: string): Promise<OddsBookmaker[]> {
  const markets = Object.keys(PROP_MARKETS);
  const combinedUrl = oddsApiUrl(`/sports/${SPORT_KEY}/events/${eventId}/odds`, key, markets);

  try {
    const event = await fetchJson<OddsEvent>(combinedUrl);
    return event.bookmakers;
  } catch {
    const marketResponses = await Promise.all(
      markets.map(async (propMarket) => {
        try {
          const url = oddsApiUrl(`/sports/${SPORT_KEY}/events/${eventId}/odds`, key, [propMarket]);
          return (await fetchJson<OddsEvent>(url)).bookmakers;
        } catch {
          return [];
        }
      })
    );

    const byBook = new Map<string, OddsBookmaker>();
    marketResponses.flat().forEach((book) => {
      const current = byBook.get(book.key);
      byBook.set(book.key, {
        ...book,
        markets: [...(current?.markets ?? []), ...book.markets]
      });
    });
    return [...byBook.values()];
  }
}

function buildGameOdds(event: OddsEvent): NonNullable<SportsbookLine["gameOdds"]> {
  return BOOKMAKERS.map((bookMeta) => {
    const book = event.bookmakers.find((item) => item.key === bookMeta.key);
    const h2h = market(book, "h2h");
    const spreads = market(book, "spreads");
    const totals = market(book, "totals");
    const homeMoneyline = outcomeByName(h2h, event.home_team);
    const awayMoneyline = outcomeByName(h2h, event.away_team);
    const homeSpread = outcomeByName(spreads, event.home_team);
    const awaySpread = outcomeByName(spreads, event.away_team);
    const over = totalOutcome(totals, "Over");
    const under = totalOutcome(totals, "Under");
    const hasOdds = Boolean(homeMoneyline || awayMoneyline || homeSpread || awaySpread || over || under);

    return {
      sportsbookKey: bookMeta.key,
      sportsbookName: book?.title ?? bookMeta.name,
      sportsbookLogo: bookMeta.logo,
      isAvailable: hasOdds,
      moneyline: {
        home: formatOdds(homeMoneyline?.price),
        away: formatOdds(awayMoneyline?.price)
      },
      runLine: {
        home: formatOdds(homeSpread?.price),
        away: formatOdds(awaySpread?.price),
        homePoint: homeSpread?.point,
        awayPoint: awaySpread?.point
      },
      total: {
        over: formatOdds(over?.price),
        under: formatOdds(under?.price),
        point: over?.point ?? under?.point
      }
    };
  });
}

function sortAndMarkBestProps(props: PropOffer[]): PropOffer[] {
  const bestByPlayerAndType = new Map<string, number>();
  props.forEach((prop) => {
    const key = `${prop.propType}__${prop.player}`;
    const numericOdds = Number(prop.odds.replace("+", ""));
    const current = bestByPlayerAndType.get(key);
    if (current === undefined || numericOdds > current) {
      bestByPlayerAndType.set(key, numericOdds);
    }
  });

  return props
    .map((prop) => {
      const key = `${prop.propType}__${prop.player}`;
      const numericOdds = Number(prop.odds.replace("+", ""));
      return {
        ...prop,
        isBest: numericOdds === bestByPlayerAndType.get(key)
      };
    })
    .sort((left, right) => {
      const playerSort = left.player.localeCompare(right.player);
      if (playerSort !== 0) {
        return playerSort;
      }
      const propSort = left.propType.localeCompare(right.propType);
      if (propSort !== 0) {
        return propSort;
      }
      return Number(right.odds.replace("+", "")) - Number(left.odds.replace("+", ""));
    });
}

function buildPlayerProps(bookmakers: OddsBookmaker[]): PropOffer[] {
  const props = bookmakers.flatMap((book) => {
    const meta = bookmakerMeta(book.key, book.title);
    return book.markets.flatMap((bookMarket) => {
      const propType = PROP_MARKETS[bookMarket.key];
      if (!propType) {
        return [];
      }

      return bookMarket.outcomes
        .filter((outcome) => outcome.name === "Over" && outcome.description && formatOdds(outcome.price))
        .map((outcome) => ({
          propType,
          player: outcome.description ?? "Unknown player",
          sportsbookKey: book.key,
          sportsbookName: book.title,
          sportsbookLogo: meta.logo,
          odds: formatOdds(outcome.price) ?? "N/A",
          line: outcome.point,
          isBest: false
        }));
    });
  });

  return sortAndMarkBestProps(props);
}

function mapEvent(event: OddsEvent, propBookmakers: OddsBookmaker[]): SportsbookLine {
  const gameOdds = buildGameOdds(event);
  const availableGameOdds = gameOdds.filter((book) => book.isAvailable);
  const playerProps = buildPlayerProps(propBookmakers);
  const playerHomeRuns = playerProps
    .filter((prop) => prop.propType === "Home Run")
    .map((prop) => ({
      player: prop.player,
      sportsbookName: prop.sportsbookName,
      sportsbookKey: prop.sportsbookKey,
      sportsbookLogo: prop.sportsbookLogo,
      odds: prop.odds,
      isBest: prop.isBest,
      line: prop.line
    }));
  const primaryBook = availableGameOdds[0];
  const bestHomeRun = playerHomeRuns.find((prop) => prop.isBest) ?? playerHomeRuns[0];

  return {
    playerId: bestHomeRun?.player ?? event.id,
    eventId: event.id,
    homeTeam: event.home_team,
    awayTeam: event.away_team,
    sportsbookName: primaryBook?.sportsbookName ?? "Sportsbook odds unavailable",
    bookCount: availableGameOdds.length,
    bestOdds: bestHomeRun?.odds ?? primaryBook?.moneyline?.home ?? "Sportsbook odds unavailable",
    fairOdds: "Unavailable",
    staleLineValue: 0,
    gameOdds,
    moneyline: primaryBook?.moneyline,
    runLine: primaryBook?.runLine,
    total: primaryBook?.total,
    playerHomeRuns,
    playerProps
  };
}

async function loadSportsbookOdds(): Promise<ProviderResult<SportsbookLine[]>> {
  const key = apiKey();
  if (!key) {
    return {
      status: "api-key-required",
      source: "Odds API Key Required",
      updatedAt: new Date().toISOString(),
      data: []
    };
  }

  try {
    const mainUrl = oddsApiUrl(`/sports/${SPORT_KEY}/odds`, key, MAIN_MARKETS);
    const events = await fetchJson<OddsEvent[]>(mainUrl);
    const lines = await Promise.all(
      events.map(async (event) => {
        const propBookmakers = await fetchEventProps(event.id, key);
        return mapEvent(event, propBookmakers);
      })
    );
    const hasLiveOdds = lines.some(
      (line) => (line.gameOdds ?? []).some((book) => book.isAvailable) || (line.playerProps ?? []).length > 0
    );

    return {
      status: hasLiveOdds ? "connected" : "stale",
      source: hasLiveOdds ? "the-odds-api baseball_mlb" : "Sportsbook odds unavailable",
      updatedAt: new Date().toISOString(),
      data: hasLiveOdds ? lines : []
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Odds API connection error";
    return {
      status: "stale",
      source: `Sportsbook odds unavailable: ${message}`,
      updatedAt: new Date().toISOString(),
      data: []
    };
  }
}

export async function getSportsbookOdds(date?: string): Promise<ProviderResult<SportsbookLine[]>> {
  return getCachedOdds(cacheKey(date), loadSportsbookOdds);
}
