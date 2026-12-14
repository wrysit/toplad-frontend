/**
 * TopLad Frontend — Mock Data
 * ---------------------------
 * THIS FILE CONTAINS FAKE DATA FOR VISUAL DEMONSTRATION ONLY.
 * It is used only when TopLadConfig.USE_MOCK_DATA === true.
 *
 * When integrating with the real backend:
 * 1. Set USE_MOCK_DATA = false in config.js
 * 2. The api.js layer will call the real endpoints instead.
 * 3. You can delete or ignore this file after integration.
 *
 * All values here are clearly fictional and labelled as mock.
 */

const MockData = {

  // ----------------------------------------------------------
  // Mock Token (used on Overview)
  // ----------------------------------------------------------
  currentToken: {
    address: '8xKz...pQ9v',
    fullAddress: '8xKzR7mN2pQ9vL3aB5cD6eF7gH8iJ9kL0mN1oP2qR3s',
    name: 'Floppy Dog',
    symbol: 'FDOG',
    logo: null, // null = use fallback avatar
    chain: 'Solana',
    pair: 'FDOG / SOL',
    dex: 'Raydium',
    isLive: true,
    tags: ['Solana', 'MEME', 'Community'],
    price: 0.00007832,
    priceChange24h: 12.45,
    marketCap: 78320000,
    volume24h: 14680000,
    holders: 24851,
    liquidity: 2450000,
    liquidityLocked: true,
    createdAt: '2025-11-28T14:22:00Z',
  },

  // ----------------------------------------------------------
  // Mock Chart data (simple OHLC-style for demo)
  // ----------------------------------------------------------
  chartData: {
    timeframe: '15M',
    points: [
      // Just enough points to draw a simple polyline later if desired
      { t: '09:00', o: 0.000055, h: 0.000058, l: 0.000053, c: 0.000057 },
      { t: '10:00', o: 0.000057, h: 0.000062, l: 0.000056, c: 0.000061 },
      { t: '11:00', o: 0.000061, h: 0.000065, l: 0.000059, c: 0.000063 },
      { t: '12:00', o: 0.000063, h: 0.000068, l: 0.000061, c: 0.000066 },
      { t: '13:00', o: 0.000066, h: 0.000070, l: 0.000064, c: 0.000068 },
      { t: '14:00', o: 0.000068, h: 0.000072, l: 0.000065, c: 0.000069 },
      { t: '15:00', o: 0.000069, h: 0.000075, l: 0.000067, c: 0.000074 },
      { t: '16:00', o: 0.000074, h: 0.000078, l: 0.000071, c: 0.000076 },
      { t: '17:00', o: 0.000076, h: 0.000080, l: 0.000073, c: 0.000078 },
      { t: '18:00', o: 0.000078, h: 0.000082, l: 0.000075, c: 0.000079 },
      { t: '19:00', o: 0.000079, h: 0.000085, l: 0.000076, c: 0.000083 },
      { t: '20:00', o: 0.000083, h: 0.000088, l: 0.000080, c: 0.000086 },
      { t: '21:00', o: 0.000086, h: 0.000090, l: 0.000082, c: 0.000084 },
      { t: '22:00', o: 0.000084, h: 0.000087, l: 0.000078, c: 0.000081 },
      { t: '23:00', o: 0.000081, h: 0.000084, l: 0.000076, c: 0.000079 },
      { t: '00:00', o: 0.000079, h: 0.000083, l: 0.000075, c: 0.000080 },
      { t: '01:00', o: 0.000080, h: 0.000085, l: 0.000077, c: 0.000082 },
      { t: '02:00', o: 0.000082, h: 0.000086, l: 0.000078, c: 0.000081 },
      { t: '03:00', o: 0.000081, h: 0.000084, l: 0.000076, c: 0.000079 },
      { t: '04:00', o: 0.000079, h: 0.000083, l: 0.000075, c: 0.000078 },
      { t: '05:00', o: 0.000078, h: 0.000081, l: 0.000074, c: 0.000077 },
      { t: '06:00', o: 0.000077, h: 0.000080, l: 0.000073, c: 0.00007832 },
    ],
  },

  // ----------------------------------------------------------
  // Mock Recent Transactions
  // ----------------------------------------------------------
  recentTransactions: [
    { type: 'BUY',  wallet: '7HbK...3mX1', amount: 1250000, valueUsd: 97.34,  timeAgo: '30s ago' },
    { type: 'SELL', wallet: '9pQ2...8kL4', amount: 850000,  valueUsd: 66.21,  timeAgo: '1m ago'  },
    { type: 'BUY',  wallet: '3sW7...9nB2', amount: 2100000, valueUsd: 163.24, timeAgo: '2m ago'  },
    { type: 'SELL', wallet: '5tY8...2cD6', amount: 500000,  valueUsd: 38.91,  timeAgo: '3m ago'  },
    { type: 'BUY',  wallet: '8kL1...7pQ9', amount: 980000,  valueUsd: 76.19,  timeAgo: '4m ago'  },
    { type: 'BUY',  wallet: '2mN4...5rT3', amount: 1500000, valueUsd: 117.00, timeAgo: '5m ago'  },
    { type: 'SELL', wallet: '6vB9...1xZ7', amount: 720000,  valueUsd: 56.00,  timeAgo: '7m ago'  },
  ],

  // ----------------------------------------------------------
  // Mock Scanner results
  // ----------------------------------------------------------
  scannerTokens: [
    { symbol: 'FDOG', name: 'Floppy Dog', address: '8xKz...pQ9v', age: '2d', liquidity: 2450000, volume24h: 14680000, buys: 842, sells: 611, holders: 24851, rugScore: 12, rugLevel: 'low' },
    { symbol: 'PEPE2', name: 'Pepe 2.0', address: '4hJk...9mN2', age: '5h', liquidity: 890000, volume24h: 3200000, buys: 1204, sells: 988, holders: 8932, rugScore: 28, rugLevel: 'low' },
    { symbol: 'WOJAK', name: 'Wojak Coin', address: '7pLq...3xR5', age: '1d', liquidity: 1200000, volume24h: 5600000, buys: 654, sells: 512, holders: 15200, rugScore: 35, rugLevel: 'medium' },
    { symbol: 'BONK2', name: 'Bonk Inu', address: '9mKs...2vT8', age: '12h', liquidity: 450000, volume24h: 1800000, buys: 2100, sells: 1890, holders: 6700, rugScore: 48, rugLevel: 'medium' },
    { symbol: 'DOGEAI', name: 'Doge AI', address: '2nBp...7kL1', age: '3d', liquidity: 3100000, volume24h: 8900000, buys: 432, sells: 301, holders: 31000, rugScore: 8, rugLevel: 'low' },
    { symbol: 'CATWIF', name: 'Cat Wif Hat', address: '5tRy...4hJ9', age: '8h', liquidity: 210000, volume24h: 980000, buys: 1560, sells: 1420, holders: 4200, rugScore: 62, rugLevel: 'high' },
    { symbol: 'MOON', name: 'Moon Shot', address: '3wXe...8pQ2', age: '45m', liquidity: 95000, volume24h: 420000, buys: 890, sells: 760, holders: 1800, rugScore: 71, rugLevel: 'high' },
    { symbol: 'SOLANA', name: 'Solana Memes', address: '6kLm...1nB4', age: '4d', liquidity: 5200000, volume24h: 12000000, buys: 321, sells: 210, holders: 45000, rugScore: 5, rugLevel: 'low' },
  ],

  // ----------------------------------------------------------
  // Mock Portfolio
  // ----------------------------------------------------------
  portfolio: {
    totalValueUsd: 12847.32,
    change24h: 8.42,
    realisedPnl: 2341.50,
    unrealisedPnl: 892.18,
    holdings: [
      { symbol: 'FDOG', name: 'Floppy Dog', amount: 12500000, avgBuy: 0.000052, currentPrice: 0.00007832, valueUsd: 979.00, pnlPct: 50.6, pnlUsd: 329.00 },
      { symbol: 'PEPE2', name: 'Pepe 2.0', amount: 45000000, avgBuy: 0.000012, currentPrice: 0.0000155, valueUsd: 697.50, pnlPct: 29.2, pnlUsd: 157.50 },
      { symbol: 'DOGEAI', name: 'Doge AI', amount: 890000, avgBuy: 0.0042, currentPrice: 0.0051, valueUsd: 4539.00, pnlPct: 21.4, pnlUsd: 801.00 },
      { symbol: 'SOL', name: 'Solana', amount: 42.5, avgBuy: 145.20, currentPrice: 172.45, valueUsd: 7329.13, pnlPct: 18.8, pnlUsd: 1158.13 },
    ],
  },

  // ----------------------------------------------------------
  // Mock Paper Trading positions
  // ----------------------------------------------------------
  paperPositions: {
    open: [
      { id: 'pp-001', symbol: 'FDOG', side: 'LONG', entry: 0.000061, current: 0.00007832, size: 5000000, pnlUsd: 86.60, pnlPct: 28.4, openedAt: '2025-12-10T08:14:00Z' },
      { id: 'pp-002', symbol: 'WOJAK', side: 'LONG', entry: 0.00034, current: 0.00031, size: 1200000, pnlUsd: -36.00, pnlPct: -8.8, openedAt: '2025-12-09T19:02:00Z' },
    ],
    closed: [
      { id: 'pp-003', symbol: 'BONK2', side: 'LONG', entry: 0.000018, exit: 0.000024, size: 8000000, pnlUsd: 48.00, pnlPct: 33.3, closedAt: '2025-12-08T14:55:00Z' },
    ],
  },

  // ----------------------------------------------------------
  // Mock Intelligence signals
  // ----------------------------------------------------------
  intelligence: {
    signals: [
      { type: 'smart_money', title: 'Smart wallet accumulation', desc: '3 tracked wallets bought FDOG in the last 20 minutes', time: '4m ago', severity: 'high' },
      { type: 'narrative', title: 'Narrative: AI + Memes', desc: 'Rising social volume around AI-themed memecoins', time: '18m ago', severity: 'medium' },
      { type: 'whale', title: 'Large holder movement', desc: 'Wallet 7HbK... moved 2.1% of supply', time: '32m ago', severity: 'medium' },
      { type: 'social', title: 'Social spike detected', desc: 'Mentions of FDOG up 340% on X in 1 hour', time: '45m ago', severity: 'low' },
    ],
    narratives: [
      { name: 'AI Memes', heat: 87, tokens: 14 },
      { name: 'Animal Coins', heat: 72, tokens: 31 },
      { name: 'Political', heat: 45, tokens: 8 },
      { name: 'Gaming', heat: 38, tokens: 11 },
    ],
  },

  // ----------------------------------------------------------
  // Mock Settings (user preferences)
  // ----------------------------------------------------------
  settings: {
    theme: 'dark',
    accent: 'green',
    defaultSlippage: 0.5,
    notifications: {
      priceAlerts: true,
      newLaunches: true,
      whaleBuys: true,
      smartMoney: false,
    },
    scanner: {
      minLiquidity: 50000,
      maxTax: 10,
      hideRugs: true,
    },
  },

  // ----------------------------------------------------------
  // Mock Wallet
  // ----------------------------------------------------------
  wallet: {
    connected: false,
    address: null,
    balanceSol: 0,
  },
};

// Prevent accidental mutation of the mock dataset
Object.freeze(MockData);
