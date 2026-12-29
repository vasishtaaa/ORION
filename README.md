# ORION

ORION is a dark, static Next.js workspace for Indian equity research and **local paper trading only**. The cinematic homepage contains a single entrance. The terminal, Discover, portfolio, news and assistant are inside.

## Run

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. For a static release run `npm run lint` and `npm run build`. Serve `out/` with clean URLs. On GitHub Pages set `NEXT_PUBLIC_BASE_PATH=/ORION` at build time. Leave it empty at a domain root.

## Data and limits

The bundle reads `public/market.json`. Check each symbol’s trading date before using it. Prices are unadjusted daily BSE history from Alpha Vantage. Headlines link to Business Standard and The Economic Times. Cached prices are never streaming quotes. The initial snapshot covers twelve stocks and 100 trading days each. Corporate actions can affect returns.

For updates set ALPHA_VANTAGE_API_KEY in an ignored local .env and run `npm run refresh` before rebuilding. Allow one daily request per instrument. Without a key the refresh updates headlines and retains history. Verify data rights and provider quotas before redistributing feeds. Never include keys in the export.

Paper orders use browser storage, do not execute with a broker and do not represent account balances. Data is specific to a browser profile. Clearing site storage removes local history. Keep legacy engine.py, simulation utilities and voice scripts separate from this export.

## Verification

After building, run `python tests/serve_static.py` and, in a second terminal, `python tests/responsive_smoke.py` with Playwright installed. The GitHub responsive workflow also runs browser, optical and scroll checks.
