# Project Status

Last updated: 2026-12-14

## Source of truth
- Active frontend repository: `wrysit/toplad-frontend`, branch `main`.
- `toplad-next` is discontinued. Do not use it as the active application or destination.
- Separate backend/legacy app repository: `wrysit/toplad-trading-agent`. It has been inspected for integration planning; preserve its current working behaviour and do not casually restructure it.

## Product goal
Deliver a clean, genuinely usable Solana trading application. Prioritise working navigation, accurate live market data, clear token research, reliable portfolio/position tracking, robust paper execution, secure wallet connection/signing, and auditable risk controls. Cosmetics and optional add-ons come later.

Real-money execution must remain disabled until transaction signing, quote validation, simulation, slippage/priority-fee handling, position reconciliation, stop/exit reliability, kill switch, key custody, and failure recovery are independently verified. Never describe an unimplemented feature as working.

## Initial implementation audit — 2026-12-14
### Frontend repository
The recursive `main` tree contains README.md, index.html, css/themes.css, css/toplad-intro.css, js/config.js, js/intro.js, the docs folder, and `toplad-frontend.zip`. The README describes a larger modular UI (api.js, state.js, app.js, page modules, etc.), but those modules are not present as expanded source files in the repository tree. The ZIP archive is the missing source artifact and must be inspected/extracted before modifying the app implementation.

The current index.html is a cinematic intro only. It links to `toplad-next.vercel.app`, which is stale and must not be used. Confirm or derive the correct destination from the extracted source and current Vercel project before changing it.

The Vercel `toplad-frontend` project has a latest READY production deployment and aliases including `toplad-frontend.vercel.app`. Project settings report SSO protection enabled for non-custom domains, so an unauthenticated visitor may see a protection page. This is not proof that the app itself works end-to-end.

### Separate backend repository
The `wrysit/toplad-trading-agent` README describes the project as market research and paper trading only. It documents:
- Read-only BTC/ETH/SOL snapshot data and Solana token discovery using public market-data providers.
- Basic screening heuristics, not a full security audit.
- Browser-local simulated portfolio and paper trade history.
- Telegram test notifications and optional AI paper-position advisers.
- No wallet connection, private-key handling, or live order execution.

The backend code therefore cannot currently be treated as a live trading engine or as implementation of the full eight-agent Grok Core specification. Its existing paper trading and market research are useful foundations, but they need a careful audit and integration plan.

## Current verified status
- Documentation/specification and roadmap: present in this repository.
- Full frontend source: present only as a ZIP archive; not yet expanded/audited.
- Current frontend entry point: intro/redirect only.
- Separate backend: read-only market research and paper trading according to its README; live trading absent.
- Grok Core eight-agent orchestration: not verified as implemented.
- Secure live wallet execution: not implemented in the inspected backend README.
- Current Vercel deployment: READY; SSO protection is enabled on non-custom domains.

## Immediate next tasks
1. Obtain and inspect `toplad-frontend.zip`; extract the actual UI source into the active repository without losing the design the user likes.
2. Audit all current backend routes, state/persistence, external providers, Telegram flows, and Vercel environment configuration before changing them.
3. Fix the stale intro destination based on the extracted app and verified deployment route.
4. Connect frontend screens to verified backend endpoints; label unavailable/stale data honestly.
5. Replace browser-only portfolio state with durable server-side persistence before relying on it across devices or sessions.
6. Add paper execution and deterministic risk tests first.
7. Design a non-custodial wallet-signing path for any later live execution; never ask the user to paste a seed phrase or private key into chat.
8. Keep real-money trading disabled until all critical safety and recovery tests pass and the owner explicitly authorises the final go-live flow.

## Source documents
- `GROK_CORE_SPEC.md`
- `GROK_CORE_EVIDENCE.md`
- `GROK_CORE_ROADMAP.md`
