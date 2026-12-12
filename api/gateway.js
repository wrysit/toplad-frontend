"use strict";

/*
 * TopLad single-route API gateway.
 * All upstreams are fixed/allow-listed. This is deliberately not an open proxy.
 * The existing trading-agent project is read-only from this frontend gateway;
 * signed Jupiter transactions are only relayed after the user signs in Phantom.
 */
const BACKEND = (process.env.TOPLAD_BACKEND_URL || "https://toplad-trading-agent-964p.vercel.app").replace(/\/$/, "");
const JUPITER = "https://api.jup.ag/swap/v2";
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function send(res, status, body, cache = "no-store") {
  res.setHeader("Cache-Control", cache);
  return res.status(status).json(body);
}

function copyQuery(req, allow) {
  const out = new URLSearchParams();
  for (const key of allow) {
    const value = req.query && req.query[key];
    if (typeof value === "string" && value.length <= 2000) out.set(key, value);
  }
  return out;
}

async function upstream(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { accept: "application/json", ...(options.headers || {}) }
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; }
    catch { throw new Error("Upstream returned a non-JSON response."); }
    return { status: response.status, data, headers: response.headers };
  } finally { clearTimeout(timeout); }
}

async function backendGet(path, req, res, allow = [], cache = "no-store") {
  const qs = copyQuery(req, allow).toString();
  const result = await upstream(BACKEND + path + (qs ? "?" + qs : ""));
  if (result.status >= 400) return send(res, result.status, result.data, "no-store");
  if (result.headers.get("x-toplad-cache")) res.setHeader("X-Toplad-Upstream-Cache", result.headers.get("x-toplad-cache"));
  return send(res, 200, result.data, cache);
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Vary", "Origin");

  const action = String(req.query?.action || "");
  try {
    if (action === "health") {
      return send(res, 200, {
        ok: true,
        app: "TopLad",
        gateway: "single-route-v1",
        updatedAt: new Date().toISOString(),
        sources: [
          { id: "dexscreener", name: "DexScreener", status: "public", role: "Pairs, liquidity, volume, swaps, quotes", url: "https://docs.dexscreener.com/api/reference" },
          { id: "geckoterminal", name: "GeckoTerminal", status: "public", role: "New pools, pool metadata and OHLCV", url: "https://apiguide.geckoterminal.com/" },
          { id: "coingecko", name: "CoinGecko", status: "public", role: "BTC, ETH and SOL market snapshot", url: "https://docs.coingecko.com/reference/introduction" },
          { id: "rugcheck", name: "RugCheck", status: "public", role: "Token risk report and authority flags", url: "https://api.rugcheck.xyz/docs" },
          { id: "kraken", name: "Kraken", status: "public", role: "BTC, ETH and SOL historical OHLC", url: "https://docs.kraken.com/api/docs/rest-api/get-ohlc-data" },
          { id: "helius", name: "Helius RPC", status: "proxied", role: "Read-only Solana wallet and mint RPC via existing backend", url: "https://www.helius.dev/docs" },
          { id: "jupiter", name: "Jupiter Swap API V2", status: process.env.JUPITER_API_KEY ? "configured" : "missing-key", role: "Fresh order quotes and managed execution after Phantom approval. Requires a private API key.", url: "https://developers.jup.ag/docs/swap/index" },
          { id: "telegram", name: "Telegram group feed", status: "available-not-enabled", role: "Existing Redis-backed group message feed. Loaded on-demand inside Intelligence when backend Redis and bot permissions are configured.", url: "https://core.telegram.org/bots/api" },
          { id: "solana-tracker", name: "Solana Tracker", status: process.env.SOLANA_TRACKER_KEY ? "configured" : "missing-key", role: "On-demand token detail, lifecycle and risk enrichment. Called only when opened in a token dossier.", url: "https://docs.solanatracker.io/" },
          { id: "birdeye", name: "Birdeye", status: (process.env.BIRDEYE_API_KEY || process.env.BIRDEYE_KEY) ? "configured" : "missing-key", role: "On-demand token overview and security checklist. OHLCV and advanced holder endpoints remain optional.", url: "https://docs.birdeye.so/" },
          { id: "cookin", name: "Cookin", status: process.env.COOKIN_API_KEY ? "configured" : "missing-key", role: "On-demand Pump.fun token lists and per-mint snapshot: launch lifecycle, holders, bundles, KOLs and cohort signals. Not polled automatically (free tier is rate-limited).", url: "https://cookin.fun/api/pumpfun" },
          { id: "pumpfun", name: "Pump.fun Developer API", status: process.env.PUMP_API_KEY ? "configured" : "missing-key", role: "Read-only public profiles, social graph, leaderboards and wallet positions. Not the Pump.fun bonding-curve market feed.", url: "https://developer.pump.fun/" },
          { id: "shrine", name: "Shrine Data API", status: "available-not-enabled", role: "Optional public Solana token updates, trades and OHLCV streams. Not connected to the terminal yet; no stream is being claimed as live.", url: "https://shrine.trade/api/" },
          { id: "bitquery", name: "Bitquery", status: "not-integrated", role: "GraphQL Solana DEX trades and streaming subscriptions. Requires an OAuth/API credential and quota review.", url: "https://docs.bitquery.io/docs/blockchain/Solana/" },
          { id: "memecoinapi", name: "MemecoinAPI", status: "metered-not-active", role: "Optional paid-per-call token, candle, wallet and safety enrichment. No paid requests are made.", url: "https://memecoinapi.com/endpoints/" },
          { id: "scanner", name: "Scanner.net", status: "metered-not-active", role: "Optional bundle and funding-wallet scans. Each uncached scan may consume credits; disabled until explicitly budgeted.", url: "https://www.scanner.net/docs/api" },
        ]
      }, "no-store");
    }

    if (action === "snapshot" && req.method === "GET") {
      const result = await upstream(BACKEND + "/api/market-snapshot");
      if (result.status >= 400) return send(res, result.status, result.data);
      if (result.data && typeof result.data === "object") result.data.mode = "LIVE_MARKET_DATA";
      return send(res, 200, result.data, "s-maxage=20, stale-while-revalidate=30");
    }
    if (action === "scanner" && req.method === "GET") {
      const result = await upstream(BACKEND + "/api/memecoin-scanner");
      if (result.status >= 400) return send(res, result.status, result.data);
      if (result.data && typeof result.data === "object") result.data.mode = "LIVE_DISCOVERY";
      return send(res, 200, result.data, "s-maxage=20, stale-while-revalidate=40");
    }
    if (action === "risk" && req.method === "GET") {
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Enter a valid Solana mint address." });
      return await backendGet("/api/token-risk", req, res, ["address"], "s-maxage=30, stale-while-revalidate=60");
    }
    if (action === "research" && req.method === "GET") {
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Enter a valid Solana mint address." });
      return await backendGet("/api/token-research", req, res, ["address"], "s-maxage=45, stale-while-revalidate=90");
    }
    if (action === "ohlcv" && req.method === "GET") {
      const mode = String(req.query?.mode || "major");
      if (mode === "pool" && !BASE58.test(String(req.query?.pool || ""))) return send(res, 400, { ok: false, error: "Invalid pool address." });
      if (mode === "major" && !["BTCUSDT", "ETHUSDT", "SOLUSDT"].includes(String(req.query?.symbol || "SOLUSDT").toUpperCase())) return send(res, 400, { ok: false, error: "Unsupported market symbol." });
      return await backendGet("/api/market-ohlcv", req, res, ["mode", "pool", "limit", "symbol", "interval"], "s-maxage=8, stale-while-revalidate=16");
    }
    if (action === "quotes" && req.method === "GET") {
      const tokens = String(req.query?.tokens || "").split(",").filter(Boolean);
      if (tokens.length > 30 || tokens.some(token => !BASE58.test(token))) return send(res, 400, { ok: false, error: "Invalid token address list." });
      return await backendGet("/api/market-quotes", req, res, ["mode", "tokens", "address", "pools"], "s-maxage=4, stale-while-revalidate=8");
    }
    if (action === "group-feed" && req.method === "GET") {
      return await backendGet("/api/group-feed", req, res, [], "no-store");
    }
    if (action === "group-token" && req.method === "GET") {
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Invalid Solana address." });
      return await backendGet("/api/group-token", req, res, ["address"], "s-maxage=15, stale-while-revalidate=30");
    }
    if (action === "solana-rpc" && req.method === "POST") {
      const method = String(req.body?.method || "");
      const params = req.body?.params;
      if (!["getBalance", "getTokenAccountsByOwner", "getTokenSupply"].includes(method) || !Array.isArray(params)) {
        return send(res, 400, { ok: false, error: "Only allow-listed read-only Solana RPC methods are available." });
      }
      const result = await upstream(BACKEND + "/api/solana-rpc", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method, params })
      });
      return send(res, result.status, result.data, "no-store");
    }
    if (action === "jupiter-order" && req.method === "GET") {
      const jupiterKey = String(process.env.JUPITER_API_KEY || "").trim();
      if (!jupiterKey) return send(res, 503, { ok: false, code: "JUPITER_API_KEY_MISSING", error: "Jupiter Swap API is not connected. Add JUPITER_API_KEY to the TopLad frontend Vercel project to enable live quotes." });
      const inputMint = String(req.query?.inputMint || "");
      const outputMint = String(req.query?.outputMint || "");
      const taker = String(req.query?.taker || "");
      const amount = String(req.query?.amount || "");
      const slippageBps = Number(req.query?.slippageBps || 100);
      if (![inputMint, outputMint, taker].every(value => BASE58.test(value)) || inputMint === outputMint || !/^\d{1,40}$/.test(amount) || BigInt(amount) <= 0n || !Number.isInteger(slippageBps) || slippageBps < 1 || slippageBps > 5000) {
        return send(res, 400, { ok: false, error: "Invalid swap order parameters." });
      }
      const qs = new URLSearchParams({ inputMint, outputMint, taker, amount, slippageBps: String(slippageBps), maxSupportedTransactionVersion: "0" });
      const headers = { "x-api-key": jupiterKey };
      const result = await upstream(JUPITER + "/order?" + qs.toString(), { headers });
      return send(res, result.status, result.data, "no-store");
    }
    if (action === "solana-tracker-token" && req.method === "GET") {
      const apiKey = String(process.env.SOLANA_TRACKER_KEY || "").trim();
      if (!apiKey) return send(res, 503, { ok: false, code: "SOLANA_TRACKER_KEY_MISSING", error: "Solana Tracker is not connected. Add SOLANA_TRACKER_KEY to this frontend Vercel project to enable on-demand token enrichment." });
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Enter a valid Solana mint address." });
      const result = await upstream("https://data.solanatracker.io/tokens/" + encodeURIComponent(address), { headers: { "x-api-key": apiKey } });
      if (result.status >= 400) return send(res, result.status, { ok: false, code: "SOLANA_TRACKER_UPSTREAM", error: result.data?.message || result.data?.error || "Solana Tracker token data unavailable." });
      return send(res, 200, { ok: true, source: "Solana Tracker Data API", updatedAt: new Date().toISOString(), data: result.data }, "no-store");
    }
    if (action === "birdeye-token" && req.method === "GET") {
      const apiKey = String(process.env.BIRDEYE_API_KEY || process.env.BIRDEYE_KEY || "").trim();
      if (!apiKey) return send(res, 503, { ok: false, code: "BIRDEYE_KEY_MISSING", error: "Birdeye is not connected. Add BIRDEYE_API_KEY to this frontend Vercel project to enable on-demand token overview and security." });
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Enter a valid Solana mint address." });
      const headers = { "X-API-KEY": apiKey, "x-chain": "solana" };
      const [overview, security] = await Promise.allSettled([
        upstream("https://public-api.birdeye.so/defi/token_overview?address=" + encodeURIComponent(address), { headers }),
        upstream("https://public-api.birdeye.so/defi/token_security?address=" + encodeURIComponent(address), { headers })
      ]);
      const failed = [overview, security].every(item => item.status === "rejected" || item.value.status >= 400);
      if (failed) return send(res, 502, { ok: false, code: "BIRDEYE_UPSTREAM", error: "Birdeye overview and security endpoints are temporarily unavailable." });
      return send(res, 200, {
        ok: true, source: "Birdeye Token Overview + Security",
        updatedAt: new Date().toISOString(),
        overview: overview.status === "fulfilled" && overview.value.status < 400 ? overview.value.data : null,
        security: security.status === "fulfilled" && security.value.status < 400 ? security.value.data : null,
        warnings: [
          overview.status !== "fulfilled" || overview.value.status >= 400 ? "Overview endpoint unavailable." : null,
          security.status !== "fulfilled" || security.value.status >= 400 ? "Security endpoint unavailable." : null
        ].filter(Boolean)
      }, "no-store");
    }

    if (action === "pump-profile" && req.method === "GET") {
      const apiKey = String(process.env.PUMP_API_KEY || "").trim();
      if (!apiKey) return send(res, 503, { ok: false, code: "PUMP_API_KEY_MISSING", error: "Pump.fun Developer API is not connected. Add PUMP_API_KEY to the TopLad frontend Vercel project for read-only profile and social data." });
      const userId = String(req.query?.userId || "").trim();
      if (!userId || userId.length > 128 || !/^[A-Za-z0-9_.-]+$/.test(userId)) return send(res, 400, { ok: false, error: "Enter a valid Pump.fun user/profile ID." });
      const result = await upstream("https://api.pump.fun/v1/users/" + encodeURIComponent(userId), { headers: { Authorization: "Bearer " + apiKey } });
      if (result.status >= 400) return send(res, result.status, { ok: false, code: "PUMP_API_UPSTREAM", error: result.data?.message || result.data?.error || "Pump.fun profile data unavailable." });
      return send(res, 200, { ok: true, source: "Pump.fun Developer API · read-only public profile", updatedAt: new Date().toISOString(), data: result.data }, "no-store");
    }

    if (action === "cookin-list" && req.method === "GET") {
      const apiKey = String(process.env.COOKIN_API_KEY || "").trim();
      if (!apiKey) return send(res, 503, { ok: false, code: "COOKIN_KEY_MISSING", error: "Cookin is not connected. Add COOKIN_API_KEY to the TopLad frontend Vercel project to enable this on-demand feed." });
      const feed = String(req.query?.feed || "new");
      if (!["new", "pumps", "graduated", "agents"].includes(feed)) return send(res, 400, { ok: false, error: "Unsupported Cookin feed." });
      const result = await upstream("https://api.cookin.fun/v1/tokens/" + feed, { headers: { Authorization: "Bearer " + apiKey } });
      if (result.status >= 400) return send(res, result.status, { ok: false, code: "COOKIN_UPSTREAM", error: result.data?.error || "Cookin token list unavailable." });
      return send(res, 200, { ok: true, source: "Cookin API · " + feed, updatedAt: new Date().toISOString(), data: Array.isArray(result.data) ? result.data : (result.data?.data || result.data?.tokens || []) }, "no-store");
    }
    if (action === "cookin-token" && req.method === "GET") {
      const apiKey = String(process.env.COOKIN_API_KEY || "").trim();
      if (!apiKey) return send(res, 503, { ok: false, code: "COOKIN_KEY_MISSING", error: "Cookin is not connected. Add COOKIN_API_KEY to the TopLad frontend Vercel project to enable this on-demand snapshot." });
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res, 400, { ok: false, error: "Enter a valid Solana mint address." });
      const fields = "meta,status,market,holders,bundles,score,cohorts,kols,signals,ratings";
      const result = await upstream("https://api.cookin.fun/v1/tokens/" + encodeURIComponent(address) + "?fields=" + encodeURIComponent(fields), { headers: { Authorization: "Bearer " + apiKey } });
      if (result.status >= 400) return send(res, result.status, { ok: false, code: "COOKIN_UPSTREAM", error: result.data?.error || "Cookin token snapshot unavailable." });
      return send(res, 200, { ok: true, source: "Cookin API token snapshot", updatedAt: new Date().toISOString(), data: result.data?.data || result.data }, "no-store");
    }

    if (action === "jupiter-execute" && req.method === "POST") {
      const jupiterKey = String(process.env.JUPITER_API_KEY || "").trim();
      if (!jupiterKey) return send(res, 503, { ok: false, code: "JUPITER_API_KEY_MISSING", error: "Jupiter Swap API is not connected. Add JUPITER_API_KEY to the TopLad frontend Vercel project before attempting a live transaction." });
      const signedTransaction = String(req.body?.signedTransaction || "");
      const requestId = String(req.body?.requestId || "");
      if (signedTransaction.length < 100 || signedTransaction.length > 30000 || !/^[A-Za-z0-9+/]+=*$/.test(signedTransaction) || requestId.length < 8 || requestId.length > 200) {
        return send(res, 400, { ok: false, error: "Signed transaction payload or Jupiter request ID is invalid." });
      }
      const headers = { "Content-Type": "application/json", "x-api-key": jupiterKey };
      const result = await upstream(JUPITER + "/execute", {
        method: "POST", headers, body: JSON.stringify({ signedTransaction, requestId })
      });
      return send(res, result.status, result.data, "no-store");
    }

    res.setHeader("Allow", "GET, POST");
    return send(res, 404, { ok: false, error: "Unknown gateway action." });
  } catch (error) {
    const message = error?.name === "AbortError" ? "Upstream request timed out." : "A connected data source is temporarily unavailable.";
    return send(res, 502, { ok: false, error: message, detail: String(error?.message || "Request failed").slice(0, 180) });
  }
};
