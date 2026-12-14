# TopLad Frontend ↔ Backend Integration Guide

This document describes exactly how the frontend is prepared to talk to your existing TopLad services.

---

## 1. Switch from Mock Data to Real API

Open `js/config.js` and change:

```js
API_BASE_URL: 'http://localhost:3000/api',   // ← your real base URL
USE_MOCK_DATA: false,                        // ← turn mock off
```

That is the only required change to start hitting your backend.

---

## 2. Documented Endpoints

All calls go through `js/api.js`. The expected shapes are documented in the comments of that file and summarised below.

### Scanner
| Method | Path                         | Purpose                    |
|--------|------------------------------|----------------------------|
| GET    | `/scanner/tokens`            | List tokens (with filters) |
| GET    | `/scanner/new-pairs`         | New pairs feed             |
| GET/POST | `/scanner/filters`         | Saved filter presets       |

**Expected token object:**
```json
{
  "symbol": "FDOG",
  "name": "Floppy Dog",
  "address": "8xKz...",
  "age": "2d",
  "liquidity": 2450000,
  "volume24h": 14680000,
  "buys": 842,
  "sells": 611,
  "holders": 24851,
  "rugScore": 12,
  "rugLevel": "low"
}
```

### Token Research
| Method | Path                              | Purpose              |
|--------|-----------------------------------|----------------------|
| GET    | `/token/:address`                 | Full token dossier   |
| GET    | `/token/:address/metadata`        | Metadata             |
| GET    | `/token/:address/risk`            | Risk indicators      |
| GET    | `/token/:address/chart?timeframe=`| OHLC / chart points  |

### Paper Trading
| Method | Path                     | Purpose                |
|--------|--------------------------|------------------------|
| GET    | `/paper/positions`       | Open + closed          |
| POST   | `/paper/buy`             | Open paper position    |
| POST   | `/paper/sell`            | Close / reduce         |
| GET    | `/paper/history`         | Trade history          |
| GET    | `/paper/performance`     | Performance metrics    |

**Paper buy body example:**
```json
{
  "tokenAddress": "8xKzR7mN2pQ9v...",
  "amountSol": 1.0,
  "slippage": 0.5
}
```

### Portfolio
| Method | Path                  | Purpose            |
|--------|-----------------------|--------------------|
| GET    | `/portfolio/summary`  | Totals + holdings  |
| GET    | `/portfolio/holdings` | Detailed holdings  |
| GET    | `/portfolio/history`  | Historical value   |

### Intelligence
| Method | Path                           | Purpose              |
|--------|--------------------------------|----------------------|
| GET    | `/intelligence/signals`        | Alpha signals feed   |
| GET    | `/intelligence/wallets`        | Tracked wallets      |
| GET    | `/intelligence/narratives`     | Narrative heat       |
| GET    | `/intelligence/smart-money`    | Smart money activity |

### Settings
| Method | Path        | Purpose            |
|--------|-------------|--------------------|
| GET    | `/settings` | Current preferences|
| PATCH  | `/settings` | Update preferences |

### Wallet
| Method | Path             | Purpose                |
|--------|------------------|------------------------|
| GET    | `/wallet/status` | Connection status only |

> Live trading transactions must always go through Phantom’s approval flow.  
> The frontend never constructs or sends raw live transactions automatically.

---

## 3. Adding Authentication

When your backend requires a token or session cookie, add it in `js/api.js` inside the `request()` helper:

```js
headers: {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${yourToken}`,
},
```

---

## 4. Connecting Phantom (when ready)

The current “Connect Wallet” button is a demo toggle.

Recommended integration point:

1. Add your Phantom connection logic (or the library you already use).
2. On successful connection, call:
   ```js
   AppState.set('wallet', {
     connected: true,
     address: publicKey.toString(),
     balanceSol: balance,
   });
   Navbar.updateWalletUI();
   ```
3. Keep `LIVE_TRADING_ENABLED: false` in `config.js` until the full assisted-trading flow is tested.

---

## 5. Charting

The Overview page contains a clear placeholder for your existing charting solution (TradingView widget, custom canvas, etc.).

Replace the content of `#chart-container` with your component and feed it data from:

```js
const chart = await TopLadAPI.getTokenChart(address, timeframe);
```

---

## 6. Mock Data Cleanup

Once `USE_MOCK_DATA = false` and everything is stable, you can safely delete:

- `js/mock/mock-data.js`
- The `<script>` tag that loads it in `index.html`

---

## 7. Feature Flags

In `js/config.js` → `FEATURES`:

```js
PAPER_TRADING_ENABLED: true,
LIVE_TRADING_ENABLED: false,   // keep false until ready
INTELLIGENCE_ENABLED: true,
WALLET_CONNECT_ENABLED: true,
```

Use these flags in page code if you need to hide unfinished sections.

---

## Questions / Next Steps

When you are ready to integrate:

1. Share the real endpoint paths and response shapes (if they differ from the above).
2. We will update `config.js` and `api.js` accordingly.
3. We can then wire real Phantom connection and any additional UI states you need.
