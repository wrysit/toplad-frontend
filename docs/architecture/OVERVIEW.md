# Architecture Overview

## Active application layout

TopLad is a mobile-first static trading terminal with one Vercel serverless API gateway.

- `index.html`: cinematic galaxy intro, routes to `/terminal/`.
- `terminal/index.html`: workspace layout and page containers.
- `terminal/app.js`: navigation, market snapshot, scanner, research, chart rendering, source status, wallet portfolio, alerts, watchlist, settings and local backups.
- `terminal/live-swap.js`: Phantom connection and explicit user-approved Jupiter Swap API V2 order/sign/execute flow.
- `terminal/styles.css`: desktop and mobile workspace styling, including safe-area handling.
- `js/config.js`: shared runtime config; mock/paper flags remain false.
- `js/intro.js` and `css/toplad-intro.css`: galaxy introduction.
- `api/gateway.js`: only Vercel function. It routes a fixed allow-list of upstream calls; it is not an arbitrary URL proxy.
- `scripts/verify.mjs`: static integrity checks run by GitHub Actions.

## Data paths
- CoinGecko: BTC/ETH/SOL spot snapshots.
- GeckoTerminal and DexScreener: Solana new pools, token pairs, market metrics, quotes and pair prices.
- RugCheck: token risk report and authority/holder indicators.
- GeckoTerminal: Solana pool OHLCV.
- Kraken: BTC/ETH/SOL historical OHLC.
- Solana RPC (Helius if configured, otherwise public RPC): read-only wallet balance, token-account and mint-supply queries.
- Jupiter Swap API V2: obtains a fresh order; the user signs in Phantom; the signed transaction and order request ID are relayed to Jupiter for managed execution.
- Optional legacy backend: Telegram/Redis group feed only; not required for the core market/wallet flows.

## Wallet trust boundary
- The browser connects to Phantom and receives the wallet public address.
- Read-only account data is requested through limited Solana RPC methods.
- TopLad does not receive a seed phrase or private key and has no server-side wallet signer.
- Each swap requires the user to inspect/approve a transaction in Phantom.
- Quotes expire locally before signing; buy flow checks the remaining SOL reserve; sell flow checks token balance.
- The code does not automate exits, install on-chain stop-loss orders, or run an autonomous strategy.

## Persistence
Settings, recovery snapshots, watchlists, alert events, wallet valuation snapshots and swap history are stored in browser local storage. They are not shared across browsers or devices and can be lost if browser data is cleared.

## Explicitly not part of the current terminal
The eight-agent Grok Core, Python service, SQLite core queue/ledger, autonomous SNIPER/BANKER, daily vault transfers, automatic risk/stage engine and Telegram owner control remain specification/roadmap only. Do not imply these components run just because their design is documented.

## Operational constraints
- Keep exactly one Vercel function in `api/` to respect the project architecture and function budget.
- Only add fixed, validated actions to `api/gateway.js`; never proxy an arbitrary caller-supplied URL.
- Never embed provider secrets in browser code or Git. Configure optional provider keys only as private Vercel environment variables.
- Missing or stale data must remain visibly unavailable/stale, never be filled with mock values.
