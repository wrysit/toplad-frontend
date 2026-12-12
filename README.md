# TopLad — Trading Intelligence Workspace

TopLad is a mobile-first Solana trading terminal. The root page is the existing galaxy introduction; the workspace is served from `/terminal/`.

## Runtime architecture

- Static frontend: HTML, CSS and vanilla JavaScript in `terminal/`.
- Single serverless API route: `api/gateway.js`. All backend data requests and optional provider requests use this one allow-listed gateway.
- Existing trading backend: server-side reads are proxied to the stable `toplad-trading-agent-964p` deployment. This frontend branch does not modify the original backend repository or its Redis records.
- Wallet: Phantom connection is client-side. The terminal reads balances via the backend's read-only Solana RPC proxy. Swap orders are assembled by Jupiter, signed inside Phantom and relayed to Jupiter only after the user approves.
- Preferences, watchlist and triggered alerts: saved locally with up to 20 rolling snapshots, previous-snapshot restore and JSON export/import.
- Wallet value history and live swap confirmation history: browser-local only. They are separate from settings and do not imply cloud backup.

## No mock or paper data

No mock-data module is loaded. The workspace contains no seeded balances, fake token rows, synthetic candle bars, simulated positions, paper fills or random chart values. Every market value and candle must come from a connected source. When data is missing, the terminal displays `N/A`, `Missing` or an explicit unavailable state. Cached scanner results are labelled and retain the provider timestamp.

## Connected data sources

Core public or existing-backend sources:

- DexScreener: Solana pairs, token prices, liquidity, volumes, swaps and quote snapshots.
- GeckoTerminal: new pools, pool metadata and pool OHLCV candles.
- CoinGecko: BTC, ETH and SOL market snapshot.
- Kraken public spot API: BTC, ETH and SOL historical OHLC.
- RugCheck: token risk reports, authority flags, holder and insider indicators.
- Existing backend Solana RPC: read-only balance, SPL token account, Token-2022 account and mint-supply requests; uses Helius when configured and a public Solana RPC fallback otherwise.
- Existing Telegram/Redis group feed: recent authorised group messages and extracted token addresses, loaded on demand when the backend bot/storage are configured.
- Jupiter Swap API V2: manual order quotes and transaction execution after explicit Phantom signing. A private Jupiter API key is required.

Optional on-demand enrichment (server-side keys):

- Solana Tracker: token detail and lifecycle/risk fields (`SOLANA_TRACKER_KEY`).
- Birdeye: token overview and security checklist (`BIRDEYE_API_KEY`; `BIRDEYE_KEY` is accepted as a legacy alias).
- Cookin: Pump.fun new/pumps/graduated/agents lists and per-mint holder, bundle, cohort, KOL and signal snapshot (`COOKIN_API_KEY`). Calls are user-triggered only; the free tier has a low request limit.
- Pump.fun Developer API: read-only public user/profile and social information (`PUMP_API_KEY`). This is not the Pump.fun bonding-curve pricing feed.

Additional source documentation is linked in Settings, but the following sources remain disabled until a tested integration and cost/credential decision exist:

- Shrine Data API: public data streams are available; the terminal does not currently maintain a Shrine stream.
- Bitquery: GraphQL trade/stream access requires credentials and a quota review.
- MemecoinAPI: paid-per-call access; TopLad makes no requests or charges.
- Scanner.net: bundle/funding scans can consume credits; TopLad makes no scans or charges.

Provider statuses in the workspace distinguish connected/public, proxied, missing key, available-but-disabled, metered-but-disabled and not integrated. A docs link is not shown as evidence that a provider is live.

## Vercel function budget

This frontend project contains one Vercel function: `api/gateway.js`. All provider adapters share that route. The project therefore remains well below the Hobby deployment ceiling of 12 functions. Do not add standalone `api/*.js` files for each provider; add allow-listed actions to the gateway instead.

## Environment variables

Set private variables in the **TopLad frontend Vercel project**, never in browser code or committed source:

| Variable | Purpose |
|---|---|
| `TOPLAD_BACKEND_URL` | Optional override of the stable backend URL. Default is the current `toplad-trading-agent-964p` deployment. |
| `JUPITER_API_KEY` | Required for Jupiter Swap API V2 `/order` and `/execute`. Without it the trade quote button is disabled and the gateway returns an explicit missing-key response. |
| `SOLANA_TRACKER_KEY` | Optional on-demand Solana Tracker token enrichment. |
| `BIRDEYE_API_KEY` | Optional on-demand Birdeye overview/security data. |
| `COOKIN_API_KEY` | Optional on-demand Cookin data. |
| `PUMP_API_KEY` | Optional on-demand Pump.fun Developer API profile data. |

No provider secrets are embedded in the app. The frontend Vercel project was found to have no environment variables configured at the time this branch was assembled. The previous backend's Jupiter key variable was present but empty; it could not be reused.

## User-controlled trading safeguards

- Every trade requires a fresh Jupiter order and an explicit Phantom signature.
- The client checks the connected wallet's SOL reserve and verified token balance before requesting a quote.
- Quote freshness is limited locally; the quote is invalidated before signing if too old.
- The user's Settings slippage and maximum reported price impact limits are passed through and checked.
- No unattended signing, automatic trade execution, paper trading or server-side private-key custody exists.
- A transaction is only reported as completed after Jupiter returns a successful execution status.

These controls reduce some operational risks but cannot guarantee that a token is safe, liquid, sellable or profitable. Public token/risk data is incomplete and may be delayed or manipulated.

## Backup and persistence limits

Settings, theme, sounds, refresh controls, watchlist and alert history are saved in this browser. Each subsequent save keeps a rolling local recovery snapshot (up to 20) and supports restore/export/import. Wallet value charts and swap confirmations are also local to this browser. They are not cloud-synchronised; on-chain signatures can be independently checked on Solscan.

## Local development

The terminal is static HTML/CSS/JS with a Vercel API route. Use Vercel's local development tooling to run both. The `/api/gateway` route only calls fixed, allow-listed upstream services and validates its request parameters; it is not an unrestricted URL proxy.
