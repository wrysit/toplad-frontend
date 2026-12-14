# Grok Core — Implementation Roadmap and Task Register

Status: **planning only; tasks are not complete until verified**  
Parent specification: [GROK_CORE_SPEC.md](GROK_CORE_SPEC.md)  
Evidence notes: [GROK_CORE_EVIDENCE.md](GROK_CORE_EVIDENCE.md)

## Guiding order

Build observability and deterministic safety before trading capability. Start with read-only data collection, then paper trading, then break testing. Do not create/fund a live wallet or enable live orders as part of frontend work. Live execution requires a separate explicit owner-approved implementation and go-live protocol.

## Phase 0 — Audit the current TopLad frontend

- [ ] Inspect full repository tree and identify the actual app entry point.
- [ ] Inspect all current page modules, API layer, state layer, settings, and deployment configuration.
- [ ] Identify whether the current frontend is connected to any backend; document verified endpoints and auth.
- [ ] Remove/replace stale references to the discontinued `toplad-next` only after confirming the intended destination.
- [ ] Confirm which UI is real, which is mock/demo, and which is non-functional.
- [ ] Preserve the existing working visual design and mobile layout.

## Phase 1 — Convert the source into an executable design

- [ ] Define SQLite schema for candidate queue, agent decisions, score components, orders, fills, positions, risk events, modes, stages, vault transfers, Telegram events, and audit log.
- [ ] Define stable candidate identity (mint, pool, chain, discovery time) and deduplication.
- [ ] Define agent message envelope, lifecycle, timeout, retry, and idempotency rules.
- [ ] Define every score component's units, normalisation, source, and freshness.
- [ ] Define the exact 14 GUARD checks, provider sources, thresholds, and evidence stored per check.
- [ ] Define what qualifies as “fresh liquidity”, “5-minute flow”, “1-hour average”, “bundled launch”, “copycat”, and “funding linked to a past rug”.
- [ ] Define SKEPTIC objection schema and evidence required to close an objection.
- [ ] Define the precise stage boundary and balance methodology.
- [ ] Define BANKER partial-sale arithmetic and trailing-stop formula.
- [ ] Define daily net-profit calculation, fee treatment, and vault-transfer failure handling.
- [ ] Define SOL market-mode feed, time window, price source, and recovery criteria.
- [ ] Define restart recovery for open orders, partial fills, open positions, and stale RPC state.

## Phase 2 — Core service and persistence

- [ ] Create Python service skeleton and configuration validation.
- [ ] Create SQLite migrations and durable event/decision ledger.
- [ ] Implement central queue; enforce that agents communicate only through core.
- [ ] Add structured logs with correlation IDs and timestamps.
- [ ] Add service restart policy and startup reconciliation.
- [ ] Add health checks, feed freshness checks, and alerting.
- [ ] Ensure secrets are never written to logs or committed.
- [ ] Add database backup and restore procedure.

## Phase 3 — Read-only agents

- [ ] SCOUT: ingest new pools, calculate flow/liquidity signals, enforce queue cap 120.
- [ ] GUARD: implement all 14 checks as deterministic, evidence-bearing checks.
- [ ] WHALE: maintain 60-wallet ranking from 30-day realised PnL and detect 3-wallet clusters in 10 minutes.
- [ ] PULSE: compute 0–1 attention score with account-age and spam filters.
- [ ] SKEPTIC: generate up to five structured objections and require evidence to close each.
- [ ] BOSS: report from persisted records only; show unknown where data is missing.
- [ ] Verify no read-only agent has access to signing keys or order-submission functions.

## Phase 4 — Scoring, stages, and market modes

- [ ] Implement the source conviction formula exactly.
- [ ] Unit-test component weights sum to 1.00 and PULSE cannot exceed its 10% contribution.
- [ ] Enforce 0.78 threshold as a review gate, not an automatic trade.
- [ ] Implement stage sizing and position/pool caps.
- [ ] Implement three-green-day stage promotion and same-hour demotion.
- [ ] Implement ARMED, CAREFUL, and STAND DOWN transitions.
- [ ] Test boundary conditions and missing/stale market data; fail closed.

## Phase 5 — Paper execution and position management

- [ ] Implement paper-only SNIPER interface with no private key.
- [ ] Simulate max 1.5% slippage and 3-second unfilled-order cancellation.
- [ ] Simulate stop placement at fill and reject a position if stop cannot be registered.
- [ ] Implement paper BANKER exits at +30%, +70%, +150%.
- [ ] Test stop-to-entry after first target and trailing logic.
- [ ] Implement daily loss cap and 3-loss / 45-minute pause.
- [ ] Implement persistent kill-switch state and order/position reconciliation.
- [ ] Verify manual paper orders pass through GUARD and SKEPTIC.

## Phase 6 — Telegram, ledger, and operator controls

- [ ] Create Telegram bot integration without exposing secrets.
- [ ] Allowlist exact numeric owner Telegram ID for privileged commands.
- [ ] Implement /kill, restart, and exact go-live phrase parser (disabled in paper-only phase).
- [ ] Implement KILL button in UI with confirmation and clear status.
- [ ] Send only the six source-defined alert categories.
- [ ] Generate 07:30 ledger from SQLite, with unknown for unavailable values.
- [ ] Show mode, stage, queue, open positions, risk status, last feed update, and last successful reconciliation.

## Phase 7 — Vault and live-readiness review

- [ ] Add vault address only after owner supplies and independently verifies it.
- [ ] Enforce destination-only transfer policy in a separate, testable module.
- [ ] Prove no code path can sign or transfer from the vault.
- [ ] Test profit calculation and 07:00 transfer in paper/test environment.
- [ ] Review wallet custody, server access, key permissions, backups, and incident recovery.
- [ ] Require all 20 break tests to pass and retain their evidence.
- [ ] Require explicit owner go-live amount and second confirmation.
- [ ] Keep live trading disabled until the owner separately approves the final readiness report.

## 20 break-test register

The source requires 20 break tests but does not enumerate them. The following is a proposed test set to formalise that requirement; it is not claimed to be the source's original list.

1. GUARD provider timeout returns KILL.
2. Missing mint-authority data returns KILL.
3. Missing freeze-authority data returns KILL.
4. LP lock duration below 30 days returns KILL.
5. Sell simulation failure returns KILL.
6. Sell tax at or above 5% returns KILL.
7. Top-10 ownership at or above 25% returns KILL.
8. Developer ownership at or above 5% returns KILL.
9. Bundled-launch detection returns KILL.
10. Developer wallet age at or below 14 days fails the age rule.
11. Developer funding linked to a past rug returns KILL.
12. Top-three wallets funded on the same day returns KILL.
13. Copycat-name detection returns KILL.
14. Pool age at or below 90 seconds returns KILL.
15. Liquidity below stage minimum returns KILL.
16. SKEPTIC open objection blocks an otherwise high-scoring candidate.
17. SNIPER refuses slippage above 1.5% and cancels unfilled order after 3 seconds.
18. Stop placement failure prevents/halts the trade and invokes recovery.
19. Daily loss limit, three-loss pause, and kill-switch transitions block new orders.
20. Telegram owner-ID enforcement rejects unauthorised /kill, restart, and go-live attempts.

Before use, reconcile test 10 and 14 with the exact source wording (“older than 14 days” and “older than 90 seconds”); boundary equality should be explicitly specified.

## Dashboard tasks suggested by the source visuals

- [ ] Core/agent topology view with eight named agent states.
- [ ] Candidate pipeline showing SCOUT → GUARD → score → SKEPTIC → SNIPER eligibility.
- [ ] Decision evidence panel: pass/fail/unknown per GUARD check.
- [ ] SKEPTIC objection panel with evidence and closure state.
- [ ] Market mode badge and transition history.
- [ ] Stage and risk-limit panel sourced from backend constants.
- [ ] Live/paper mode distinction that cannot be mistaken.
- [ ] Ledger and trade history with reason for every fill, kill, and skip.
- [ ] Kill-switch control and visible halted/restart-required state.
- [ ] Vault transfer ledger with transaction signature and destination.
- [ ] Agent activity/status matrix inspired by supplied recording.
- [ ] Mobile-first layout; no clipped tables or hidden critical risk state.

## Definition of done

A feature is complete only when:
- implementation exists in the correct repository/service;
- tests cover normal, boundary, timeout, and failure cases;
- real outputs are visible in logs/ledger;
- the UI accurately represents the backend state;
- no mock values are presented as live;
- documentation records what changed and what was actually verified.
