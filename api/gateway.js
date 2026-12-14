"use strict";

/*
 * TopLad single-route data and trade gateway.
 * Public market feeds are fetched directly from fixed provider hosts so the
 * terminal does not depend on the protected legacy backend for its core data.
 * The legacy backend is only used for the optional Telegram/Redis group feed.
 * This is not an open proxy; every action and upstream path is allow-listed.
 */
const BACKEND = (process.env.TOPLAD_BACKEND_URL || "https://toplad-trading-agent-964p.vercel.app").replace(/\/$/, "");
const JUPITER = "https://api.jup.ag/swap/v2";
const GECKO = "https://api.geckoterminal.com/api/v2";
const DEX = "https://api.dexscreener.com";
const COINGECKO = "https://api.coingecko.com/api/v3";
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const TOKEN_PROGRAMS = new Set([
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
]);
const MAJOR_PAIRS = { BTCUSDT: "XBTUSD", ETHUSDT: "ETHUSD", SOLUSDT: "SOLUSD" };
const MAJOR_INTERVALS = { "1h": 60, "4h": 240, "1d": 1440 };

function send(res, status, body, cache = "no-store") {
  res.setHeader("Cache-Control", cache);
  return res.status(status).json(body);
}
function n(value) {
  if (value === null || value === undefined || value === "") return null;
  const valueNumber = Number(value);
  return Number.isFinite(valueNumber) ? valueNumber : null;
}
function sum(a, b) {
  const x = n(a), y = n(b);
  return x === null && y === null ? null : (x || 0) + (y || 0);
}
function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
function includedMap(included) {
  return new Map((Array.isArray(included) ? included : []).map(item => [item.id, item.attributes || {}]));
}
function addressFromPool(pool, included) {
  const id = pool && pool.relationships && pool.relationships.base_token && pool.relationships.base_token.data
    ? pool.relationships.base_token.data.id || "" : "";
  return included.get(id)?.address || String(id).replace(/^solana_/, "");
}
function queryOnly(req, allowed) {
  const params = new URLSearchParams();
  for (const key of allowed) {
    const value = req.query && req.query[key];
    if (typeof value === "string" && value.length <= 2000) params.set(key, value);
  }
  return params;
}
async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { accept: "application/json", ...(options.headers || {}) }
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; }
    catch (_) {
      const error = new Error("Upstream returned a non-JSON response.");
      error.status = response.status;
      throw error;
    }
    if (!response.ok) {
      const error = new Error(data?.error?.message || data?.message || data?.error || ("Upstream HTTP " + response.status));
      error.status = response.status;
      error.retryAfter = response.headers.get("retry-after");
      throw error;
    }
    return { data, headers: response.headers, status: response.status };
  } finally {
    clearTimeout(timer);
  }
}
async function backendGet(path, req, res, allowed = [], cache = "no-store") {
  const qs = queryOnly(req, allowed).toString();
  try {
    const result = await fetchJson(BACKEND + path + (qs ? "?" + qs : ""));
    if (result.headers.get("x-toplad-cache")) res.setHeader("X-Toplad-Upstream-Cache", result.headers.get("x-toplad-cache"));
    return send(res, 200, result.data, cache);
  } catch (error) {
    return send(res, 503, {
      ok: false,
      code: "OPTIONAL_BACKEND_UNAVAILABLE",
      error: "The optional legacy Telegram/Redis service is unavailable from this protected backend deployment.",
      detail: String(error.message || "Backend unavailable").slice(0, 160)
    });
  }
}

function scoreCandidate(metrics) {
  const liq = metrics.liquidityUsd;
  const h1Volume = metrics.volume1hUsd;
  const h1Swaps = metrics.swaps1h;
  const buyRatio = metrics.buyRatio;
  const turnover = liq !== null && liq > 0 && h1Volume !== null ? h1Volume / liq : null;
  const buyers = metrics.uniqueBuyers1h;
  if (liq === null || h1Volume === null || h1Swaps === null) {
    return { score: null, gatePassed: null, turnover };
  }
  let score = 0;
  score += clamp((Math.log10(Math.max(liq, 1)) - 3) * 17, 0, 25);
  score += clamp((Math.log10(Math.max(h1Volume, 1)) - 2) * 13, 0, 20);
  score += clamp((h1Swaps / 80) * 12, 0, 12);
  if (buyRatio !== null) score += clamp((buyRatio - 0.35) * 25, 0, 10);
  if (turnover !== null) score += clamp((turnover - 0.05) * 15, 0, 10);
  if (buyers !== null) score += clamp((buyers / 30) * 8, 0, 8);
  if (metrics.change1h !== null && metrics.change1h > 0 && metrics.change1h < 30) score += 5;
  if ((metrics.change1h !== null && metrics.change1h < -20) ||
      (metrics.change6h !== null && metrics.change6h < -35) ||
      (metrics.change24h !== null && metrics.change24h < -60)) score -= 15;
  if (h1Swaps >= 8 && buyRatio !== null && buyRatio < 0.35) score -= 10;
  const checks = [liq >= 2500, h1Volume >= 500, h1Swaps >= 5];
  return {
    score: Math.round(clamp(score, 0, 100)),
    gatePassed: checks.every(Boolean),
    turnover
  };
}
function metricsFromPair(pair, poolCreatedAt) {
  const buys1 = n(pair?.txns?.h1?.buys), sells1 = n(pair?.txns?.h1?.sells);
  const swaps1 = sum(buys1, sells1);
  const metrics = {
    liquidityUsd: n(pair?.liquidity?.usd),
    volume1hUsd: n(pair?.volume?.h1),
    volume24hUsd: n(pair?.volume?.h24),
    swaps1h: swaps1,
    swaps24h: sum(n(pair?.txns?.h24?.buys), n(pair?.txns?.h24?.sells)),
    buys1h: buys1,
    sells1h: sells1,
    uniqueBuyers1h: null,
    uniqueSellers1h: null,
    buyRatio: swaps1 && swaps1 > 0 && buys1 !== null ? buys1 / swaps1 : null,
    change1h: n(pair?.priceChange?.h1),
    change6h: n(pair?.priceChange?.h6),
    change24h: n(pair?.priceChange?.h24),
    ageMinutes: poolCreatedAt ? Math.max(0, (Date.now() - Date.parse(poolCreatedAt)) / 60000) : null,
    ageHours: poolCreatedAt ? Math.max(0, (Date.now() - Date.parse(poolCreatedAt)) / 3600000) : null
  };
  const scored = scoreCandidate(metrics);
  return { ...metrics, turnover: scored.turnover, score: scored.score, gatePassed: scored.gatePassed };
}

async function getTokenPairs(addresses) {
  if (!addresses.length) return [];
  const result = await fetchJson(DEX + "/latest/dex/tokens/" + addresses.map(encodeURIComponent).join(","));
  return Array.isArray(result.data?.pairs) ? result.data.pairs.filter(pair => pair.chainId === "solana") : [];
}

async function getScanner() {
  const [poolsResult, boostsResult] = await Promise.allSettled([
    fetchJson(GECKO + "/networks/solana/new_pools?page=1&include=base_token,quote_token,dex", { headers: { accept: "application/json;version=20230302" } }),
    fetchJson(DEX + "/token-boosts/latest/v1")
  ]);
  const boosts = new Set();
  if (boostsResult.status === "fulfilled" && Array.isArray(boostsResult.value.data)) {
    boostsResult.value.data.filter(x => x?.chainId === "solana" && x.tokenAddress).forEach(x => boosts.add(x.tokenAddress));
  }
  const candidates = new Map();
  let reusedPairs = null;
  let source = "GeckoTerminal Solana new pools";
  let rawReceived = 0;
  if (poolsResult.status === "fulfilled") {
    const payload = poolsResult.value.data;
    const included = includedMap(payload.included);
    const raw = Array.isArray(payload.data) ? payload.data : [];
    rawReceived = raw.length;
    for (const pool of raw) {
      const address = addressFromPool(pool, included);
      if (!BASE58.test(address)) continue;
      const attrs = pool.attributes || {};
      const metaId = pool.relationships?.base_token?.data?.id;
      const meta = included.get(metaId) || {};
      candidates.set(address, {
        address,
        name: meta.name || attrs.name || null,
        symbol: meta.symbol || null,
        pairAddress: attrs.address || String(pool.id || "").replace(/^solana_/, "") || null,
        pairUrl: attrs.address ? "https://www.geckoterminal.com/solana/pools/" + encodeURIComponent(attrs.address) : null,
        dexId: pool.relationships?.dex?.data?.id?.replace(/^solana_/, "") || null,
        priceUsd: n(attrs.base_token_price_usd),
        marketCapUsd: n(attrs.market_cap_usd),
        fdvUsd: n(attrs.fdv_usd),
        poolCreatedAt: attrs.pool_created_at || null,
        geckoAttributes: attrs,
        promoted: boosts.has(address)
      });
    }
  }
  if (!candidates.size) {
    const profiles = await fetchJson(DEX + "/token-profiles/latest/v1");
    const addresses = [...new Set((Array.isArray(profiles.data) ? profiles.data : [])
      .filter(x => x?.chainId === "solana" && BASE58.test(x.tokenAddress || ""))
      .map(x => x.tokenAddress))].slice(0, 30);
    if (!addresses.length) throw new Error("GeckoTerminal and DexScreener discovery feeds returned no candidates.");
    const pairs = await getTokenPairs(addresses);
    reusedPairs = pairs;
    for (const pair of pairs) {
      const address = pair.baseToken?.address;
      if (!addresses.includes(address)) continue;
      const previous = candidates.get(address);
      if (previous && n(previous.geckoAttributes?.reserve_in_usd) >= (n(pair.liquidity?.usd) || 0)) continue;
      candidates.set(address, {
        address,
        name: pair.baseToken?.name || null,
        symbol: pair.baseToken?.symbol || null,
        pairAddress: pair.pairAddress || null,
        pairUrl: pair.url || null,
        dexId: pair.dexId || null,
        priceUsd: n(pair.priceUsd),
        marketCapUsd: n(pair.marketCap),
        fdvUsd: n(pair.fdv),
        poolCreatedAt: pair.pairCreatedAt ? new Date(pair.pairCreatedAt).toISOString() : null,
        pair
      });
    }
    source = "DexScreener latest Solana token profiles fallback";
    rawReceived = addresses.length;
  }
  const addresses = [...candidates.keys()].slice(0, 30);
  const pairs = reusedPairs || await getTokenPairs(addresses).catch(() => []);
  const best = new Map();
  for (const pair of pairs) {
    const address = pair.baseToken?.address;
    if (!addresses.includes(address)) continue;
    const existing = best.get(address);
    if (!existing || (n(pair.liquidity?.usd) || 0) > (n(existing.liquidity?.usd) || 0)) best.set(address, pair);
  }
  const organic = [...candidates.values()].filter(x => !x.promoted);
  const tokens = organic.map(item => {
    const pair = best.get(item.address) || item.pair || null;
    const g = item.geckoAttributes || {};
    let metrics;
    if (pair) {
      metrics = metricsFromPair(pair, item.poolCreatedAt || (pair.pairCreatedAt ? new Date(pair.pairCreatedAt).toISOString() : null));
      item.priceUsd = n(pair.priceUsd) ?? item.priceUsd;
      item.marketCapUsd = n(pair.marketCap) ?? item.marketCapUsd;
      item.fdvUsd = n(pair.fdv) ?? item.fdvUsd;
      item.pairUrl = pair.url || item.pairUrl;
      item.pairAddress = pair.pairAddress || item.pairAddress;
      item.dexId = pair.dexId || item.dexId;
    } else {
      const tx = g.transactions || {}, volume = g.volume_usd || {}, changes = g.price_change_percentage || {};
      const buys = n(tx.h1?.buys), sells = n(tx.h1?.sells), swaps = sum(buys, sells);
      const base = {
        liquidityUsd: n(g.reserve_in_usd),
        volume1hUsd: n(volume.h1),
        volume24hUsd: n(volume.h24),
        swaps1h: swaps,
        swaps24h: sum(n(tx.h24?.buys), n(tx.h24?.sells)),
        buys1h: buys,
        sells1h: sells,
        uniqueBuyers1h: n(tx.h1?.buyers),
        uniqueSellers1h: n(tx.h1?.sellers),
        buyRatio: swaps && swaps > 0 && buys !== null ? buys / swaps : null,
        change1h: n(changes.h1),
        change6h: n(changes.h6),
        change24h: n(changes.h24),
        ageMinutes: item.poolCreatedAt ? Math.max(0, (Date.now()-Date.parse(item.poolCreatedAt))/60000) : null,
        ageHours: item.poolCreatedAt ? Math.max(0, (Date.now()-Date.parse(item.poolCreatedAt))/3600000) : null
      };
      const score = scoreCandidate(base);
      metrics = { ...base, turnover:score.turnover, score:score.score, gatePassed:score.gatePassed };
    }
    const checks = [
      { key:"liquidity", label:"Liquidity ≥ $2.5k", value:metrics.liquidityUsd, passed:metrics.liquidityUsd === null ? null : metrics.liquidityUsd >= 2500 },
      { key:"volume", label:"1h volume ≥ $500", value:metrics.volume1hUsd, passed:metrics.volume1hUsd === null ? null : metrics.volume1hUsd >= 500 },
      { key:"swaps", label:"1h swaps ≥ 5", value:metrics.swaps1h, passed:metrics.swaps1h === null ? null : metrics.swaps1h >= 5 }
    ];
    return {
      address:item.address, name:item.name, symbol:item.symbol, pairUrl:item.pairUrl,
      pairAddress:item.pairAddress, priceUsd:item.priceUsd, marketCapUsd:item.marketCapUsd,
      fdvUsd:item.fdvUsd, pairCreatedAt:item.poolCreatedAt, dexId:item.dexId,
      score:metrics.score, gatePassed:metrics.gatePassed, checks,
      rejectionReasons:checks.filter(x=>x.passed===false).map(x=>x.label),
      metrics, paidBoost:false, discoverySources:[source]
    };
  }).sort((a,b) => (b.score ?? -1) - (a.score ?? -1));
  return {
    ok:true, mode:"LIVE_DISCOVERY", generatedAt:new Date().toISOString(), source,
    limits:{rawPoolsReceived:rawReceived,uniqueTokens:candidates.size,candidatesEnriched:tokens.length,promotedExcluded:candidates.size-organic.length,boostFeedStatus:boostsResult.status==="fulfilled"?"checked":"unavailable"},
    tokens,
    warnings:[
      "New pools do not necessarily mean new tokens; existing tokens can open additional pools.",
      "Discovery is a limited, paginated public snapshot, not a complete real-time launch firehose.",
      "Detected paid-boosted tokens are excluded from this organic list.",
      "Unique buyer counts are unavailable from DexScreener and remain N/A unless supplied by GeckoTerminal.",
      "Market activity is not a security audit; holder concentration, bundled supply, honeypots and liquidity locks are not completely verified.",
      "Scores are transparent heuristics, not predictions or trade recommendations."
    ]
  };
}

module.exports = async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Vary", "Origin");
  const action = String(req.query?.action || "");
  try {
    if (req.method === "GET" && action === "health") {
      return send(res, 200, {
        ok:true, app:"TopLad", gateway:"single-route-v2", updatedAt:new Date().toISOString(),
        sources:[
          {id:"dexscreener",name:"DexScreener",status:"public",role:"Pairs, liquidity, volume, swaps and price quotes.",url:"https://docs.dexscreener.com/api/reference"},
          {id:"geckoterminal",name:"GeckoTerminal",status:"public",role:"New pools, token/pool metadata and pool OHLCV.",url:"https://apiguide.geckoterminal.com/"},
          {id:"coingecko",name:"CoinGecko",status:"public",role:"BTC, ETH and SOL spot-price snapshot.",url:"https://docs.coingecko.com/reference/introduction"},
          {id:"rugcheck",name:"RugCheck",status:"public",role:"Token risk reports and authority indicators.",url:"https://api.rugcheck.xyz/docs"},
          {id:"kraken",name:"Kraken",status:"public",role:"Historical BTC, ETH and SOL spot OHLC.",url:"https://docs.kraken.com/api/docs/rest-api/get-ohlc-data"},
          {id:"helius",name:"Helius RPC",status:process.env.HELIUS_API_KEY?"configured":"public",role:"Read-only Solana wallet/mint RPC. Helius if a private key is set; public Solana RPC otherwise.",url:"https://www.helius.dev/docs"},
          {id:"jupiter",name:"Jupiter Swap API V2",status:process.env.JUPITER_API_KEY?"configured":"public",role:"Manual order quotes and signed execution; keyless low-rate access is available, while a private API key raises throughput and enables analytics.",url:"https://developers.jup.ag/docs/swap/index"},
          {id:"telegram",name:"Telegram group feed",status:"available-not-enabled",role:"Optional Redis-backed feed via the legacy SSO-protected backend. No protection settings are changed.",url:"https://core.telegram.org/bots/api"},
          {id:"solana-tracker",name:"Solana Tracker",status:process.env.SOLANA_TRACKER_KEY?"configured":"missing-key",role:"On-demand token detail/lifecycle and risk enrichment.",url:"https://docs.solanatracker.io/"},
          {id:"birdeye",name:"Birdeye",status:(process.env.BIRDEYE_API_KEY||process.env.BIRDEYE_KEY)?"configured":"missing-key",role:"On-demand token overview and security checklist.",url:"https://docs.birdeye.so/"},
          {id:"cookin",name:"Cookin",status:process.env.COOKIN_API_KEY?"configured":"missing-key",role:"On-demand Pump.fun feeds and token holder/bundle/cohort snapshot. Rate-limited; never polled automatically.",url:"https://cookin.fun/api/pumpfun"},
          {id:"pumpfun",name:"Pump.fun Developer API",status:process.env.PUMP_API_KEY?"configured":"missing-key",role:"Read-only public profile and social intelligence, not bonding-curve pricing.",url:"https://docs.pump.fun/getting-started/"},
          {id:"shrine",name:"Shrine Data API",status:"available-not-enabled",role:"Optional public Solana data streams and OHLCV. No stream is claimed until implemented.",url:"https://shrine.trade/api/"},
          {id:"bitquery",name:"Bitquery",status:"not-integrated",role:"GraphQL Solana trades and streaming; credentials and quota review required.",url:"https://docs.bitquery.io/docs/blockchain/Solana/"},
          {id:"memecoinapi",name:"MemecoinAPI",status:"metered-not-active",role:"Optional paid-per-call token/candle/wallet enrichment. Not queried or billed.",url:"https://memecoinapi.com/endpoints/"},
          {id:"scanner",name:"Scanner.net",status:"metered-not-active",role:"Optional bundle/funding scans. Disabled until a usage budget is approved.",url:"https://www.scanner.net/docs/api"}
        ]
      },"no-store");
    }

    if (req.method === "GET" && action === "snapshot") {
      const result = await fetchJson(COINGECKO + "/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true",{},9000);
      const data = result.data || {};
      return send(res,200,{
        ok:true,mode:"LIVE_MARKET_DATA",generatedAt:new Date().toISOString(),
        majors:{
          BTC:{priceUsd:n(data.bitcoin?.usd),change24h:n(data.bitcoin?.usd_24h_change)},
          ETH:{priceUsd:n(data.ethereum?.usd),change24h:n(data.ethereum?.usd_24h_change)},
          SOL:{priceUsd:n(data.solana?.usd),change24h:n(data.solana?.usd_24h_change)}
        },
        sources:{coinGecko:"ok"},
        warnings:["Public spot prices can be delayed and do not represent an executable swap quote."]
      },"s-maxage=20, stale-while-revalidate=30");
    }

    if (req.method === "GET" && action === "scanner") {
      const result = await getScanner();
      return send(res,200,result,"s-maxage=20, stale-while-revalidate=40");
    }

    if (req.method === "GET" && action === "risk") {
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
      const result = await fetchJson("https://api.rugcheck.xyz/v1/tokens/"+encodeURIComponent(address)+"/report",{},10000);
      const report = result.data || {}, token = report.token || {}, risks = Array.isArray(report.risks) ? report.risks : [];
      const danger = risks.filter(x=>String(x.level||"").toLowerCase()==="danger");
      const top = Array.isArray(report.topHolders)?report.topHolders:[];
      const score = n(report.score_normalised);
      const hasMintAuthority = Object.prototype.hasOwnProperty.call(token,"mintAuthority") || Object.prototype.hasOwnProperty.call(report,"mintAuthority");
      const hasFreezeAuthority = Object.prototype.hasOwnProperty.call(token,"freezeAuthority") || Object.prototype.hasOwnProperty.call(report,"freezeAuthority");
      const mint = Object.prototype.hasOwnProperty.call(token,"mintAuthority") ? token.mintAuthority : report.mintAuthority;
      const freeze = Object.prototype.hasOwnProperty.call(token,"freezeAuthority") ? token.freezeAuthority : report.freezeAuthority;
      const mintActive = hasMintAuthority ? Boolean(mint) : null;
      const freezeActive = hasFreezeAuthority ? Boolean(freeze) : null;
      const holderShares = top.slice(0,5).map(h=>n(h.pct));
      const top5HolderPct = holderShares.length===5 && holderShares.every(x=>x!==null) ? holderShares.reduce((s,x)=>s+x,0) : null;
      const completeAuthorityRead = hasMintAuthority && hasFreezeAuthority;
      return send(res,200,{
        ok:true,address,score,rawScore:n(report.score),
        verdict:score===null?"UNSCORED":score>40?"HIGH RISK":score>=21?"CAUTION":"LOWER RISK",
        passed:score===null||!completeAuthorityRead?null:score<21&&danger.length===0&&!mintActive&&!freezeActive,
        activeMintAuthority:mintActive,
        activeFreezeAuthority:freezeActive,
        dangerRisks:danger.slice(0,8).map(x=>({name:x.name||null,description:x.description||null})),
        riskCount:risks.length,
        top5HolderPct,
        totalHolders:n(report.totalHolders),
        totalMarketLiquidity:n(report.totalMarketLiquidity),
        insiderNetworks:n(report.graphInsidersDetected),
        checkedAt:new Date().toISOString(),source:"RugCheck public token report"
      },"s-maxage=30, stale-while-revalidate=60");
    }

    if (req.method === "GET" && action === "research") {
      const address = String(req.query?.address || "");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
      const [infoResult,pairsResult] = await Promise.allSettled([
        fetchJson(GECKO+"/networks/solana/tokens/"+encodeURIComponent(address)+"/info", {headers:{"accept":"application/json;version=20230302"}}),
        getTokenPairs([address]).then(pairs=>({data:{pairs}}))
      ]);
      const info = infoResult.status==="fulfilled"?(infoResult.value.data?.data?.attributes||{}):{};
      const pairs = pairsResult.status==="fulfilled"?(pairsResult.value.data.pairs||[]).filter(p=>p.baseToken?.address===address):[];
      pairs.sort((a,b)=>(n(b.liquidity?.usd)||0)-(n(a.liquidity?.usd)||0));
      const pair = pairs[0] || null;
      const links = [];
      const addLink=(label,url)=>{if(typeof url==="string"&&/^https:\/\//.test(url))links.push({label,url});};
      (Array.isArray(info.websites)?info.websites:[]).forEach(site=>addLink(site.label||"Website",site.url));
      addLink("X / Twitter",info.twitter_handle?"https://x.com/"+String(info.twitter_handle).replace(/^@/,""):null);
      addLink("Telegram",info.telegram_handle?"https://t.me/"+String(info.telegram_handle).replace(/^@/,""):null);
      addLink("Discord",info.discord_url);
      addLink("DexScreener",pair?.url||("https://dexscreener.com/solana/"+(pair?.pairAddress||address)));
      addLink("Solscan","https://solscan.io/token/"+address);
      addLink("RugCheck","https://rugcheck.xyz/tokens/"+address);
      return send(res,200,{
        ok:true,address,
        source:{metadata:infoResult.status==="fulfilled"?"GeckoTerminal token info":"Unavailable",market:pairsResult.status==="fulfilled"?"DexScreener":"Unavailable"},
        token:{
          name:info.name||pair?.baseToken?.name||null,symbol:info.symbol||pair?.baseToken?.symbol||null,
          description:info.description||null,imageUrl:info.image_url||null,coingeckoId:info.coingecko_coin_id||null,
          gtScore:info.gt_score??null,websites:Array.isArray(info.websites)?info.websites:[],
          twitterHandle:info.twitter_handle||null,telegramHandle:info.telegram_handle||null,discordUrl:info.discord_url||null
        },
        links,
        pair:pair?{address:pair.pairAddress||null,dexId:pair.dexId||null,url:pair.url||null,priceUsd:n(pair.priceUsd),liquidityUsd:n(pair.liquidity?.usd),volume24hUsd:n(pair.volume?.h24),fdvUsd:n(pair.fdv),marketCapUsd:n(pair.marketCap)}:null,
        warning:"Third-party metadata and social links may be incomplete, impersonated or outdated. Verify official accounts independently."
      },"s-maxage=45, stale-while-revalidate=90");
    }

    if (req.method === "GET" && action === "ohlcv") {
      const mode=String(req.query?.mode||"major");
      if (mode==="pool") {
        const pool=String(req.query?.pool||"");
        const limit=Math.min(120,Math.max(10,Number(req.query?.limit)||60));
        if (!BASE58.test(pool)) return send(res,400,{ok:false,error:"Invalid pool address."});
        const result=await fetchJson(GECKO+"/networks/solana/pools/"+encodeURIComponent(pool)+"/ohlcv/minute?aggregate=1&limit="+limit+"&currency=usd&token=base",{headers:{"accept":"application/json;version=20230302"}});
        const rows=result.data?.data?.attributes?.ohlcv_list||[];
        const candles=rows.map(x=>({time:Number(x[0])*1000,open:n(x[1]),high:n(x[2]),low:n(x[3]),close:n(x[4]),volume:n(x[5])})).filter(x=>[x.time,x.open,x.high,x.low,x.close].every(Number.isFinite)&&x.open>0&&x.high>0&&x.low>0&&x.close>0).sort((a,b)=>a.time-b.time);
        return send(res,200,{ok:true,pool,candles,updatedAt:new Date().toISOString(),source:"GeckoTerminal public pool OHLCV"},"s-maxage=8, stale-while-revalidate=16");
      }
      if (mode==="major") {
        const symbol=String(req.query?.symbol||"SOLUSDT").toUpperCase();
        const interval=String(req.query?.interval||"1h");
        if (!Object.prototype.hasOwnProperty.call(MAJOR_PAIRS,symbol)||!Object.prototype.hasOwnProperty.call(MAJOR_INTERVALS,interval)) return send(res,400,{ok:false,error:"Unsupported market or timeframe."});
        const result=await fetchJson("https://api.kraken.com/0/public/OHLC?pair="+MAJOR_PAIRS[symbol]+"&interval="+MAJOR_INTERVALS[interval],{},10000);
        if (result.data?.error?.length) throw new Error(result.data.error.join(", "));
        const source=result.data?.result||{};
        const key=Object.keys(source).find(x=>x!=="last");
        const rows=key?source[key]:[];
        const candles=(Array.isArray(rows)?rows:[]).map(x=>({time:Number(x[0])*1000,open:n(x[1]),high:n(x[2]),low:n(x[3]),close:n(x[4]),volume:n(x[6])})).filter(x=>[x.time,x.open,x.high,x.low,x.close].every(Number.isFinite)&&x.close>0);
        return send(res,200,{ok:true,source:"Kraken public spot OHLC",symbol,interval,fetchedAt:new Date().toISOString(),candles,warning:"Historical candles do not predict future performance."},"s-maxage=10, stale-while-revalidate=20");
      }
      return send(res,400,{ok:false,error:"Unsupported candle mode."});
    }

    if (req.method === "GET" && action === "quotes") {
      const mode=String(req.query?.mode||"tokens");
      if (mode==="tokens") {
        const tokens=[...new Set(String(req.query?.tokens||"").split(",").filter(Boolean))];
        if (tokens.length>30||tokens.some(x=>!BASE58.test(x))) return send(res,400,{ok:false,error:"Invalid token address list."});
        if (!tokens.length) return send(res,200,{ok:true,tokens:{},updatedAt:new Date().toISOString()});
        const out={}; let dexAvailable=true;
        try {
          const pairs=await getTokenPairs(tokens);
          for (const pair of pairs) {
            const address=pair.baseToken?.address, price=n(pair.priceUsd), liquidity=n(pair.liquidity?.usd)||0;
            if (!tokens.includes(address)||price===null||price<=0) continue;
            if (!out[address]||(liquidity>(out[address].liquidityUsd||0))) {
              out[address]={priceUsd:price,pairAddress:pair.pairAddress||null,dexUrl:pair.url||null,liquidityUsd:liquidity,
                volume1hUsd:n(pair.volume?.h1),buys1h:n(pair.txns?.h1?.buys),sells1h:n(pair.txns?.h1?.sells),
                priceChange1h:n(pair.priceChange?.h1),fdvUsd:n(pair.fdv),source:"DexScreener"};
            }
          }
        } catch (_) { dexAvailable=false; }
        const missing=tokens.filter(x=>!out[x]);
        for (let i=0;i<missing.length;i+=4) {
          await Promise.all(missing.slice(i,i+4).map(async address=>{
            try {
              const gt=await fetchJson(GECK+"/networks/solana/tokens/"+encodeURIComponent(address)+"/pools?page=1",{headers:{"accept":"application/json;version=20230302"}});
              let best=null;
              for (const pool of Array.isArray(gt.data?.data)?gt.data.data:[]) {
                const attrs=pool.attributes||{},rel=pool.relationships||{};
                const base=String(rel.base_token?.data?.id||"").replace(/^solana_/,"");
                const quote=String(rel.quote_token?.data?.id||"").replace(/^solana_/,"");
                const isBase=base===address,isQuote=quote===address;
                const price=n(isBase?attrs.base_token_price_usd:isQuote?attrs.quote_token_price_usd:null);
                const liquidity=n(attrs.reserve_in_usd);
                if (!isBase&&!isQuote||price===null||price<=0) continue;
                if (!best||((liquidity||0)>(best.liquidityUsd||0))) best={
                  priceUsd:price,pairAddress:attrs.address||String(pool.id||"").replace(/^solana_/,"")||null,
                  dexUrl:attrs.address?"https://www.geckoterminal.com/solana/pools/"+attrs.address:null,
                  liquidityUsd:liquidity,volume1hUsd:n(attrs.volume_usd?.h1),buys1h:null,sells1h:null,
                  priceChange1h:n(attrs.price_change_percentage?.h1),fdvUsd:n(attrs.fdv_usd),source:"GeckoTerminal fallback"
                };
              }
              if (best) out[address]=best;
            } catch (_) {}
          }));
        }
        const count=Object.keys(out).length;
        return send(res,200,{ok:true,tokens:out,updatedAt:new Date().toISOString(),
          source:count===tokens.length?"DexScreener / GeckoTerminal":count?"Partial · DexScreener / GeckoTerminal":"Unavailable",
          dexAvailable,missing:tokens.filter(x=>!out[x])},"s-maxage=5, stale-while-revalidate=10");
      }
      if (mode==="verify") {
        const address=String(req.query?.address||"").trim();
        if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
        const pairs=await getTokenPairs([address]);
        const candidates=pairs.filter(p=>p.baseToken?.address===address&&n(p.priceUsd)!==null).sort((a,b)=>(n(b.liquidity?.usd)||0)-(n(a.liquidity?.usd)||0));
        const pair=candidates[0];
        if (!pair) return send(res,404,{ok:false,error:"No DexScreener Solana base-token market is available for this mint."});
        const nullable=value=>value===null||value===undefined||value===""?null:n(value);
        return send(res,200,{ok:true,verifiedAt:new Date().toISOString(),source:"DexScreener token-pair snapshot",address,
          token:{name:pair.baseToken?.name||null,symbol:pair.baseToken?.symbol||null},
          pair:{address:pair.pairAddress||null,url:pair.url||null,dexId:pair.dexId||null,quoteSymbol:pair.quoteToken?.symbol||null,
            priceUsd:n(pair.priceUsd),liquidityUsd:n(pair.liquidity?.usd),volume1hUsd:n(pair.volume?.h1),volume24hUsd:n(pair.volume?.h24),
            buys1h:n(pair.txns?.h1?.buys),sells1h:n(pair.txns?.h1?.sells),buys24h:n(pair.txns?.h24?.buys),sells24h:n(pair.txns?.h24?.sells),
            priceChange1h:nullable(pair.priceChange?.h1),priceChange6h:nullable(pair.priceChange?.h6),priceChange24h:nullable(pair.priceChange?.h24),
            fdvUsd:n(pair.fdv),marketCapUsd:n(pair.marketCap),pairCreatedAt:pair.pairCreatedAt||null},
          warnings:["Market snapshots do not simulate execution or guarantee liquidity.","Transfer taxes, token-specific restrictions, priority fees, routing and MEV are not included."]
        },"s-maxage=5, stale-while-revalidate=10");
      }
      return send(res,400,{ok:false,error:"Unsupported quote mode."});
    }

    if (req.method === "GET" && action === "group-feed") return await backendGet("/api/group-feed",req,res,[],"no-store");
    if (req.method === "GET" && action === "group-token") {
      const address=String(req.query?.address||"");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Invalid Solana address."});
      return await backendGet("/api/group-token",req,res,["address"],"s-maxage=15, stale-while-revalidate=30");
    }

    if (req.method === "POST" && action === "solana-rpc") {
      const method=String(req.body?.method||"");
      const params=Array.isArray(req.body?.params)?[...req.body.params]:null;
      if (!params||!["getBalance","getTokenAccountsByOwner","getTokenSupply"].includes(method)) return send(res,400,{ok:false,error:"Only allow-listed read-only Solana RPC methods are available."});
      const first=String(params[0]||"");
      if (!BASE58.test(first)) return send(res,400,{ok:false,error:"Invalid wallet or mint address."});
      if (method==="getTokenAccountsByOwner") {
        if (!TOKEN_PROGRAMS.has(String(params[1]?.programId||""))) return send(res,400,{ok:false,error:"Unsupported token program."});
        params[2]={encoding:"jsonParsed",commitment:"confirmed"};
      } else params[1]={commitment:"confirmed"};
      const apiKey=String(process.env.HELIUS_API_KEY||"").trim();
      const provider=apiKey?"Helius":"Solana public RPC";
      const endpoint=apiKey?"https://mainnet.helius-rpc.com/?api-key="+encodeURIComponent(apiKey):"https://api.mainnet-beta.solana.com";
      const result=await fetchJson(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})},12000);
      if (result.data.error) return send(res,502,{ok:false,error:provider+" RPC error: "+String(result.data.error.message||"request failed").slice(0,150)});
      return send(res,200,{result:result.data.result,provider},"no-store");
    }

    if (req.method === "GET" && action === "jupiter-order") {
      const jupiterKey=String(process.env.JUPITER_API_KEY||"").trim();
      const inputMint=String(req.query?.inputMint||""), outputMint=String(req.query?.outputMint||"");
      const taker=String(req.query?.taker||""), amount=String(req.query?.amount||"");
      const slippageBps=Number(req.query?.slippageBps||100);
      if (![inputMint,outputMint,taker].every(x=>BASE58.test(x))||inputMint===outputMint||!/^\d{1,40}$/.test(amount)||BigInt(amount)<=0n||!Number.isInteger(slippageBps)||slippageBps<1||slippageBps>5000) return send(res,400,{ok:false,error:"Invalid swap order parameters."});
      const qs=new URLSearchParams({inputMint,outputMint,taker,amount,slippageBps:String(slippageBps),maxSupportedTransactionVersion:"0"});
      const headers={}; if (jupiterKey) headers["x-api-key"]=jupiterKey;
      const result=await fetchJson(JUPITER+"/order?"+qs.toString(),{headers});
      return send(res,200,result.data,"no-store");
    }

    if (req.method === "GET" && action === "solana-tracker-token") {
      const key=String(process.env.SOLANA_TRACKER_KEY||"").trim();
      if (!key) return send(res,503,{ok:false,code:"SOLANA_TRACKER_KEY_MISSING",error:"Add SOLANA_TRACKER_KEY to the frontend Vercel project for on-demand Solana Tracker detail."});
      const address=String(req.query?.address||"");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
      const result=await fetchJson("https://data.solanatracker.io/tokens/"+encodeURIComponent(address),{headers:{"x-api-key":key}});
      return send(res,200,{ok:true,source:"Solana Tracker Data API",updatedAt:new Date().toISOString(),data:result.data},"no-store");
    }

    if (req.method === "GET" && action === "birdeye-token") {
      const key=String(process.env.BIRDEYE_API_KEY||process.env.BIRDEYE_KEY||"").trim();
      if (!key) return send(res,503,{ok:false,code:"BIRDEYE_KEY_MISSING",error:"Add BIRDEYE_API_KEY to the frontend Vercel project for on-demand Birdeye data."});
      const address=String(req.query?.address||"");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
      const headers={"X-API-KEY":key,"x-chain":"solana"};
      const [overview,security]=await Promise.allSettled([
        fetchJson("https://public-api.birdeye.so/defi/token_overview?address="+encodeURIComponent(address),{headers}),
        fetchJson("https://public-api.birdeye.so/defi/token_security?address="+encodeURIComponent(address),{headers})
      ]);
      if ([overview,security].every(x=>x.status==="rejected")) return send(res,502,{ok:false,error:"Birdeye overview/security unavailable."});
      return send(res,200,{ok:true,source:"Birdeye Token Overview + Security",updatedAt:new Date().toISOString(),
        overview:overview.status==="fulfilled"?overview.value.data:null,security:security.status==="fulfilled"?security.value.data:null},"no-store");
    }

    if (req.method === "GET" && action === "pump-profile") {
      const key=String(process.env.PUMP_API_KEY||"").trim();
      if (!key) return send(res,503,{ok:false,code:"PUMP_API_KEY_MISSING",error:"Add PUMP_API_KEY to the frontend Vercel project for read-only Pump.fun profile data."});
      const userId=String(req.query?.userId||"").trim();
      if (!/^[A-Za-z0-9_.-]{1,128}$/.test(userId)) return send(res,400,{ok:false,error:"Enter a valid Pump.fun user/profile ID."});
      const result=await fetchJson("https://api.pump.fun/v1/users/"+encodeURIComponent(userId),{headers:{Authorization:"Bearer "+key}});
      return send(res,200,{ok:true,source:"Pump.fun Developer API · read-only public profile",updatedAt:new Date().toISOString(),data:result.data},"no-store");
    }

    if (req.method === "GET" && action === "cookin-list") {
      const key=String(process.env.COOKIN_API_KEY||"").trim();
      if (!key) return send(res,503,{ok:false,code:"COOKIN_KEY_MISSING",error:"Add COOKIN_API_KEY to the frontend Vercel project for on-demand Cookin feeds."});
      const feed=String(req.query?.feed||"new");
      if (!["new","pumps","graduated","survivors"].includes(feed)) return send(res,400,{ok:false,error:"Unsupported Cookin feed."});
      const result=await fetchJson("https://api.cookin.fun/v1/tokens/"+feed,{headers:{Authorization:"Bearer "+key}});
      return send(res,200,{ok:true,source:"Cookin API · "+feed,updatedAt:new Date().toISOString(),data:Array.isArray(result.data)?result.data:(result.data?.data||result.data?.tokens||[])},"no-store");
    }

    if (req.method === "GET" && action === "cookin-token") {
      const key=String(process.env.COOKIN_API_KEY||"").trim();
      if (!key) return send(res,503,{ok:false,code:"COOKIN_KEY_MISSING",error:"Add COOKIN_API_KEY to the frontend Vercel project for on-demand Cookin token snapshots."});
      const address=String(req.query?.address||"");
      if (!BASE58.test(address)) return send(res,400,{ok:false,error:"Enter a valid Solana mint address."});
      const result=await fetchJson("https://api.cookin.fun/v1/tokens/"+encodeURIComponent(address),{headers:{Authorization:"Bearer "+key}});
      return send(res,200,{ok:true,source:"Cookin API token snapshot",updatedAt:new Date().toISOString(),data:result.data?.data||result.data},"no-store");
    }

    if (req.method === "POST" && action === "jupiter-execute") {
      const key=String(process.env.JUPITER_API_KEY||"").trim();
      const signedTransaction=String(req.body?.signedTransaction||""), requestId=String(req.body?.requestId||"");
      if (signedTransaction.length<100||signedTransaction.length>30000||!/^[A-Za-z0-9+/]+=*$/.test(signedTransaction)||requestId.length<8||requestId.length>200) return send(res,400,{ok:false,error:"Signed transaction payload or Jupiter request ID is invalid."});
      const headers={"Content-Type":"application/json"}; if (key) headers["x-api-key"]=key;
      const result=await fetchJson(JUPITER+"/execute",{method:"POST",headers,body:JSON.stringify({signedTransaction,requestId})});
      return send(res,200,result.data,"no-store");
    }

    res.setHeader("Allow","GET, POST");
    return send(res,404,{ok:false,error:"Unknown gateway action."});
  } catch (error) {
    const message=error?.name==="AbortError"?"Upstream request timed out.":"A connected data source is temporarily unavailable.";
    const status=Number(error?.status);
    return send(res,status>=400&&status<=599?status:502,{ok:false,error:message,detail:String(error?.message||"Request failed").slice(0,180)});
  }
};
