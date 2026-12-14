# Grok Core — System Specification

Status: **source-derived proposal; not yet implemented or independently verified**  
Source: user-provided Grok Core write-up, screenshots, and 16.95-second screen recording supplied 2026-12-14.

## 1. Purpose and operating model

Grok Core is described as a private, continuously running Solana token-trading system. Its defining idea is a single central core with eight specialised agents. Agents do not call one another directly; all coordination passes through the core queue persisted in `core.sqlite`.

The system is intended to:
- discover new Solana pools and candidates;
- apply deterministic safety gates before considering a trade;
- combine flow, wallet-cluster, liquidity/depth, crowd, and age signals;
- require an adversarial review before execution;
- allow only one execution component to submit buy orders;
- manage exits, risk limits, stages, and a one-way profit vault;
- report activity and accept owner commands through Telegram.

The source proposes a small Ubuntu cloud server (2 vCPU, 4 GB RAM), one Python service, automatic restart after crashes, SQLite persistence, and a burner Solana wallet created on the server.

## 2. Architecture and trust boundaries

### Core service
- One central Python process/service.
- Persistent coordination queue and ledger in `core.sqlite`.
- Agents communicate through core-owned messages/records, never agent-to-agent calls.
- Service restarts after a crash.
- The server remains active when the owner's laptop is closed.

### Wallets and secrets
- A fresh burner Solana wallet is created on the server.
- Burner wallet is the only wallet the trading core may trade from.
- It should hold only the explicitly approved go-live amount.
- Private key is stored only in server-side `.env`; never in chat, Telegram messages, source control, logs, or screenshots.
- The vault is a separate cold address supplied by the owner and stored as a constant in `vault.py`.
- BANKER may send funds to the vault only. No code path may sign or send a transfer from the vault.
- No exchange keys are required or permitted for BOSS.

**Implementation guardrail:** secrets should be excluded from Git, backups, exception traces, process output, and telemetry. Wallet creation and funding must be separately confirmed by the owner.

### Suggested modules named by the source
- `stages.py`: stage thresholds and position sizing.
- `risk.py`: hard risk constants and kill-switch conditions.
- `vault.py`: destination-only vault configuration and transfer policy.
- `core.sqlite`: durable queue, event ledger, trade state, agent outputs, and audit history.
- A Python core service and eight isolated agent modules.
- Telegram interface for BOSS alerts and owner commands.

These are proposed module names, not evidence that files currently exist.

## 3. The eight agents

| Agent | Responsibility | Hard boundary |
|---|---|---|
| SCOUT | Finds new pools, flow spikes, and fresh liquidity additions. Queue cap 120. | Flags only; never judges or trades. |
| GUARD | Runs 14 deterministic token, pool, holder, developer, and liquidity checks. | Read-only; one fail or unknown means KILL. |
| WHALE | Tracks 60 wallets ranked by 30-day realised PnL. | Three tracked wallets in the same token within 10 minutes form a cluster; one wallet alone adds no signal. |
| PULSE | Scores growth in genuine attention from 0 to 1. | Maximum 10% of conviction score; never triggers a trade alone. |
| SKEPTIC | Attempts to disprove each GUARD-passed candidate. | Any unanswered evidence-backed objection means NO. |
| SNIPER | The only component permitted to submit orders. | Requires GUARD PASS, score ≥0.78, no open SKEPTIC objections, stage approval, and all risk/mode gates. |
| BANKER | Manages partial exits, stop movement, trailing, and vault transfer. | Never adds to positions or widens stops; vault is destination-only. |
| BOSS | Telegram reporting, stage orchestration, owner command handling, and veto. | No exchange keys and no order-placement authority. Can block, never buy. |

### SCOUT
- Watches new Solana pools.
- Flags when 5-minute flow is at least 3× the 1-hour average, or liquidity is added rapidly.
- Maximum candidate queue: 120.
- Flags only; it does not decide whether a token is safe.
- Feed failure or missing data must be recorded as `unknown`.

### GUARD — 14 hard checks
The source lists these checks:
1. Mint authority revoked.
2. Freeze authority revoked.
3. LP locked for at least 30 days.
4. Simulated sell succeeds.
5. Sell tax below 5%.
6. Top 10 holders own below 25%.
7. Developer wallet owns below 5%.
8. No bundled launch.
9. Developer wallet older than 14 days.
10. Developer funding source is not linked to a past rug.
11. Top three wallets were not funded on the same day.
12. No copycat name.
13. Pool older than 90 seconds.
14. Liquidity above the current stage minimum.

Rules:
- One failed check = KILL.
- Unknown, timeout, or unavailable evidence = KILL.
- Store every kill with token, developer, funding source, top-three-wallet evidence, and exact reason.
- GUARD is read-only.

The source also includes a kill-reason distribution (see `GROK_CORE_EVIDENCE.md`). It does not establish the underlying data provider or exact calculation methodology for each reason.

### WHALE
- Tracks the 60 best wallets by 30-day realised PnL.
- Three of these wallets buying the same token within 10 minutes = CLUSTER.
- One wallet alone adds nothing.
- Exclude wallets linked to a past rug.
- Copy the signal, never the wallet's position size.

### PULSE
- Inputs include mentions per minute, new holders, and callouts from large accounts.
- Filter accounts younger than 30 days and copy-paste spam.
- Return one score from 0 to 1.
- Maximum 10% of the overall conviction score.
- Never triggers a trade by itself.

### SKEPTIC
For each GUARD-passed candidate, write up to five objections, including:
- Who benefits if the system buys?
- Who is already in the token?
- What happens if the top three holders sell?

Every objection must be closed with data. Any open objection means NO. The agent must not use vague reassurance such as “probably fine”.

### SNIPER
- Sole order-submission authority.
- Requires GUARD PASS, conviction score ≥0.78, empty SKEPTIC objection list, stage permission, ARMED/CAREFUL mode permission, and no kill-switch/BOSS block.
- Maximum slippage: 1.5%.
- Cancel an unfilled order after 3 seconds.
- A protective stop must be placed in the same second as the fill; no stop means no trade.
- Refuse every order during STAND DOWN or while kill switch is active.

### BANKER
- Sell one-third of the position at +30%, +70%, and +150%.
- After first target, move stop to entry, then trail.
- Never add to a position or widen a stop.
- At 07:00, send 20% of yesterday's net profit to the vault.
- Vault receives only; it never sends.

**Open design detail:** the source does not fully define whether each one-third is calculated from the original position or the remaining position, how fees and failed transfers affect “net profit”, or the exact trailing-stop algorithm. These must be specified before implementation.

### BOSS
- Telegram reporting and command interface.
- Runs stages, maintains veto, and writes daily ledger at 07:30.
- Alerts only for: first fill, any loss over $200, a block, a stage change, kill switch, and 07:30 ledger.
- Every manual order must pass GUARD and SKEPTIC.
- KILL blocks the order and BOSS explains why.
- Every reported number must come from `core.sqlite`; otherwise report `unknown`.
- Accept `/kill` and `restart` only from the owner's Telegram ID.
- Has no exchange keys and cannot place orders.

## 4. Conviction score

```text
score = 0.30 × flow
      + 0.25 × whale
      + 0.25 × depth
      + 0.10 × pulse
      + 0.10 × age
```

- Each component must be normalised and defined before implementation.
- PULSE contributes at most 10%.
- A score of 0.78 or higher is permission to continue review, not an automatic buy.
- GUARD PASS and a completely cleared SKEPTIC review remain mandatory.
- Log one explicit reason for every fill, kill, and skip.

## 5. Stages and sizing

| Stage | Balance band | Max capital per trade | Max open positions | Pool constraint |
|---|---:|---:|---:|---|
| 1 | $100 to $1,000 | 35% | 3 | Pool liquidity at least $40,000 |
| 2 | $1,000 to $10,000 | 20% | 4 | Position at most 2% of pool |
| 3 | $10,000+ | 10% | 5 | Position at most 1% of pool |

- Stage advances only after three consecutive green days above the stage line.
- Stage drops in the same hour the balance falls below the line.
- Stage configuration is held in `stages.py`; only the owner may change it.
- Stage sizing is an upper bound, not a requirement to use the maximum.

**Open design details:** define treatment of exactly $1,000 and $10,000, realised versus marked-to-market balance, fees, vault transfers, and what “above the line” means for a green day.

## 6. Hard risk limits

The source says these constants live in `risk.py` and only the owner can change them:
- Stop loss: −6%, placed at entry.
- Maximum slippage: 1.5%.
- Daily loss limit: −12%, then kill switch.
- Three consecutive losses: 45-minute pause.
- No code may move money anywhere except the vault.

Do not silently alter any risk number or stage. Risk constants must be enforced by the execution path, not merely displayed in the UI or prompt.

## 7. Kill switch

Triggers:
- Daily loss limit reached.
- Owner sends `/kill` from the authorised Telegram ID.
- Owner presses the KILL button.
- Crash/failure while a position is open (source wording: “a crash in a position”).

Required sequence, targeted in under three seconds:
1. SNIPER stops accepting/submitting new orders.
2. Every open position is closed at market.
3. Every outstanding order is cancelled.
4. BOSS notifies the owner with the reason.
5. Core remains halted until the owner sends `restart`.

The under-three-second behaviour is a target in the source, not a verified performance guarantee. The implementation must handle partial fills, RPC outages, failed cancellations, and failed market exits with persistent retry/reconciliation and loud alerts. A process crash cannot itself execute code; startup recovery must detect persisted open positions and enter a safe recovery state.

## 8. Market modes

| Mode | Trigger | Behaviour |
|---|---|---|
| ARMED | Normal conditions | Normal stage rules. |
| CAREFUL | SOL falls 3% in one hour | Maximum half the normal stage size. |
| STAND DOWN | SOL falls 5% in one hour, or three red days in a row | Open no new positions; tighten stops to −4%. |

The source example describes a 6% one-hour SOL drop causing STAND DOWN, then three days with no new entries, followed by ARMED after SOL recovered. No source evidence establishes the exact price feed, candle boundaries, or whether stop tightening can be safely applied to every venue/order state.

## 9. Go-live protocol

- No live trades until all 20 break tests pass.
- Live mode is entered only when the owner types exactly: `go live, max $X`.
- The system repeats the exact amount and asks for confirmation once more.
- Any other wording means no live trades.
- The live amount must be capped to the approved burner-wallet balance.
- Start with paper trading and explicit owner review; never treat a prompt or chat statement as a substitute for server-side authorisation.

## 10. Telegram ledger and commands

- 07:00: BANKER's scheduled vault-profit calculation/transfer.
- 07:30: BOSS sends the daily ledger.
- `/kill`: immediate owner-authorised halt.
- `restart`: owner-authorised restart after halt.
- Go-live phrase: exact `go live, max $X`, followed by amount repetition and confirmation.
- Verify Telegram sender ID on every privileged command; do not trust username or message text alone.

## 11. Non-negotiable rules

- Never invent a number. If it is not in a real output, report `unknown`.
- Never request a seed phrase, private key, or 2FA code.
- Never ask the owner to paste a key into chat.
- Keys belong only in server-side `.env`.
- Never change risk constants or stage values without the owner's explicit action.
- No code path may transfer funds except to the configured vault.
- A high score is not a yes; it only permits deeper scrutiny.
- A candidate with unknown evidence is rejected, not waved through.

## 12. Implementation status

This document records the desired design from the supplied source. It does **not** mean the agents, server, wallet, risk enforcement, kill switch, vault, tests, or trading results exist in TopLad Frontend. Implementation must be audited and verified independently.
