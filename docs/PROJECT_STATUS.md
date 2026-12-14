# Project Status

Last updated: 2026-12-14

## Source of truth
- Repository: `wrysit/toplad-frontend`
- Branch: `main`
- Active project: TopLad Frontend
- Discontinued: `toplad-next` no longer exists. Do not refer to it as the active repository or deployment.
- Separate backend: `wrysit/toplad-trading-agent`; do not modify it unless explicitly requested.

## Current product direction
The user supplied a detailed Grok Core concept/specification for a private, 24/7 Solana trading system with one central Python core and eight specialised agents. The frontend should ultimately make this system observable and controllable without pretending that planned backend capabilities already exist.

See:
- [Grok Core specification](GROK_CORE_SPEC.md)
- [Reported metrics and evidence notes](GROK_CORE_EVIDENCE.md)
- [Implementation roadmap and task register](GROK_CORE_ROADMAP.md)

## Source intake — 2026-12-14
Inspected the user-provided written specification, seven screenshots, and a 16.95-second screen recording. The recording shows a dark dashboard concept with a central core/agent visual, agent identities, activity/status matrix, candidate/event feed, and performance panels.

The source proposes:
- One Python service on Ubuntu (2 vCPU, 4 GB), SQLite core queue/ledger, restart after crash.
- Eight agents: SCOUT, GUARD, WHALE, PULSE, SKEPTIC, SNIPER, BANKER, BOSS.
- A 0.30/0.25/0.25/0.10/0.10 conviction formula and 0.78 review threshold.
- Three balance stages, strict risk limits, ARMED/CAREFUL/STAND DOWN modes, a kill switch, Telegram control, and a destination-only profit vault.
- 20 break tests before live trading.

Reported figures include $100 to $78,521 over 30 days, 104,862 scanned, 1,377 fills (941 green / 436 red), 100,956 GUARD kills, about 9-minute average hold, $15,684 shown in the vault, and −11.8% maximum drawdown. These are source claims, not independently verified results. The arithmetic and unresolved reconciliation are documented in GROK_CORE_EVIDENCE.md.

## Existing repository inspection finding
The current `index.html` previously inspected is an intro/landing page and contains a destination pointing to `https://toplad-next.vercel.app`. This is stale because `toplad-next` has been discontinued. Treat it as a known integration/deployment mismatch. Do not guess a replacement URL.

## Current implementation status
- Grok Core source documentation: recorded in this repository.
- Grok Core backend: not verified as implemented.
- Eight agents: not verified as implemented.
- Live Solana data and trading: not verified.
- Burner wallet, vault, Telegram control, risk enforcement, and 20 break tests: not verified.
- Frontend dashboard: visual direction captured; actual integration still requires repository audit.

## Next steps
1. Audit the full current frontend tree and existing UI/API/state code.
2. Confirm intended current deployment destination before changing stale intro URL.
3. Map existing screens to the Grok Core dashboard requirements.
4. Agree backend/frontend boundaries and inspect the separate backend only when authorised.
5. Build read-only observability before paper execution.
6. Keep all live trading disabled until the full break-test and owner confirmation protocol is implemented and verified.
