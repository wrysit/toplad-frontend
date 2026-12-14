/* TopLad shared runtime contract.
 * The current workspace is live-data-only. There is no mock-data fallback and no paper-trading mode.
 * API credentials belong only in private Vercel environment variables.
 */
const TopLadConfig = Object.freeze({
  API_BASE_URL: "/api/gateway",
  USE_MOCK_DATA: false,
  DATA_MODE: "LIVE_ONLY",
  PAPER_TRADING_ENABLED: false,
  LIVE_TRADING_MODE: "PHANTOM_APPROVAL_REQUIRED",
  MISSING_DATA_VALUE: "N/A",
  REFRESH_INTERVALS: Object.freeze({
    MARKET: 30000,
    SCANNER: 60000,
    WALLET: 45000
  })
});
