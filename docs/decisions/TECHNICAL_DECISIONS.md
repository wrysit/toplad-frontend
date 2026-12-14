# Technical Decisions

## DEC-001 — Active frontend repository
- **Date:** 2026-12-14
- **Decision:** Use `wrysit/toplad-frontend` as the active frontend source of truth.
- **Context:** User confirmed `toplad-next` no longer exists.
- **Consequences:** New frontend work, documentation, and fixes belong here. Keep the separate `toplad-trading-agent` repository unchanged unless explicitly requested.

## DEC-002 — Maintain a project knowledge base
- **Date:** 2026-12-14
- **Decision:** Keep durable project notes under `docs/`.
- **Context:** Preserve successful approaches, mistakes, bugs, project status, architecture, and development history between sessions.
- **Consequences:** Update relevant notes whenever meaningful changes are made.

## DEC-003 — Prefer the tested live-data terminal over the old mock starter shell
- **Date:** 2026-12-14
- **Decision:** Integrate the existing `feature/terminal-live-workspace` implementation as the active app and remove the unused starter ZIP/mock page modules from the deployment tree.
- **Context:** The uploaded ZIP is an older demo shell with seeded mock data and a placeholder local API URL. A later terminal workspace already exists in the same frontend repository, with real provider adapters and a single gateway.
- **Consequences:** Preserve the galaxy intro, route to `/terminal/`, keep mock/paper runtime flags disabled, and use one allow-listed gateway. Old starter code remains in Git history but is no longer shipped as the active app.

## DEC-004 — Live swaps require explicit Phantom approval
- **Date:** 2026-12-14
- **Decision:** Keep order building and execution manual. Every swap needs a fresh Jupiter order, explicit Phantom signature, and Jupiter execution confirmation.
- **Context:** The frontend has no secure server-side private-key custody or automated strategy backend. Manual Phantom signing keeps signing authority with the owner.
- **Consequences:** No unattended signing or automated real-money trading. Wallet seeds/private keys are never requested, transmitted to TopLad or stored by the gateway. This decision does not imply that any swap has been test-broadcast.
