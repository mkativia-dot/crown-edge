# Crown Edge Production Environment

## Required Environment Variables

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `VITE_ODDS_API_KEY` | Optional for app load, required for live sportsbook odds | Vercel/Netlify production environment | Connects Crown Edge to The Odds API for MLB moneylines, run lines, totals, and player prop markets. |

## Security Notes

- Do not commit `.env`, `.env.local`, `.env.production`, or real API keys.
- `.gitignore` already excludes `.env` and `.env.*` while keeping `.env.example`.
- Configure production values only in the hosting provider dashboard or CLI secret manager.
- Vite exposes variables prefixed with `VITE_` to the browser bundle. Treat `VITE_ODDS_API_KEY` as a browser-visible key and use provider restrictions/quotas where available.
- For a fully private sportsbook key, move odds requests behind a serverless API proxy before using a high-value production key.

## Vercel Setup

1. Open the Vercel project settings.
2. Go to **Settings > Environment Variables**.
3. Add `VITE_ODDS_API_KEY`.
4. Select the environments that should receive it: **Production**, **Preview**, and/or **Development**.
5. Redeploy after adding or changing the value.

## Netlify Setup

1. Open the Netlify site dashboard.
2. Go to **Site configuration > Environment variables**.
3. Add `VITE_ODDS_API_KEY`.
4. Redeploy after adding or changing the value.

## Local Production Build

Create a local `.env` file only for local testing:

```bash
VITE_ODDS_API_KEY=your_the_odds_api_key_here
```

Then build:

```bash
./node_modules/.bin/tsc --noEmit
./node_modules/.bin/vite build
```
