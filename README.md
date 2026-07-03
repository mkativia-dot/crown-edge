# Crown Edge

Crown Edge is an AI powered MLB home run research platform designed for sports bettors and baseball researchers.

## Tech Stack

- Vite
- TypeScript
- Component-based vanilla DOM rendering
- Modular CSS with shared design tokens

## Project Structure

```text
src/
  components/  Reusable UI and feature sections
  data/        Provider-driven data modules and homepage composition
  lib/         Shared helpers and types
  styles/      Design tokens and application styling
```

## Data Architecture

The homepage reads a composed homepage model from `src/data/homepageData.ts`, which joins independent live provider modules:

- `providers/games.ts`
- `providers/weather.ts`
- `providers/ballparkFactors.ts`
- `providers/batterAnalytics.ts`
- `providers/pitcherAnalytics.ts`
- `providers/sportsbookOdds.ts`
- `providers/aiScores.ts`

Each provider returns typed live data or an explicit unavailable state with source metadata. UI components consume provider contracts only, so provider implementations can be upgraded without changing page components.

## Pages

- `#dashboard` / default: premium homepage dashboard
- `#games`: today's MLB games card grid
- `#game/<game-id>`: detailed game analysis view for a selected game
- `#integrations`: live provider integration control center

The games page is composed in `src/data/todayGamesData.ts` from the same provider architecture used by the homepage.

## Live Data Plan

See `docs/live-data-plan.md` for the provider-by-provider live data operating plan for MLB, weather, stat, sportsbook, injury, and news feeds.

## Live Odds API

Crown Edge reads sportsbook odds from The Odds API. Create an API key at https://the-odds-api.com/ by choosing **Get API Key** / **Create an account**.

Create a local `.env` file from `.env.example` and set:

```bash
VITE_ODDS_API_KEY=your_the_odds_api_key_here
```

Do not commit `.env`. The app reads `VITE_ODDS_API_KEY` automatically through Vite at startup, so restart the dev server after changing it.

## Scripts

```bash
npm run dev
npm run build
npm run preview
```

## Deployment

- Vercel config: `vercel.json`
- Netlify secondary config: `netlify.toml`
- Production environment variables: `docs/production-environment.md`
- Deployment instructions: `docs/deployment.md`
