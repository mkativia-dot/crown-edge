# Crown Edge Live Data Operating Plan

Current state: Crown Edge production UI is live-provider-only. A section may show connected data, partial confidence, an API key requirement, or an unavailable state, but it must not invent baseball data.

## Launch Guardrails

- Show provider-specific status for schedule, weather, odds, pitchers, batter analytics, and AI score.
- Validate source freshness, malformed payloads, rate-limit errors, network failures, and empty slates.
- Store source timestamps separately from ingestion timestamps where the upstream provider supplies both.
- Never show sportsbook odds, weather, injuries, probable pitchers, or analytics without a visible freshness timestamp.
- Use provider response statuses: `connected`, `partial-live`, `live`, `stale`, or `api-key-required`.

## Provider Requirements

### MLB Schedule

- Target module: `src/data/providers/games.ts`
- Provider: MLB Stats API.
- Required fields: game id, teams, abbreviations, logos, venue id, venue name, first pitch time, and game status.
- Empty slate behavior: show `No MLB games scheduled.`

### Weather By Ballpark

- Target module: `src/data/providers/weather.ts`
- Provider: Open-Meteo using stadium coordinates.
- Required fields: temperature, humidity, wind speed, wind direction, precipitation risk, roof status when available, and source update time.
- Unavailable behavior: show `Weather unavailable.`

### Probable Pitchers

- Target module: `src/data/providers/pitcherAnalytics.ts`
- Provider: MLB Stats API.
- Required fields: pitcher name, throwing hand, ERA, WHIP, strikeouts, home runs allowed, and recent starts when available.
- Unavailable behavior: show `Probable pitcher not announced.`

### Batter Analytics

- Target module: `src/data/providers/batterAnalytics.ts`
- Provider: MLB Stats API and compatible live player-stat sources.
- Required fields: home runs, AVG, OPS, ISO, quality-of-contact metrics when available, recent form, handedness splits, and home/away splits.
- Unavailable behavior: show `Unavailable.`

### Sportsbook Odds

- Target module: `src/data/providers/sportsbookOdds.ts`
- Provider: The Odds API through `VITE_ODDS_API_KEY`.
- Required fields: sportsbook name, moneyline, run line, total, home run props, RBI props, hits props, total bases props, market timestamp, and market availability.
- API key behavior: show `Odds API Key Required.`
- Market behavior: show `Sportsbook odds unavailable` or `Player market unavailable` when the live market is not posted.

### Injury And News Updates

- Target modules: future `injuries.ts` and `news.ts` providers.
- Candidate providers: Sportradar, SportsDataIO, team transaction feeds, or licensed news sources.
- Required fields: player id, team, status, expected availability, lineup impact, source, and publish time.

### AI Scores

- Target module: `src/data/providers/aiScores.ts`
- Required inputs: schedule, probable pitchers, weather, ballpark factors, batter analytics, pitcher analytics, odds, injuries, and news as available.
- Partial behavior: calculate from available live inputs and label `Partial confidence`.
- Insufficient behavior: show `Insufficient live data.`
