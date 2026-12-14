# Project Status

Last updated: 2026-12-14

## Source of truth
- Active frontend repository: `wrysit/toplad-frontend`.
- Active application branch: `main` (terminal workspace merged by PR #6, commit `c7723889b4b48962605619606411f820f99a92c9`).
- `toplad-next` is discontinued. Never use its old domain as an application destination.
- Separate backend repository: `wrysit/toplad-trading-agent`. It remains unchanged and is not the live trading engine.

## Product goal
A clean, usable Solana trading terminal with live market discovery, token research, charts, wallet balances, watchlists, alerts, and user-approved trading. Prioritise reliable core functionality and honest data states before cosmetics or optional enrichments.

## Frontend implementation being integrated
The terminal workspace replaces the earlier mock starter shell:
- Root `index.html` preserves the galaxy introduction and routes to `/terminal/`.
- `terminal/index.html`, `terminal/app.js`, `terminal/live-swap.js`, and `terminal/styles.css` form the mobile-first workspace.
- `api/gateway.js` is the single allow-listed Vercel API function; the frontend uses it for fixed upstream market, chart, risk, research, read-only Solana RPC and Jupiter swap actions.
- `scripts/verify.mjs` and `.github/workflows/toplad-checks.yml` provide source integrity checks.
- Runtime mock data and browser-only paper-trading features are disabled/removed from the active terminal.

### Verified source features
- Live BTC/ETH/SOL spot snapshot (CoinGecko).
- Solana new-pool/token discovery and pair metrics (GeckoTerminal/DexScreener).
- Token risk report (RugCheck), metadata research, source links.
- Real OHLCV charts from GeckoTerminal for pools and Kraken for major assets; EMA overlays.
- Read-only Phantom wallet connection, native SOL and SPL/Token-2022 balances through the gateway (public Solana RPC; optional Helius).
- Watchlist, alerts, local preferences and local recovery snapshots.
- Manual Jupiter Swap API V2 order/execute flow with explicit Phantom signing/approval, quote freshness expiry, wallet SOL reserve and sell-balance checks.
- Optional enrichments clearly show missing keys or disabled status.
- GitHub Actions static verification passed on the merged `main` commit (`c7723889b4b48962605619606411f820f99a92c9`).
- Vercel production deployment for that exact commit reports `READY`.

## Important limits — do not overstate
- This is a manual, user-approved wallet trading terminal, **not** an autonomous Grok Core.
- The eight agents, autonomous trade selection, automatic stop-loss/TP management, central Python service, SQLite trade ledger, stages, daily loss engine, automatic vault sweeps, Telegram owner command control and the 20 break tests are not implemented in this frontend workspace.
- Market discovery scores and the RugCheck report are research signals, not a complete 14-check GUARD audit or proof a token is safe.
- Quotes are estimates. Liquidity, slippage, transfer taxes, transaction landing, and sellability can differ from displayed data.
- Manual swap guardrails enforce a maximum 1.5% slippage in both browser and gateway; missing/unusable reported price-impact data blocks the sign flow. The 0.01 SOL reserve is a minimum, not a guarantee of all future fees/rent.
- Wallet snapshots, settings, watchlist, alerts and swap history are local to the browser/device; they are not cloud-synchronised.
- The Jupiter keyless tier is rate-limited. Optional Solana Tracker, Birdeye, Cookin, Pump.fun profile and Helius enrichments require private environment variables in the frontend Vercel project.
- Telegram/Redis group feed is optional and can be unavailable because it depends on the protected legacy backend.
- Vercel's existing SSO protection has not been weakened. A READY deployment alone does not establish a successful authenticated browser test.
- No wallet has been connected in this work, no live transaction has been signed or broadcast, and no funds have been moved.

## Separate backend status
The README and source in `wrysit/toplad-trading-agent` describe a research/paper-trading app: public market data, candidate scanner, browser-local simulated portfolio, Telegram test notifications, optional AI paper advisers. It explicitly has no wallet connection or real-money order execution. Preserve this repo and its data; the new frontend does not modify it.

## Unmerged backend prototype audit
Read-only inspection found two unmerged branches in `wrysit/toplad-trading-agent`:
- `feature/real-money-mode` contains a browser-side auto-buy/auto-sell prototype. The toggle, daily spend cap, cooldowns and history are held in localStorage; the branch README still describes the project as paper-only and says it has no wallet connection/order execution. A browser-local cap is not an enforceable account-level risk limit and can be reset or bypassed. It is not integrated.
- `feature/phantom-approval-queue-gbp1` contains a manual candidate-to-Phantom approval queue with a very small per-buy budget, but it expects extra quote/FX endpoints that are not part of the current deployed backend API. It is not integrated.

Neither branch was merged or modified. The current frontend's manual Phantom/Jupiter flow remains the only live execution path. Any future autonomous live trading needs server-side authoritative caps, durable state, independently verified stop/exit handling, idempotent execution, recovery and a kill switch before use.

## Immediate next tasks
1. Open `/terminal/` through an authenticated Vercel session and complete the browser smoke test; SSO protection remains enabled.
2. Exercise snapshot, scanner, risk, research, charts, read-only wallet and UI persistence in the live browser.
3. Connect Phantom using a small test wallet; inspect Jupiter quote and Phantom transaction details before signing anything.
4. Test wallet/account switching, failed/expired quotes, insufficient SOL, insufficient token balance, transaction failure, and RPC/provider outages.
5. Decide whether the app remains manual-only or whether a separate, rigorously tested automated backend is in scope.
6. Only after this: implement autonomous Grok Core, stops/exits, risk engine and persistent audit ledger if explicitly required.

## Source documents
- `GROK_CORE_SPEC.md`
- `GROK_CORE_EVIDENCE.md`
- `GROK_CORE_ROADMAP.md`
