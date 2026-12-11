/**
 * TopLad Frontend — Configuration
 * --------------------------------
 * All API endpoints and feature flags live here.
 * When integrating with the real TopLad backend, update the BASE_URL
 * and the endpoint paths to match your existing API.
 */

const TopLadConfig = {
  // ----------------------------------------------------------
  // Backend connection
  // ----------------------------------------------------------
  // Set this to your real API base URL when integrating.
  // Example: 'https://api.toplad.app/v1'  or  'http://localhost:3000/api'
  API_BASE_URL: 'http://localhost:3000/api',   // ← CHANGE THIS

  // When true, the frontend uses mock data instead of real API calls.
  // Set to false once the backend is connected.
  USE_MOCK_DATA: true,

  // ----------------------------------------------------------
  // Documented API Endpoints
  // These match the expected structure of your existing backend.
  // The frontend calls these via TopLadAPI (js/api.js).
  // ----------------------------------------------------------
  ENDPOINTS: {
    // --- Scanner ---
    SCANNER_TOKENS:        '/scanner/tokens',          // GET  ?filters=...
    SCANNER_NEW_PAIRS:     '/scanner/new-pairs',       // GET
    SCANNER_FILTERS:       '/scanner/filters',         // GET / POST

    // --- Token Research ---
    TOKEN_INFO:            '/token/:address',          // GET
    TOKEN_METADATA:        '/token/:address/metadata', // GET
    TOKEN_RISK:            '/token/:address/risk',     // GET
    TOKEN_CHART:           '/token/:address/chart',    // GET  ?timeframe=15m

    // --- Paper Trading ---
    PAPER_POSITIONS:       '/paper/positions',         // GET
    PAPER_POSITIONS_OPEN:  '/paper/positions/open',    // GET
    PAPER_POSITIONS_CLOSED:'/paper/positions/closed',  // GET
    PAPER_BUY:             '/paper/buy',               // POST { token, amount, ... }
    PAPER_SELL:            '/paper/sell',              // POST { positionId, amount }
    PAPER_HISTORY:         '/paper/history',           // GET
    PAPER_PERFORMANCE:     '/paper/performance',       // GET

    // --- Portfolio ---
    PORTFOLIO_SUMMARY:     '/portfolio/summary',       // GET
    PORTFOLIO_HOLDINGS:    '/portfolio/holdings',      // GET
    PORTFOLIO_HISTORY:     '/portfolio/history',       // GET

    // --- Intelligence ---
    INTEL_SIGNALS:         '/intelligence/signals',    // GET
    INTEL_WALLETS:         '/intelligence/wallets',    // GET
    INTEL_NARRATIVES:      '/intelligence/narratives', // GET
    INTEL_SMART_MONEY:     '/intelligence/smart-money',// GET

    // --- Wallet / Live Trading (foundations only) ---
    WALLET_STATUS:         '/wallet/status',           // GET
    // Live trades MUST go through Phantom approval.
    // Never implement automatic live transactions here.

    // --- Settings ---
    SETTINGS_GET:          '/settings',                // GET
    SETTINGS_UPDATE:       '/settings',                // PUT / PATCH
  },

  // ----------------------------------------------------------
  // Feature flags (frontend only)
  // ----------------------------------------------------------
  FEATURES: {
    PAPER_TRADING_ENABLED: true,
    LIVE_TRADING_ENABLED: false,   // Keep false until fully ready
    INTELLIGENCE_ENABLED: true,
    WALLET_CONNECT_ENABLED: true,
  },

  // ----------------------------------------------------------
  // UI defaults
  // ----------------------------------------------------------
  DEFAULT_THEME: 'dark',
  DEFAULT_ACCENT: 'green',
  DEFAULT_SLIPPAGE: 0.5,          // percent
  DEFAULT_TIMEFRAME: '15M',

  // Refresh intervals (ms) — used only when not using mock data
  REFRESH_INTERVALS: {
    SCANNER: 15000,
    CHART: 10000,
    TRANSACTIONS: 8000,
    PORTFOLIO: 20000,
  },
};

// Freeze to prevent accidental mutation
Object.freeze(TopLadConfig);
Object.freeze(TopLadConfig.ENDPOINTS);
Object.freeze(TopLadConfig.FEATURES);
Object.freeze(TopLadConfig.REFRESH_INTERVALS);
