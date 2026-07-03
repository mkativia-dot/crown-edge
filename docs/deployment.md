# Crown Edge Deployment Instructions

## Production Target

- Framework: Vite
- Build command: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/vite build`
- Output directory: `dist`
- Primary host: Vercel
- Secondary host: Netlify

## Vercel Deployment

1. Import the Crown Edge repository into Vercel.
2. Set the root directory to the project folder containing `package.json`.
3. Vercel should detect Vite automatically. The included `vercel.json` pins:
   - Build command
   - Output directory
   - SPA rewrite to `index.html`
   - Static asset cache headers
   - Basic security headers
4. Add production environment variables from `docs/production-environment.md`.
5. Deploy.

Expected production URL format:

```text
https://<vercel-project-name>.vercel.app/
```

## Vercel CLI Deployment

```bash
vercel
vercel --prod
```

Use the Vercel prompts to link the project. Add environment variables with:

```bash
vercel env add VITE_ODDS_API_KEY production
```

## Netlify Secondary Deployment

1. Import the repository into Netlify.
2. Use the included `netlify.toml`.
3. Confirm:
   - Build command: `./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/vite build`
   - Publish directory: `dist`
4. Add environment variables from `docs/production-environment.md`.
5. Deploy.

Expected production URL format:

```text
https://<netlify-site-name>.netlify.app/
```

## Post-Deployment QA Checklist

- Application loads at the public HTTPS URL.
- Dashboard renders without blank states.
- Today's Games page loads the active slate.
- Schedule provider returns live MLB schedule data.
- Weather provider returns stadium weather or clear unavailable states.
- Odds provider returns live odds when `VITE_ODDS_API_KEY` is configured, or clear unavailable states when it is not.
- Research Dashboard loads player cards when confirmed starters are available.
- Today, Tomorrow, and custom date selection work.
- Mobile viewport has no horizontal overflow.
- Desktop viewport has no horizontal overflow.
- Browser console has no uncaught errors.

## Routing Notes

Crown Edge currently uses hash routes such as `/#games` and `/#research`, which work on static hosts by default. The deployment configs still include SPA rewrites so future non-hash routes can load correctly after refresh.

## Caching Notes

- Hashed assets under `/assets/*` are cached for one year with `immutable`.
- `favicon.svg` is cached for one day.
- `index.html` is not assigned a long cache header so new deployments can update quickly.
