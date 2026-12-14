# TopLad — Trading Intelligence Workspace

TopLad is a mobile-first Solana trading terminal. The root page is the existing galaxy introduction; the workspace is served from `/terminal/`.

## Runtime architecture

- Static frontend: HTML, CSS and vanilla JavaScript in `terminal/`.
- Single serverless API route: `api/gateway.js`. All provider requests from the browser use this one allow-listed server-side gateway.
- Core market and wallet data are fetched directly from fixed public provider APIs through the single server-side gateway. The terminal does not depend on the protected legacy backend for prices, discovery, quotes, charts, risk, research or wallet reads.
- Wallet: Phantom connection is client-side. The terminal reads balances through the gateway's allow-listed read-only Solana RPC adapter, using Helius if `HELIUS_API_KEY` is configured in this frontend project or public Solana RPC otherwise. Swap orders are assembled by Jupiter, signed inside Phantom and relayed to Jupiter only after the user approves.
- The original `toplad-trading-agent` repository, its SSO settings and its Redis records are not modified. The Telegram/Redis feed is an optional legacy-backend connection and may remain unavailable while that backend is SSO-protected.
- Preferences, watchlist and triggered alerts: saved locally with up to 20 rolling snapshots, previous-snapshot restore and JSON export/import.
- Wallet value history and live swap confirmation history: browser-local only. They are separate from settings and do not imply cloud backup.

## No mock or paper data

No mock-data module is loaded. The workspace contains no seeded balances, fake token rows, synthetic candle bars, simulated positions, paper fills or random chart values. Every market value and candle must come from a connected source. When data is missing, the terminal displays `N/A`, `Missing` or an explicit unavailable state. Cached scanner results are labelled and retain the provider timestamp. The workspace uses source-backed polling (major assets every 15–60 seconds, scanner every 30 seconds–2 minutes, wallet every 45 seconds and chart refresh while the Charts tab is open); it does not claim sub-second WebSocket streaming.

## Connected data sources

Core public or existing-backend sources:

- DexScreener: Solana pairs, token prices, liquidity, volumes, swaps and quote snapshots.
- GeckoTerminal: new pools, pool metadata and pool OHLCV candles.
- CoinGecko: BTC, ETH and SOL market snapshot.
- Kraken public spot API: BTC, ETH and SOL historical OHLC.
- RugCheck: token risk reports, authority flags, holder and insider indicators.
- Solana RPC: read-only native balance, SPL and Token-2022 token accounts, and mint-supply requests. Uses Helius when its key is set in this frontend project, otherwise public Solana RPC.
- Telegram/Redis group feed: optional authorised group messages and extracted token addresses, loaded on demand via the legacy backend only. Its default deployment is SSO-protected, so the feed may be unavailable until an owner-approved access path is configured. Core market and wallet data do not depend on it.
- Jupiter Swap API V2: manual order quotes and transaction execution after explicit Phantom signing. Keyless access is available at low rate limits; a private API key raises throughput.

Optional on-demand enrichment (server-side keys):

- Solana Tracker: token detail and lifecycle/risk fields (`SOLANA_TRACKER_KEY`).
- Birdeye: token overview and security checklist (`BIRDEYE_API_KEY`; `BIRDEYE_KEY` is accepted as a legacy alias).
- Cookin: Pump.fun new/pumps/graduated/survivors lists and per-mint holder, bundle, cohort, KOL and signal snapshot (`COOKIN_API_KEY`). Calls are user-triggered only; the free tier has a low request limit.
- Pump.fun Developer API: read-only public user/profile and social information (`PUMP_API_KEY`). It is not the Pump.fun bonding-curve pricing feed. Pump.fun data is displayed within the TopLad application only; it is not exported as a third-party data feed or used to identify people behind wallet addresses. An approved Developer API key is required.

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
| `TOPLAD_BACKEND_URL` | Optional override used only for the Telegram/Redis group-feed integration. Core market and wallet data are fetched directly by the gateway. |
| `JUPITER_API_KEY` | Optional key for higher Jupiter Swap API V2 throughput. Keyless manual `/order` and `/execute` requests are available at low rate limits; no key is exposed to the browser. |
| `HELIUS_API_KEY` | Optional private RPC provider key. Without it the gateway uses the public Solana RPC for read-only wallet requests. |
| `SOLANA_TRACKER_KEY` | Optional on-demand Solana Tracker token enrichment. |
| `BIRDEYE_API_KEY` | Optional on-demand Birdeye overview/security data. |
| `COOKIN_API_KEY` | Optional on-demand Cookin data. |
| `PUMP_API_KEY` | Optional on-demand Pump.fun Developer API profile data. |

No provider secrets are embedded in the app. The frontend Vercel project was found to have no environment variables configured at the time this branch was assembled. Optional provider enrichment therefore reports “Missing key” until you add your own keys privately in Vercel. The Jupiter trade path remains usable on Jupiter’s keyless low-rate tier.

## User-controlled trading safeguards

- Every trade requires a fresh Jupiter order and an explicit Phantom signature.
- The client checks the connected wallet's SOL reserve and verified token balance before requesting a quote. The 0.01 SOL reserve is a minimum guardrail, not a guarantee that all network fees or account-rent costs will be covered.
- Quote freshness is limited locally; the quote is invalidated before signing if too old.
- Slippage is capped at 1.5% in both the browser and server-side gateway.
- Missing or unparseable Jupiter price-impact data rejects the quote; a quote must report impact before the sign button is shown. The configured maximum impact cap is also enforced.
- No unattended signing, automatic trade execution, paper trading or server-side private-key custody exists.
- A transaction is only reported as completed after Jupiter returns a successful execution status.

These controls reduce some operational risks but cannot guarantee that a token is safe, liquid, sellable or profitable. Public token/risk data is incomplete and may be delayed or manipulated.

## Backup and persistence limits

Settings, theme, sounds, refresh controls, watchlist and alert history are saved in this browser. Each subsequent save keeps a rolling local recovery snapshot (up to 20) and supports restore/export/import. Wallet value charts and swap confirmations are also local to this browser. They are not cloud-synchronised; on-chain signatures can be independently checked on Solscan.

## Local development

The terminal is static HTML/CSS/JS with a Vercel API route. Use Vercel's local development tooling to run both. The `/api/gateway` route only calls fixed, allow-listed upstream services and validates its request parameters; it is not an unrestricted URL proxy. The protected legacy backend is used only for the optional Telegram/Redis route.
