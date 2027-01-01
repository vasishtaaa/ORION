# ORION

ORION is a dark, Next.js workspace for Indian equity research and **local paper trading only**. A skippable line drawing introduces the Mumbai skyline illustration once per tab. Reduced motion and low bandwidth skip the intro. The public homepage includes a scrolling overview, data sources and FAQ. The terminal, Discover, portfolio, news and assistant are inside.

## Run

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Run `npm run lint` and `npm run build` before pushing. Vercel deploys main to https://orion-three-beta.vercel.app using its Next.js runtime.

## Data and limits

The bundle reads `public/market.json`. Check each symbol’s trading date before using it. Prices are unadjusted daily BSE history from Alpha Vantage. Headlines link to Business Standard and The Economic Times. Cached prices are never streaming quotes. The initial snapshot covers twelve stocks and 100 trading days each. Corporate actions can affect returns.

For updates set ALPHA_VANTAGE_API_KEY in an ignored local .env and run `npm run refresh` before rebuilding. Allow one daily request per instrument. Without a key the refresh updates headlines and retains history. Verify data rights and provider quotas before redistributing feeds. Never include keys in the export.

Paper orders use browser storage, do not execute with a broker and do not represent account balances. Data is specific to a browser profile. Clearing site storage removes local history. Keep legacy engine.py, simulation utilities and voice scripts separate from the Next.js application.

## Production integration

GitHub main deploys to the ORION project on Vercel. Use the Next.js runtime. Set provider configuration in the correct Vercel environment and redeploy. Never paste secrets into source, issue reports or build logs.

- ALPHA_VANTAGE_API_KEY enables a server-side daily check on demand after 18:00 IST on weekdays. The server caches a complete batch or falls back to the bundled history. Verify the displayed dates. Server instances may make concurrent provider requests.
- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY configure browser authentication. Guest access is disabled: workspace routes, `/playground`, and `POST /api/paper` require a verified ORION account. Use only the Supabase publishable key. Register the production /terminal redirect, passkey relying party, email links, Google OAuth and TOTP with Supabase. Users can back up and restore selected appearance, chart layers, watchlist and comparison settings. Supabase users can also manage registered passkeys and verify the current session. Browser-local notes, alerts and trades are shared by anyone using that browser profile and remain after sign-out.
- Optional read-only live bridge (`scripts/live_bridge.mjs`): supports **Angel One SmartAPI** and **Fyers API v3** (personal use only, zero broker orders, zero Upstox, zero scraping) broadcasting >=1s throttled ticks over Supabase Realtime to `orion-live:<ORION_OWNER_USER_ID>`. Run locally during market hours via `node --env-file=.env scripts/live_bridge.mjs`. When disconnected or stale, ORION stays on dated BSE closes.
- GEMINI_API_KEY and optional GEMINI_MODEL enable topic matching for verified signed-in users who choose Gemini. The assistant passes the question and prior categories only. Rate limits are per server instance. English, Hindi and Telugu answers use the tracked datasets. Optional statement checks compare local CSV, TSV or TXT files against the selected company’s reported quarter rows and never transmit or save the file. Dictation may use a browser speech provider.
- Search includes BSE active equities and NSE main and SME lists. Run `npm run listings` to regenerate the dated fallback. The server checks all three feeds after six hours and retains the previous complete snapshot on failure. Listings are distinct from daily charts. The wire checks publisher RSS while open. Run `npm run research` for company reports, NSE events and RBI releases.
- `/playground` runs an in-memory historical replay using cached daily BSE closes, with an optional starting budget and an illustrative fee percentage estimate. Simulated trades never write to browser storage or the paper ledger.
- `/api/sessions` reports fresh NSE Capital Market session status only; BSE session status is unknown.

## Safety boundaries

The browser stores the rehearsal ledger. Server validation checks the close, session and risk limits using the client’s submitted totals. This is an educational check. It cannot authorize a real transaction. Fees are user estimates, leverage is unavailable and stop and target levels only prompt manual review. Alerts require the workspace to be open. No trading data or sign-in responses are cached by the offline worker.

## Verification

After building, run `npm run start -- -H 127.0.0.1 -p 4173` and, in a second terminal, `python tests/responsive_smoke.py` with Playwright installed. Run `node tests/provider_safety.mjs` against the local server to check paper validation and unauthenticated API behavior. Run `node tests/chart_studies.mjs` with Node 24 and `python tests/workspace_interactions.py` with Playwright. Set ORION_CHROME_CHANNEL to chrome to use a local Chrome installation. The GitHub responsive workflow also runs browser, optical and scroll checks.
