# Grok Core — Source Metrics, Screenshots, and Evidence Notes

Status: **reported figures from user-supplied source; not independently verified**  
Source supplied: 2026-12-14, including screenshots and a 16.95-second screen recording.

## 1. Reported 30-day performance

The source claims:
- Starting balance: $100 on day 1.
- Ending balance: $78,521 on day 30.
- 104,862 coins scanned.
- 1,377 filled trades.
- 941 green trades and 436 red trades.
- Average holding time: about 9 minutes.
- A screenshot also displays vault: $15,684.
- A screenshot shows a maximum drawdown label of −11.8%.

Derived arithmetic (based only on the reported figures):
- 941 + 436 = 1,377, so the green/red counts reconcile with filled trades.
- Green-trade rate: approximately 68.34%.
- Red-trade rate: approximately 31.66%.
- $78,521 / $100 = 785.21× ending balance, equivalent to a 78,421% increase from the stated starting balance, if both figures are comparable account equity values.

These calculations do not validate the underlying trading history, capital flows, fees, slippage, wallet ownership, or whether the chart is simulated.

## 2. Reported screening totals and kill reasons

The source says “what Guard killed (100,956 coins)” and gives this breakdown:

| Kill reason | Coins | Share |
|---|---:|---:|
| Top 10 holders above 25% | 31,498 | 31.2% |
| LP unlocked or locked under 30 days | 24,835 | 24.6% |
| Mint or freeze authority still live | 18,071 | 17.9% |
| Developer funding linked to a past rug | 13,528 | 13.4% |
| Bundled launch | 8,177 | 8.1% |
| Honeypot / sell simulation failed | 4,847 | 4.8% |
| **Total** | **100,956** | **100.0%** |

The counts sum exactly to 100,956 and the displayed percentages sum to 100.0%.

### Reconciliation question
104,862 scanned minus 100,956 killed leaves 3,906 that were not counted in this kill table. Of those, 1,377 are reported filled trades, leaving 2,529 unaccounted for by the supplied summary. They may be skipped, queued, duplicate, timed-out, or otherwise filtered candidates, but the source does not say. Do not assign them a category without ledger evidence.

## 3. Reported stage / balance chart

A screenshot shows a 30-day equity curve labelled `$100 → $78,521`, with stage markers and a stand-down interval. It also displays:
- Trades: 1,377
- Green: 941
- Red: 436
- Max drawdown: −11.8%
- Vault: $15,684

The chart is a screenshot from the supplied source. There is no attached raw ledger, wallet address, transaction list, exchange/DEX fill export, or reproducible calculation. Treat it as an illustrative/reported result, not an audited performance record.

## 4. Reported stand-down story

The source describes this sequence:
- Day 17: core balance $14,880; SOL falls 6% in one hour; mode changes to STAND DOWN.
- Days 18–20: no new trades; balance falls from $14,880 to $13,120.
- SKEPTIC reportedly reviews 412 candidates over those three days; 409 are said to share a pattern in which top wallets were funded on the same morning.
- Day 21: SOL turns, mode returns to ARMED, and the source claims +$9,844 that day.
- The source claims 7 of 10 tokens the operator wanted to buy on days 18–20 were dead within a week.

This is a useful scenario for testing market-mode logic and the value of abstaining, but all figures and outcomes are claims in the supplied narrative until supported by timestamped market data and the core ledger.

## 5. Reported conviction / trap example

A screenshot shows:
- Candidate label: “fire TRAP”
- Conviction score: 0.83
- GUARD: 14/14 checks clean
- SKEPTIC: one open objection
- BOSS: BLOCKED
- Objection: top three wallets funded the same morning
- Later outcome label: LP pulled, −91%

The source's lesson: a high score is not a yes; it is permission to ask more questions. The objection must remain a block unless closed with evidence.

## 6. Reported agent dashboard / visual reference

The screen recording shows a dark dashboard concept with:
- central core visual and eight orbiting/connected agent identities;
- per-agent colour/identity treatment;
- candidate/event feed and a grid-like activity/status matrix;
- wallet/position and performance summary areas;
- changing green/red status cells and live-looking values.

These are visual references only. The recording does not prove the data is live, the agents are autonomous, or that execution/risk controls are functional. Preserve the visual direction as a design reference, but bind production UI to actual backend state and mark unknown/stale data honestly.

## 7. Source comparison table

| Item | Source status | What is needed to verify |
|---|---|---|
| $100 to $78,521 in 30 days | Reported claim | Full timestamped fills, wallet balances, deposits/withdrawals, fees, realised/unrealised PnL. |
| 1,377 fills; 941 green; 436 red | Reported claim; arithmetic reconciles | Trade ledger and consistent definition of green/red after fees. |
| 104,862 scanned; 100,956 killed | Reported claim | Candidate-level scan ledger with unique token/pool IDs. |
| 100,956 kill-reason breakdown | Counts and percentages internally sum | Guard decision records and mutually exclusive reason assignment. |
| 9-minute average hold | Reported claim | Entry/exit timestamps and averaging methodology. |
| 20% daily vault transfer; $15,684 vault | Rule plus screenshot value | Vault address, on-chain transfer signatures, profit calculation. |
| −11.8% maximum drawdown | Screenshot claim | Equity curve and exact drawdown definition. |
| 412 candidates / 409 common funding pattern | Narrative claim | Candidate records, wallet funding graph, timestamps, source attribution. |
| +$9,844 on day 21 | Narrative claim | Daily ledger and transaction-level realised PnL. |
| 7/10 tokens dead within a week | Narrative claim | Original candidate list and dated outcome methodology. |

## 8. Evidence policy for TopLad

- Label source figures as `reported` until verified.
- Label arithmetic calculated from reported figures as `derived`.
- Label live backend data as `observed` only when retrieved from an actual connected source and timestamped.
- If a value is absent, stale, or cannot be retrieved, display `unknown` or a clear stale-data state.
- Never use illustrative numbers in production dashboards in a way that could be mistaken for real PnL or live bot activity.
