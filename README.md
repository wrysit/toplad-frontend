# TopLad Frontend

Standalone, modular frontend for the **TopLad** memecoin trading platform.

Built with **HTML, CSS and vanilla JavaScript** — no frameworks required.

Designed specifically to integrate with your existing TopLad backend (Scanner, Token Research, Paper Trading, Portfolio, Intelligence, Wallet foundations).

---

## Quick Start

1. Unzip the project.
2. Open a terminal in the project root.
3. Serve the files with any static server:

```bash
# Option A — Python
python3 -m http.server 8080

# Option B — Node (if you have npx)
npx serve .

# Option C — VS Code Live Server, etc.
```

4. Open `http://localhost:8080` in your browser.

> **Important:** Opening `index.html` directly via `file://` may block fetch requests in some browsers. Always use a local server.

The app is fully responsive and works well on iOS Safari (iPhone & iPad).

---

## File Structure

```
toplad-frontend/
├── index.html                 # Single page entry
├── css/
│   ├── main.css               # Core variables, layout, base components
│   ├── components.css         # Page-specific styles
│   ├── themes.css             # Dark/light + accent colour system
│   └── responsive.css         # Mobile / iOS breakpoints & safe areas
├── js/
│   ├── config.js              # ★ API base URL, endpoints, feature flags
│   ├── api.js                 # ★ Integration layer (all backend calls)
│   ├── state.js               # Lightweight app state
│   ├── utils.js               # Formatting & helpers
│   ├── app.js                 # Router & boot
│   ├── components/
│   │   └── navbar.js
│   ├── pages/
│   │   ├── overview.js
│   │   ├── scanner.js
│   │   ├── filters.js
│   │   ├── buys-sells.js
│   │   ├── portfolio.js
│   │   ├── intelligence.js
│   │   └── settings.js
│   └── mock/
│       └── mock-data.js       # Fake data for visual demos only
├── README.md
└── INTEGRATION.md             # How to connect your real backend
```

---

## What is functional right now (with mock data)

| Feature                        | Status                          |
|--------------------------------|---------------------------------|
| Page navigation (all tabs)     | Fully working                   |
| Responsive / iOS layout        | Fully working                   |
| Theme + accent colour switcher | Fully working                   |
| Overview token header + metrics| Mock data displayed             |
| Quick Buy (paper)              | Calls mock paperBuy()           |
| Scanner table + client filters | Mock data + local search        |
| Advanced Filters page          | Saves to mock settings          |
| Buys & Sells (paper positions) | Mock open/closed + sell action  |
| Portfolio summary + holdings   | Mock data                       |
| Intelligence signals           | Mock data                       |
| Settings persistence (session) | Via AppState + mock API         |
| Wallet connect button          | Demo toggle only                |

---

## What is deliberately NOT implemented

- Real Phantom wallet connection (foundations only)
- Automatic live transactions (never)
- Real charting library (placeholder ready for your existing solution)
- Backend authentication headers (add in `api.js` when ready)

---

## Next Steps

See **INTEGRATION.md** for the complete guide on connecting your existing TopLad backend.
