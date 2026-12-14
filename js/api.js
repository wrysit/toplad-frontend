/**
 * TopLad Frontend — API Integration Layer
 * ---------------------------------------
 * This is the ONLY place that talks to the backend (or mock data).
 *
 * When you connect the real TopLad backend:
 * 1. Set TopLadConfig.USE_MOCK_DATA = false
 * 2. Set TopLadConfig.API_BASE_URL to your API root
 * 3. Adjust endpoint paths in config.js if they differ
 * 4. Ensure your backend returns the shapes documented below
 *
 * Every method returns a Promise.
 * Errors are thrown so pages can catch and display them.
 */

const TopLadAPI = (() => {

  /**
   * Internal fetch wrapper
   */
  async function request(path, options = {}) {
    const url = TopLadConfig.API_BASE_URL + path;

    const defaults = {
      headers: {
        'Content-Type': 'application/json',
        // Add auth headers here later, e.g.:
        // 'Authorization': `Bearer ${token}`,
      },
    };

    const config = { ...defaults, ...options };
    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }

    const res = await fetch(url, config);

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`API ${res.status}: ${errBody || res.statusText}`);
    }

    // Handle empty responses
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  // ============================================================
  // SCANNER
  // ============================================================

  /**
   * GET /scanner/tokens
   * Expected response: Array of token objects
   * {
   *   symbol, name, address, age, liquidity, volume24h,
   *   buys, sells, holders, rugScore, rugLevel
   * }
   */
  async function getScannerTokens(filters = {}) {
    if (TopLadConfig.USE_MOCK_DATA) {
      // Simulate network delay
      await delay(400);
      return MockData.scannerTokens;
    }
    const qs = new URLSearchParams(filters).toString();
    return request(`${TopLadConfig.ENDPOINTS.SCANNER_TOKENS}?${qs}`);
  }

  // ============================================================
  // TOKEN RESEARCH
  // ============================================================

  /**
   * GET /token/:address
   * Expected response: Full token object (see MockData.currentToken)
   */
  async function getTokenInfo(address) {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(300);
      return { ...MockData.currentToken };
    }
    const path = TopLadConfig.ENDPOINTS.TOKEN_INFO.replace(':address', address);
    return request(path);
  }

  /**
   * GET /token/:address/chart?timeframe=15M
   * Expected response: { timeframe, points: [{ t, o, h, l, c }] }
   */
  async function getTokenChart(address, timeframe = '15M') {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(250);
      return { ...MockData.chartData, timeframe };
    }
    const path = TopLadConfig.ENDPOINTS.TOKEN_CHART.replace(':address', address);
    return request(`${path}?timeframe=${timeframe}`);
  }

  /**
   * Recent transactions for a token (can be part of token info or separate)
   */
  async function getRecentTransactions(address) {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(200);
      return [...MockData.recentTransactions];
    }
    // Adjust to your real endpoint if different
    return request(`/token/${address}/transactions`);
  }

  // ============================================================
  // PAPER TRADING
  // ============================================================

  /**
   * GET /paper/positions
   * Expected: { open: [...], closed: [...] }
   */
  async function getPaperPositions() {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(350);
      return JSON.parse(JSON.stringify(MockData.paperPositions));
    }
    return request(TopLadConfig.ENDPOINTS.PAPER_POSITIONS);
  }

  /**
   * POST /paper/buy
   * Body: { tokenAddress, amountSol, slippage }
   * Expected: { success, positionId, ... }
   */
  async function paperBuy(payload) {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(600);
      // Simulate success
      return {
        success: true,
        message: 'Paper buy executed (mock)',
        positionId: 'pp-mock-' + Date.now(),
        payload,
      };
    }
    return request(TopLadConfig.ENDPOINTS.PAPER_BUY, {
      method: 'POST',
      body: payload,
    });
  }

  /**
   * POST /paper/sell
   * Body: { positionId, amount (or percent) }
   */
  async function paperSell(payload) {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(600);
      return { success: true, message: 'Paper sell executed (mock)', payload };
    }
    return request(TopLadConfig.ENDPOINTS.PAPER_SELL, {
      method: 'POST',
      body: payload,
    });
  }

  // ============================================================
  // PORTFOLIO
  // ============================================================

  /**
   * GET /portfolio/summary + holdings
   * Expected: { totalValueUsd, change24h, realisedPnl, unrealisedPnl, holdings: [...] }
   */
  async function getPortfolio() {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(400);
      return JSON.parse(JSON.stringify(MockData.portfolio));
    }
    return request(TopLadConfig.ENDPOINTS.PORTFOLIO_SUMMARY);
  }

  // ============================================================
  // INTELLIGENCE
  // ============================================================

  /**
   * GET /intelligence/signals
   */
  async function getIntelligenceSignals() {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(300);
      return JSON.parse(JSON.stringify(MockData.intelligence));
    }
    return request(TopLadConfig.ENDPOINTS.INTEL_SIGNALS);
  }

  // ============================================================
  // SETTINGS
  // ============================================================

  async function getSettings() {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(150);
      return JSON.parse(JSON.stringify(MockData.settings));
    }
    return request(TopLadConfig.ENDPOINTS.SETTINGS_GET);
  }

  async function updateSettings(partial) {
    if (TopLadConfig.USE_MOCK_DATA) {
      await delay(200);
      Object.assign(MockData.settings, partial);
      return { success: true, settings: MockData.settings };
    }
    return request(TopLadConfig.ENDPOINTS.SETTINGS_UPDATE, {
      method: 'PATCH',
      body: partial,
    });
  }

  // ============================================================
  // WALLET (foundations only — no auto transactions)
  // ============================================================

  /**
   * This only reads status. Actual Phantom connection
   * will be implemented when you provide the integration code.
   */
  async function getWalletStatus() {
    if (TopLadConfig.USE_MOCK_DATA) {
      return { ...MockData.wallet };
    }
    return request(TopLadConfig.ENDPOINTS.WALLET_STATUS);
  }

  // ============================================================
  // Helpers
  // ============================================================

  function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  // Public API
  return {
    getScannerTokens,
    getTokenInfo,
    getTokenChart,
    getRecentTransactions,
    getPaperPositions,
    paperBuy,
    paperSell,
    getPortfolio,
    getIntelligenceSignals,
    getSettings,
    updateSettings,
    getWalletStatus,
  };
})();
