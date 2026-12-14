# Bug Log

Track reproducible defects with date, symptoms, root cause, fix, and verification.

## Resolved
### BUG-001 — Stale intro destination
- **Recorded:** 2026-12-14
- **File:** `index.html`
- **Symptom:** Intro page previously pointed to `https://toplad-next.vercel.app`.
- **Cause:** The old project URL remained in the starter page after `toplad-next` was discontinued.
- **Fix:** The active intro now routes to the same-repository relative path `/terminal/`.
- **Verification:** Static verification checks that `js/intro.js` does not contain the old destination and that the workspace route exists.

### LIMIT-004 — Live swap browser and on-chain verification
- **Recorded:** 2026-12-14
- **Files:** `terminal/live-swap.js`, `api/gateway.js`
- **Status:** Static guardrails improved; live browser and test-wallet verification pending.
- **Details:** Browser and gateway now hard-cap Jupiter slippage at 1.5%, and missing/unusable price-impact data rejects the quote. The app still needs authenticated browser testing, wallet/provider compatibility testing, and a tiny owner-controlled test transaction before any confidence in the end-to-end swap experience.

## Known limitations / validation required
### LIMIT-001 — Manual swap path is not an automated risk engine
- **Recorded:** 2026-12-14
- **Files:** `terminal/live-swap.js`, `api/gateway.js`
- **Status:** Scope limitation, not a completed defect fix.
- **Details:** Swaps require explicit Phantom approval. The current app does not install automatic stop-loss/TP orders or monitor/close positions autonomously. Do not suggest the full Grok Core rules are active.

### LIMIT-002 — Browser-local state is not cloud persistence
- **Recorded:** 2026-12-14
- **Files:** `terminal/app.js`
- **Status:** Known limitation.
- **Details:** Settings, watchlist, alerts, valuation snapshots and swap history are local to the browser. They are not shared across devices and may be lost when browser storage is cleared.

### LIMIT-003 — Authenticated browser smoke test still required
- **Recorded:** 2026-12-14
- **Status:** Pending.
- **Details:** Vercel's existing SSO protection remains enabled. GitHub static checks do not prove the live UI works in an authenticated browser session.

