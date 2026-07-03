# Changelog

## Version 1.0.0 - 2026-07-01

### Completed Features

- Premium Crown Edge homepage with provider-specific live status disclosure, dashboard cards, featured game handling, AI picks, ballpark signals, and news sections.
- Dynamic MLB schedule provider using the selected local slate date.
- Today, Tomorrow, and custom date selector support across slate-driven pages.
- Today's Games page with team logos, game ids, game status, probable pitchers, ballpark, live weather, odds, and AI environment scoring.
- Live Weather provider using stadium profiles and Open-Meteo forecasts with unavailable-state handling.
- Live Odds provider integration for supported sportsbook markets through `VITE_ODDS_API_KEY`, including cached slate responses and unavailable-state handling.
- Live Probable Pitchers provider with pitcher hand, ERA, WHIP, strikeouts, home runs allowed, and recent-start summaries when available.
- Live Batter Analytics provider for confirmed starters, current season stats, recent form, handedness splits, home/away splits, lineup order, and confirmed starter status.
- Crown Edge AI Home Run Score engine with 0-100 player and environment scores, confidence labels, score drivers, and partial-confidence handling.
- Research Dashboard with player cards, slate filters, sorting, sportsbook details, pitcher matchups, weather context, batter analytics, and AI score explanations.
- Live Page Integration dashboard for provider status, key configuration status, last updated time, and provider-level purpose.
- Shared provider caching for schedule, weather, odds, probable pitchers, and batter analytics to reduce duplicate API requests.
- Friendly empty, unavailable, and loading states for no games, missing weather, missing odds, missing probable pitchers, and missing lineups.
- Responsive layout support for desktop, laptop, tablet, and mobile breakpoints.

### Stabilization And Polish

- Added provider-level caching with in-flight request reuse.
- Added schedule request recovery states for failed MLB schedule requests.
- Added route render versioning to prevent stale asynchronous page loads from overwriting newer navigation.
- Replaced the generic route loading state with provider-specific loading steps.
- Replaced raw route failure output with a user-friendly provider unavailable message.
- Improved wrapping for long odds, stat, pitcher, and analytics text.
- Added horizontal scrolling protection for the integration table on smaller screens.
- Standardized form controls inside existing button styles.

### Known Limitations

- Sportsbook odds require a valid `VITE_ODDS_API_KEY`; without it, odds display as unavailable.
- Ballpark factor data remains a local provider module and is not yet connected to a live ballpark factor API.
- News, injury, and transaction updates are not connected to live news providers yet.
- Some batter quality-of-contact metrics, including Barrel %, Hard Hit %, Pull %, and average exit velocity, display as unavailable when MLB Stats API does not provide them through the current endpoint.
- Confirmed batting order depends on MLB boxscore availability and may be missing before lineups are posted.
- Retractable roof open/closed status may be unavailable from weather data alone.

### Future Improvements

- Connect a dedicated live ballpark factor provider.
- Connect live injury, lineup confirmation, and news feeds.
- Add optional authenticated provider health checks for integration actions.
- Add automated end-to-end tests for route navigation, date switching, filters, and provider failure states.
- Add a dedicated quality-of-contact data source for Statcast-style batter analytics.
