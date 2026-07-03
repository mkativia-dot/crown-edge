export type ProviderStatus = "connected" | "partial-live" | "live" | "stale" | "api-key-required";

export type ProviderResult<T> = {
  status: ProviderStatus;
  source: string;
  updatedAt: string;
  data: T;
};

export type Game = {
  id: string;
  sourceGameId: string;
  awayTeam: string;
  awayAbbr: string;
  awayLogo: TeamLogo;
  homeTeam: string;
  homeAbbr: string;
  homeLogo: TeamLogo;
  venueId: string;
  venueName: string;
  startTime: string;
  gameStatus: string;
  probablePitchers: Array<{
    team: string;
    name: string;
    role: "away" | "home";
  }>;
  totalRuns: number;
  priority: number;
};

export type TeamLogo = {
  label: string;
  background: string;
  foreground: string;
};

export type WeatherSnapshot = {
  gameId: string;
  temperatureF: number;
  humidityPct: number;
  windMph: number;
  windDirection: string;
  precipitationChancePct: number;
  roofStatus: string;
  weatherLastUpdated: string;
  isAvailable: boolean;
  carryRating: number;
  summary: string;
};

export type BallparkFactor = {
  venueId: string;
  venueName: string;
  homeRunIndex: number;
  handednessEdge: string;
  parkNotes: string;
};

export type BatterProfile = {
  playerId: string;
  playerName: string;
  teamAbbr: string;
  gameId: string;
  battingOrder?: string;
  isConfirmedStarter?: boolean;
  barrelTrend: number;
  hardHitTrend: number;
  preferredPitchZone: string;
  powerNote: string;
  homeRuns?: number;
  avg?: string;
  ops?: string;
  iso?: string;
  barrelPct?: string;
  hardHitPct?: string;
  flyBallPct?: string;
  pullPct?: string;
  averageExitVelocity?: string;
  last7Games?: string;
  last15Games?: string;
  homeRunsVsRhp?: number;
  homeRunsVsLhp?: number;
  homeRunsHome?: number;
  homeRunsAway?: number;
};

export type PitcherProfile = {
  pitcherId: string;
  pitcherName: string;
  teamAbbr: string;
  gameId: string;
  role: "away" | "home";
  primaryPitch: string;
  homeRunRisk: number;
  contactNote: string;
  throwingHand?: string;
  era?: string;
  whip?: string;
  strikeouts?: number;
  homeRunsAllowed?: number;
  lastFiveStarts?: string[];
  isAnnounced: boolean;
};

export type SportsbookLine = {
  playerId: string;
  bookCount: number;
  bestOdds: string;
  fairOdds: string;
  staleLineValue: number;
  eventId?: string;
  sportsbookName?: string;
  homeTeam?: string;
  awayTeam?: string;
  gameOdds?: Array<{
    sportsbookKey: string;
    sportsbookName: string;
    sportsbookLogo: string;
    isAvailable: boolean;
    moneyline?: {
      home?: string;
      away?: string;
    };
    runLine?: {
      home?: string;
      away?: string;
      homePoint?: number;
      awayPoint?: number;
    };
    total?: {
      over?: string;
      under?: string;
      point?: number;
    };
  }>;
  moneyline?: {
    home?: string;
    away?: string;
  };
  runLine?: {
    home?: string;
    away?: string;
    homePoint?: number;
    awayPoint?: number;
  };
  total?: {
    over?: string;
    under?: string;
    point?: number;
  };
  playerHomeRuns?: Array<{
    player: string;
    sportsbookName: string;
    sportsbookKey?: string;
    sportsbookLogo?: string;
    odds: string;
    isBest?: boolean;
    line?: number;
  }>;
  playerProps?: Array<{
    propType: "Home Run" | "RBI" | "Hits" | "Total Bases";
    player: string;
    sportsbookKey: string;
    sportsbookName: string;
    sportsbookLogo: string;
    odds: string;
    line?: number;
    isBest: boolean;
  }>;
};

export type AiScore = {
  gameId: string;
  playerId?: string;
  category: "environment" | "player";
  score: number;
  confidence: string;
  drivers: string[];
};

export type HeroData = {
  eyebrow: string;
  title: string;
  copy: string;
  visualLabel: string;
  primaryAction: { label: string; href: string };
  secondaryAction: { label: string; href: string };
  overlayCards: Array<{
    meta: string;
    value: string;
    detail: string;
  }>;
};

export type SectionFreshness = {
  label: string;
};

export type ProviderStatusItem = {
  label: string;
  status: "Connected" | "Partial" | "API Key Required" | "Unavailable";
};

export type DashboardCard = {
  label: string;
  value: string;
  detail: string;
  accent: string;
  meta: string;
};

export type DashboardSection = {
  freshness: SectionFreshness;
  cards: DashboardCard[];
};

export type PlayerSignal = {
  gameId: string;
  player: string;
  team: string;
  opponent: string;
  park: string;
  edgeScore: number;
  odds: string;
  confidence: string;
  factors: string[];
};

export type PicksSection = {
  eyebrow: string;
  title: string;
  freshness: SectionFreshness;
  columns: string[];
  topPlays: PlayerSignal[];
  signals: PlayerSignal[];
};

export type BallparkSignal = {
  park: string;
  matchup: string;
  score: number;
  driver: string;
};

export type BallparkSection = {
  eyebrow: string;
  title: string;
  chip: string;
  freshness: SectionFreshness;
  ballparks: BallparkSignal[];
};

export type FeaturedGame = {
  eyebrow: string;
  title: string;
  freshness: SectionFreshness;
  metaItems: Array<{ label: string; value: string }>;
  environmentLabel: string;
  environmentScore: number;
  environmentDescription: string;
  matchupNote: string;
  angles: string[];
};

export type NewsItem = {
  title: string;
  source: string;
  time: string;
  summary: string;
};

export type NewsSectionData = {
  eyebrow: string;
  title: string;
  chip: string;
  freshness: SectionFreshness;
  items: NewsItem[];
};

export type HomepageData = {
  hero: HeroData;
  dashboard: DashboardSection;
  emptySlateMessage?: string;
  featuredGame?: FeaturedGame;
  picks: PicksSection;
  ballparks: BallparkSection;
  news: NewsSectionData;
  footer: string;
};

export type TodayGameCard = {
  id: string;
  sourceGameId: string;
  matchup: string;
  awayTeam: string;
  awayAbbr: string;
  awayLogo: TeamLogo;
  homeTeam: string;
  homeAbbr: string;
  homeLogo: TeamLogo;
  gameTime: string;
  gameStatus: string;
  probablePitchers: Array<{
    team: string;
    name: string;
    primaryPitch?: string;
    risk?: number;
    throwingHand?: string;
    era?: string;
    whip?: string;
    strikeouts?: number;
    homeRunsAllowed?: number;
    lastFiveStarts?: string[];
  }>;
  ballpark: string;
  temperature: string;
  wind: string;
  humidity: string;
  precipitationChance: string;
  roofStatus: string;
  weatherLastUpdated: string;
  sportsbook?: {
    sportsbookName: string;
    moneyline: string;
    runLine: string;
    total: string;
    gameOdds: Array<{
      sportsbookKey: string;
      sportsbookName: string;
      sportsbookLogo: string;
      isAvailable: boolean;
      moneyline: string;
      runLine: string;
      total: string;
    }>;
    playerHomeRuns: Array<{
      player: string;
      sportsbookName: string;
      sportsbookLogo?: string;
      odds: string;
      isBest?: boolean;
      line?: number;
    }>;
    playerProps: Array<{
      propType: string;
      player: string;
      sportsbookName: string;
      sportsbookLogo: string;
      odds: string;
      line?: number;
      isBest: boolean;
    }>;
  };
  homeRunEnvironmentScore: number;
  aiConfidenceScore: string;
  detailHref: string;
};

export type TodayGamesPageData = {
  eyebrow: string;
  title: string;
  summary: string;
  slateDate: string;
  todayDate: string;
  tomorrowDate: string;
  freshness: SectionFreshness;
  filters: {
    sportsbook: string;
    game: string;
    team: string;
    player: string;
    propType: string;
    bestOddsOnly: boolean;
    sportsbookOptions: string[];
    gameOptions: string[];
    teamOptions: string[];
    playerOptions: string[];
    propTypeOptions: string[];
  };
  cards: TodayGameCard[];
};

export type GameAnalysisPageData = {
  backHref: string;
  game: TodayGameCard;
  freshness: SectionFreshness;
  analysis: {
    headline: string;
    bullets: string[];
  };
};

export type IntegrationStatus = "connected" | "error" | "api-key-required";

export type IntegrationProvider = {
  id: string;
  name: string;
  purpose: string;
  status: IntegrationStatus;
  apiKeyConfigured: boolean;
  lastUpdated: string;
  testActionLabel: string;
  refreshActionLabel: string;
};

export type LiveIntegrationPageData = {
  eyebrow: string;
  title: string;
  summary: string;
  freshness: SectionFreshness;
  providers: IntegrationProvider[];
};

export type ResearchPlayerCard = {
  id: string;
  playerName: string;
  team: string;
  opponent: string;
  matchup: string;
  battingOrder: string;
  starterStatus: string;
  ballpark: string;
  gameTime: string;
  weatherSummary: string;
  wind: string;
  temperature: string;
  opposingPitcher: string;
  pitcherEra: string;
  pitcherWhip: string;
  pitcherHrAllowed: string;
  pitcherThrows: string;
  homeRuns: string;
  barrelPct: string;
  hardHitPct: string;
  flyBallPct: string;
  pullPct: string;
  exitVelocity: string;
  last7Games: string;
  last15Games: string;
  bestHrOdds: string;
  bestSportsbook: string;
  otherSportsbooks: string[];
  aiScore: number;
  confidence: string;
  reasons: string[];
  sortValues: {
    bestOdds?: number;
    barrelPct?: number;
    hardHitPct?: number;
  };
};

export type ResearchDashboardPageData = {
  eyebrow: string;
  title: string;
  summary: string;
  slateDate: string;
  todayDate: string;
  tomorrowDate: string;
  freshness: SectionFreshness;
  emptySlateMessage?: string;
  filters: {
    team: string;
    game: string;
    sportsbook: string;
    confidence: string;
    minScore: string;
    sort: string;
    teamOptions: string[];
    gameOptions: string[];
    sportsbookOptions: string[];
    confidenceOptions: string[];
  };
  cards: ResearchPlayerCard[];
};
