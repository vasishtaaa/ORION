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
- UPSTOX_CLIENT_ID, UPSTOX_CLIENT_SECRET and UPSTOX_REDIRECT_URI enable optional quote access. Register the exact HTTPS production origin followed by /api/upstox/callback. An encrypted HttpOnly cookie lasts one hour. Disconnect removes the browser session. Broker revocation is separate. No order endpoint is connected.
- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY configure browser authentication. Use only the Supabase publishable key. Register the production /terminal redirect, passkey relying party, email links, Google OAuth and TOTP with Supabase. Users can back up and restore selected appearance, chart layers, watchlist and comparison settings. Guest backups work through local JSON files. Supabase users can also manage registered passkeys and verify the current session. Browser-local notes, alerts and trades are shared by anyone using that browser profile and remain after sign-out.
- GEMINI_API_KEY and optional GEMINI_MODEL enable topic matching for verified signed-in users who choose Gemini. The assistant passes the question and prior categories only. Rate limits are per server instance. English, Hindi and Telugu answers use the tracked datasets. Optional statement checks compare local CSV, TSV or TXT files against the selected company’s reported quarter rows and never transmit or save the file. Dictation may use a browser speech provider.
- Search includes BSE active equities and NSE main and SME lists. Run `npm run listings` to regenerate the dated fallback. The server checks all three feeds after six hours and retains the previous complete snapshot on failure. Listings are distinct from daily charts. Upstox supplies NSE indices, ETFs and derivatives. The wire checks publisher RSS while open. Run `npm run research` for company reports, NSE events and RBI releases.
- The intraday paper ticket uses Upstox V3 streamed prices. It requires a fresh trade within 15 seconds, an authenticated normal session, a matching rechecked price, an order cap, device locks and explicit confirmation. It tracks one instrument per IST day separately from the daily-close book. The historical playground keeps only in-memory simulations. None of these paths sends a broker order.

## Safety boundaries

The browser stores the rehearsal ledger. Server validation checks the close, session and risk limits using the client’s submitted totals. This is an educational check. It cannot authorize a real transaction. Fees are user estimates, leverage is unavailable and stop and target levels only prompt manual review. Alerts require the workspace to be open. No trading data or sign-in responses are cached by the offline worker.

## Verification

After building, run `npm run start -- -H 127.0.0.1 -p 4173` and, in a second terminal, `python tests/responsive_smoke.py` with Playwright installed. Run `node tests/provider_safety.mjs` against the local server to check paper validation and unauthenticated API behavior. Run `node tests/chart_studies.mjs` with Node 24 and `python tests/workspace_interactions.py` with Playwright. Set ORION_CHROME_CHANNEL to chrome to use a local Chrome installation. The GitHub responsive workflow also runs browser, optical and scroll checks.
