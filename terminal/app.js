(() => {
  "use strict";
  const API = "/api/gateway";
  const SETTINGS_KEY = "toplad-workspace-settings-v1";
  const WATCH_KEY = "toplad-watchlist-v1";
  const ALERT_KEY = "toplad-alert-events-v1";
  const MAX_BACKUPS = 20;
  const $ = (id) => document.getElementById(id);
  const state = {
    page: "overview",
    health: null,
    snapshot: null,
    scan: [],
    scanSource: "N/A",
    selectedMint: "",
    selectedToken: null,
    chart: { symbol: "SOLUSDT", interval: "1h", pool: null, payload: null, ema20:true, ema50:true, refreshTimer:null },
    dossier: null,
    optional: {},
    watchlist: readJson(WATCH_KEY, []),
    alertEvents: readJson(ALERT_KEY, []),
    settings: loadSettings(),
    busy: false,
    lastWallet: null,
    walletRefreshing: false,
    refreshTimers: []
  };

  function readJson(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? fallback : v; }
    catch (_) { return fallback; }
  }

  const defaults = {
    theme: "cosmic", density: "comfortable", motion: "on",
    sound: "on", soundPack: "pixel", volume: 35,
    marketRefresh: 30000, scannerRefresh: 60000, notifications: "off",
    slippageBps: 100, maxImpact: 3,
    minLiquidity: 0, minVolume: 0, minSwaps: 0
  };

  function loadSettings() {
    const saved = readJson(SETTINGS_KEY, {});
    return Object.assign({}, defaults, saved && typeof saved === "object" ? saved : {});
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function numberOrNull(value) {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function fmtUsd(value, digits = 2) {
    const n = numberOrNull(value);
    if (n === null) return "N/A";
    return new Intl.NumberFormat("en-US", {
      style: "currency", currency: "USD",
      minimumFractionDigits: n > 0 && n < 0.01 ? 4 : 0,
      maximumFractionDigits: n > 0 && n < 0.01 ? 8 : digits
    }).format(n);
  }

  function fmtNumber(value, digits = 1) {
    const n = numberOrNull(value);
    if (n === null) return "N/A";
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n);
  }

  function fmtPct(value, digits = 2) {
    const n = numberOrNull(value);
    if (n === null) return "N/A";
    return (n > 0 ? "+" : "") + n.toFixed(digits) + "%";
  }

  function shortAddress(value) {
    const v = String(value || "");
    return v.length > 15 ? v.slice(0, 6) + "…" + v.slice(-5) : (v || "N/A");
  }

  function niceAge(minutes) {
    const n = numberOrNull(minutes);
    if (n === null || n < 0) return "N/A";
    if (n < 60) return Math.round(n) + "m";
    if (n < 1440) return (n / 60).toFixed(1) + "h";
    return (n / 1440).toFixed(1) + "d";
  }

  function qs(action, params = {}) {
    const query = new URLSearchParams({ action });
    Object.entries(params).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== "") query.set(k, String(v));
    });
    return API + "?" + query.toString();
  }

  async function request(action, params = {}, options = {}) {
    const response = await fetch(qs(action, params), {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : {},
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
      credentials: "same-origin"
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok || data.ok === false) {
      const message = data.error || data.message || ("Request failed · HTTP " + response.status);
      const err = new Error(message);
      err.status = response.status;
      err.code = data.code || "";
      throw err;
    }
    return data;
  }

  function toast(message, type = "info", attention = false) {
    const region = $("toast-region");
    if (!region) return;
    const el = document.createElement("div");
    el.className = "toast " + (type === "success" ? "success" : type === "error" ? "error" : "");
    const mark = document.createElement("span");
    mark.className = "toast-mark";
    mark.textContent = type === "success" ? "✓" : type === "error" ? "!" : "✳";
    const text = document.createElement("span");
    text.textContent = message;
    el.append(mark, text);
    region.append(el);
    if (attention) TopLadAudio.play("alert");
    window.setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateY(8px)"; window.setTimeout(() => el.remove(), 250); }, 4200);
  }

  const TopLadAudio = (() => {
    let context = null;
    let unlocked = false;
    function ensure() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      try {
        context = context || new Ctx();
        if (context.state === "suspended") context.resume();
        unlocked = true;
        return true;
      } catch (_) { return false; }
    }
    function play(type) {
      if (state.settings.sound !== "on" || state.settings.soundPack === "off" || Number(state.settings.volume) <= 0) return;
      if (!unlocked && !ensure()) return;
      try {
        const pixel = state.settings.soundPack === "pixel";
        const volume = Math.min(0.055, Math.max(0, Number(state.settings.volume || 0) / 100 * 0.06));
        let notes = [760];
        let wave = pixel ? "square" : "sine";
        if (type === "click") notes = pixel ? [740] : [660];
        if (type === "trade") notes = pixel ? [660, 880, 1175] : [523, 784, 1046];
        if (type === "alert") notes = pixel ? [880, 659, 880] : [660, 520, 660];
        if (type === "success") notes = pixel ? [784, 988] : [660, 880];
        const now = context.currentTime;
        notes.forEach((frequency, index) => {
          const osc = context.createOscillator();
          const gain = context.createGain();
          const start = now + index * (type === "click" ? 0 : 0.105);
          const duration = type === "click" ? 0.065 : 0.17;
          osc.type = wave;
          osc.frequency.setValueAtTime(frequency, start);
          osc.frequency.exponentialRampToValueAtTime(Math.max(100, frequency * 0.87), start + duration);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
          osc.connect(gain); gain.connect(context.destination);
          osc.start(start); osc.stop(start + duration + 0.02);
        });
      } catch (_) {}
    }
    return { ensure, play };
  })();

  function pageTitle(page) {
    const labels = { overview:"Overview", scanner:"Scanner", charts:"Charts", portfolio:"Portfolio", trade:"Trade", intelligence:"Intelligence", alerts:"Alerts", settings:"Settings" };
    return labels[page] || "Overview";
  }

  function setPage(page) {
    if (!document.querySelector('[data-page-panel="' + page + '"]')) return;
    state.page = page;
    document.querySelectorAll("[data-page-panel]").forEach(el => el.classList.toggle("active", el.dataset.pagePanel === page));
    document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.page === page));
    $("page-title").textContent = pageTitle(page);
    if (state.chart.refreshTimer) { window.clearInterval(state.chart.refreshTimer); state.chart.refreshTimer = null; }
    if (page === "charts") {
      loadChart();
      state.chart.refreshTimer = window.setInterval(() => { if (!document.hidden && state.page === "charts") loadChart(); }, 60000);
    }
    if (page === "alerts") refreshWatchlist();
    if (page === "portfolio") updatePortfolioStatus();
    TopLadAudio.play("click");
    window.scrollTo({ top: 0, behavior: state.settings.motion === "off" ? "auto" : "smooth" });
  }

  function applySettings() {
    document.body.classList.toggle("theme-ice", state.settings.theme === "ice");
    document.body.classList.toggle("theme-ember", state.settings.theme === "ember");
    document.body.classList.toggle("density-compact", state.settings.density === "compact");
    document.body.classList.toggle("motion-reduced", state.settings.motion === "reduced");
    document.body.classList.toggle("motion-off", state.settings.motion === "off");
    document.documentElement.style.setProperty("--violet", state.settings.theme === "ice" ? "#92c5ed" : state.settings.theme === "ember" ? "#e59b70" : "#ad7cff");
  }

  function backupCurrentSettings() {
    const backups = readJson(SETTINGS_KEY + ":backups", []);
    const snapshot = {
      savedAt: new Date().toISOString(),
      settings: state.settings,
      watchlist: state.watchlist,
      alertEvents: state.alertEvents
    };
    backups.unshift(snapshot);
    localStorage.setItem(SETTINGS_KEY + ":backups", JSON.stringify(backups.slice(0, MAX_BACKUPS)));
  }

  function writeSettings(withBackup = true) {
    if (withBackup && localStorage.getItem(SETTINGS_KEY)) backupCurrentSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    localStorage.setItem(WATCH_KEY, JSON.stringify(state.watchlist));
    localStorage.setItem(ALERT_KEY, JSON.stringify(state.alertEvents));
    applySettings();
  }

  function populateSettings() {
    const map = {
      "setting-theme":"theme", "setting-density":"density", "setting-motion":"motion",
      "setting-sound":"sound", "setting-sound-pack":"soundPack", "setting-volume":"volume",
      "setting-market-refresh":"marketRefresh", "setting-scanner-refresh":"scannerRefresh",
      "setting-notifications":"notifications", "setting-slippage":"slippageBps", "setting-impact":"maxImpact"
    };
    Object.entries(map).forEach(([id, key]) => { if ($(id)) $(id).value = String(state.settings[key]); });
    $("sound-volume-value").textContent = Number(state.settings.volume) + "%";
    $("sound-icon").textContent = state.settings.sound === "on" ? "♫" : "×";
    $("settings-saved").textContent = localStorage.getItem(SETTINGS_KEY) ? "Saved on this device" : "Default preferences";
  }

  function collectSettings() {
    state.settings = {
      ...state.settings,
      theme: $("setting-theme").value,
      density: $("setting-density").value,
      motion: $("setting-motion").value,
      sound: $("setting-sound").value,
      soundPack: $("setting-sound-pack").value,
      volume: Number($("setting-volume").value),
      marketRefresh: Number($("setting-market-refresh").value),
      scannerRefresh: Number($("setting-scanner-refresh").value),
      notifications: $("setting-notifications").value,
      slippageBps: Number($("setting-slippage").value),
      maxImpact: Number($("setting-impact").value)
    };
  }

  function saveSettingsFromUi() {
    collectSettings();
    writeSettings(true);
    $("settings-saved").textContent = "Saved · " + new Date().toLocaleTimeString();
    $("settings-feedback").textContent = "Saved on this device. A recovery snapshot was created before the change.";
    $("sound-icon").textContent = state.settings.sound === "on" ? "♫" : "×";
    startRefreshLoops();
    toast("Workspace settings saved with a recovery snapshot.", "success");
  }

  function exportBackup() {
    const payload = {
      format: "toplad-workspace-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      watchlist: state.watchlist,
      alertEvents: state.alertEvents
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "toplad-workspace-backup-" + new Date().toISOString().slice(0,10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    $("settings-feedback").textContent = "Backup exported. Store the JSON file somewhere safe.";
  }

  async function importBackup(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast("Backup file is too large.", "error"); return; }
    try {
      const payload = JSON.parse(await file.text());
      if (!payload || payload.format !== "toplad-workspace-backup" || payload.version !== 1 ||
          !payload.settings || typeof payload.settings !== "object" ||
          !Array.isArray(payload.watchlist) || !Array.isArray(payload.alertEvents)) {
        throw new Error("This is not a valid TopLad workspace backup.");
      }
      backupCurrentSettings();
      state.settings = Object.assign({}, defaults, payload.settings);
      state.watchlist = payload.watchlist.filter(x => x && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(x.mint || "")));
      state.alertEvents = payload.alertEvents.slice(0, 200);
      writeSettings(false); populateSettings(); renderAlertHistory(); renderWatchlist();
      $("settings-feedback").textContent = "Backup imported and saved locally.";
      toast("Workspace backup restored.", "success");
    } catch (error) {
      $("settings-feedback").textContent = error.message;
      toast(error.message, "error", true);
    }
  }

  function restorePrevious() {
    const backups = readJson(SETTINGS_KEY + ":backups", []);
    if (!backups.length) { $("settings-feedback").textContent = "No previous recovery snapshot is stored on this device."; return; }
    const previous = backups[0];
    if (!previous || !previous.settings) { $("settings-feedback").textContent = "The previous backup could not be read."; return; }
    const current = {
      savedAt: new Date().toISOString(),
      settings: state.settings, watchlist: state.watchlist, alertEvents: state.alertEvents
    };
    const nextBackups = [current].concat(backups.slice(1));
    state.settings = Object.assign({}, defaults, previous.settings);
    state.watchlist = Array.isArray(previous.watchlist) ? previous.watchlist : [];
    state.alertEvents = Array.isArray(previous.alertEvents) ? previous.alertEvents : [];
    localStorage.setItem(SETTINGS_KEY + ":backups", JSON.stringify(nextBackups.slice(0, MAX_BACKUPS)));
    writeSettings(false); populateSettings(); renderWatchlist(); renderAlertHistory();
    $("settings-feedback").textContent = "Restored previous snapshot from " + new Date(previous.savedAt).toLocaleString() + ".";
    toast("Previous workspace settings restored.", "success");
  }

  async function loadHealth() {
    try {
      state.health = await request("health");
      renderSourceHealth();
      renderSourceRegistry();
      return state.health;
    } catch (error) {
      state.health = null;
      $("system-live-label").textContent = "GATEWAY OFFLINE";
      $("source-health-label").textContent = "Unavailable";
      $("overview-source-health").innerHTML = '<div class="empty-state compact">Gateway unavailable · ' + escapeHtml(error.message) + '</div>';
      $("source-registry").innerHTML = '<div class="empty-state">Source registry unavailable. Recheck the API gateway deployment.</div>';
      return null;
    }
  }

  function sourceIsActive(status) {
    return ["public", "proxied", "configured"].includes(String(status || "").toLowerCase());
  }

  function sourceState(status) {
    const s = String(status || "").toLowerCase();
    if (sourceIsActive(s)) return "active";
    if (s.includes("missing") || s.includes("key")) return "missing";
    if (s.includes("metered")) return "inactive";
    return "inactive";
  }

  function statusLabel(status) {
    const s = String(status || "").toLowerCase();
    if (s === "public") return "PUBLIC ACCESS";
    if (s === "proxied") return "OPTIONAL PROXY";
    if (s === "configured") return "KEY CONFIGURED";
    if (s === "missing-key") return "KEY MISSING";
    if (s === "available-not-enabled") return "AVAILABLE · OFF";
    if (s === "metered-not-active") return "METERED · OFF";
    return "NOT INTEGRATED";
  }

  function updateTradeProviderState() {
    const sources = state.health && Array.isArray(state.health.sources) ? state.health.sources : [];
    const jupiter = sources.find(source => source.id === "jupiter");
    const ready = Boolean(jupiter && (jupiter.status === "configured" || jupiter.status === "public"));
    const quoteButton = $("live-swap-quote-button");
    if (quoteButton) quoteButton.disabled = !ready;
    if (!ready) {
      $("trade-execution-status").textContent = "JUPITER ACCESS UNAVAILABLE";
      $("live-swap-status").textContent = "Jupiter access could not be confirmed. Check the gateway connection and retry; the live quote button stays disabled until access is available.";
    } else {
      $("trade-execution-status").textContent = connectedWalletAddress() ? "WALLET CONNECTED" : "AWAITING WALLET";
      if (quoteButton) quoteButton.title = "Request a fresh Jupiter V2 order.";
    }
  }

  function renderSourceHealth() {
    const sources = state.health && Array.isArray(state.health.sources) ? state.health.sources : [];
    const active = sources.filter(s => sourceIsActive(s.status)).length;
    $("system-source-count").textContent = active + " accessible / " + sources.length + " sources";
    $("system-live-label").textContent = active ? "ACCESS READY" : "ACCESS LIMITED";
    $("system-bar-fill").style.width = (sources.length ? Math.round(active / sources.length * 100) : 0) + "%";
    $("source-health-label").textContent = active + " / " + sources.length + " accessible";
    updateTradeProviderState();
    const visible = sources.slice(0, 8);
    $("overview-source-health").innerHTML = visible.map(s => {
      const st = sourceState(s.status);
      return '<div class="health-row"><i class="health-dot ' + st + '"></i><span class="health-name">' +
        escapeHtml(s.name) + '</span><span class="health-state ' + st + '">' + escapeHtml(statusLabel(s.status)) + '</span></div>';
    }).join("") || '<div class="empty-state compact">No source health data.</div>';
    const notices = [];
    const missing = sources.filter(s => !sourceIsActive(s.status));
    missing.slice(0, 3).forEach(s => notices.push(s.name + " · " + statusLabel(s.status)));
    if (missing.length > 3) notices.push((missing.length - 3) + " additional sources are not configured.");
    if (!missing.length) notices.push("Access is configured for these sources; actual freshness is shown on each page. This panel is not a continuous uptime probe.");
    $("overview-notices").innerHTML = notices.map((n, i) =>
      '<div class="notice-row"><i class="notice-dot ' + (i === 0 && missing.length ? "" : "neutral") + '"></i><span>' + escapeHtml(n) + '</span></div>'
    ).join("");
  }

  function renderSourceRegistry() {
    const sources = state.health && Array.isArray(state.health.sources) ? state.health.sources : [];
    const active = sources.filter(s => sourceIsActive(s.status)).length;
    $("registry-summary").textContent = active + " public / configured · " + (sources.length - active) + " optional / disconnected";
    $("source-registry").innerHTML = sources.map(s => {
      const st = sourceState(s.status);
      return '<article class="source-card"><i class="health-dot ' + st + '"></i><div class="source-copy"><b>' +
        escapeHtml(s.name) + '</b><small>' + escapeHtml(s.role || "") + '</small></div><span class="source-status ' + st + '">' +
        escapeHtml(statusLabel(s.status)) + '</span><a href="' + escapeHtml(s.url || "#") + '" target="_blank" rel="noopener noreferrer">DOCS ↗</a></article>';
    }).join("") || '<div class="empty-state">No sources registered.</div>';
  }

  async function loadSnapshot(silent = false) {
    try {
      const data = await request("snapshot");
      state.snapshot = data;
      renderMajors();
      renderMomentum();
      $("snapshot-stamp").textContent = "Updated " + new Date(data.generatedAt || Date.now()).toLocaleTimeString();
      return data;
    } catch (error) {
      $("snapshot-stamp").textContent = "Feed unavailable";
      if (!silent) toast("Market snapshot unavailable · " + error.message, "error");
      return null;
    }
  }

  function renderMajors() {
    const majors = state.snapshot && state.snapshot.majors ? state.snapshot.majors : {};
    const keys = [{ key:"BTC", label:"BITCOIN", sym:"BTC", icon:"₿" }, { key:"ETH", label:"ETHEREUM", sym:"ETH", icon:"Ξ" }, { key:"SOL", label:"SOLANA", sym:"SOL", icon:"◎" }];
    $("major-assets").innerHTML = keys.map(item => {
      const m = majors[item.key] || {};
      const price = numberOrNull(m.priceUsd);
      const change = numberOrNull(m.change24h);
      const cls = change === null ? "neutral" : change >= 0 ? "positive" : "negative";
      return '<article class="market-card"><div class="market-top"><span class="market-symbol"><i class="coin-mark">' + item.icon + '</i>' + item.label + '</span><span>' + item.sym + '</span></div>' +
        '<div class="market-value"><strong>' + fmtUsd(price, 2) + '</strong><span class="market-change ' + cls + '">' + fmtPct(change) + '</span></div>' +
        '<div class="market-bottom"><span>24H CHANGE</span><span>CoinGecko · ' + (price === null ? "N/A" : "LIVE SNAPSHOT") + '</span></div></article>';
    }).join("");
  }

  function renderMomentum() {
    const majors = state.snapshot && state.snapshot.majors ? state.snapshot.majors : {};
    const entries = ["BTC","ETH","SOL"].map(sym => [sym, numberOrNull(majors[sym] && majors[sym].change24h)]);
    $("momentum-bars").innerHTML = entries.map(([sym, val]) => {
      const amount = val === null ? 0 : Math.min(100, Math.abs(val) * 2.5 + 3);
      const color = val === null ? "var(--muted-2)" : val >= 0 ? "var(--green)" : "var(--red)";
      return '<div class="momentum-item"><div class="momentum-top"><span>' + sym + '</span><b style="color:' + color + '">' + fmtPct(val) + '</b></div><div class="momentum-track"><i style="width:' + amount + '%;background:' + color + '"></i></div></div>';
    }).join("");
  }

  function scannerMetrics(token) {
    return token && token.metrics && typeof token.metrics === "object" ? token.metrics : {};
  }

  async function loadScanner(silent = false) {
    try {
      const data = await request("scanner");
      state.scan = Array.isArray(data.tokens) ? data.tokens : [];
      state.scanSource = data.source || "N/A";
      state.scanGeneratedAt = data.generatedAt || null;
      state.scanStale = Boolean(data.stale);
      $("scanner-stamp").textContent = (state.scanStale ? "Cached snapshot · " : "Updated · ") +
        (data.generatedAt ? new Date(data.generatedAt).toLocaleTimeString() : "timestamp N/A");
      $("scanner-source").textContent = state.scanSource + (state.scanStale ? " · STALE" : "");
      renderScanner();
      renderOverviewDiscovery();
      return data;
    } catch (error) {
      $("scanner-stamp").textContent = "Scanner unavailable";
      $("scanner-rows").innerHTML = '<tr><td colspan="13" class="empty-cell">Live scanner unavailable · ' + escapeHtml(error.message) + '</td></tr>';
      if (!silent) toast("Scanner feed unavailable · " + error.message, "error", true);
      return null;
    }
  }

  function matchesFilters(token) {
    const m = scannerMetrics(token);
    const search = ($("scanner-search").value || "").trim().toLowerCase();
    if (search && !(String(token.name || "").toLowerCase().includes(search) ||
        String(token.symbol || "").toLowerCase().includes(search) ||
        String(token.address || "").toLowerCase().includes(search))) return false;
    const liq = numberOrNull(m.liquidityUsd);
    const vol = numberOrNull(m.volume1hUsd);
    const vol24 = numberOrNull(m.volume24hUsd);
    const swaps = numberOrNull(m.swaps1h);
    const buyers = numberOrNull(m.uniqueBuyers1h);
    const age = numberOrNull(m.ageMinutes);
    const score = numberOrNull(token.score);
    const minLiq = Number($("filter-liquidity").value);
    const minVol = Number($("filter-volume").value);
    const minVol24 = Number($("filter-volume24").value);
    const minSwaps = Number($("filter-swaps").value);
    const minBuyers = Number($("filter-buyers").value);
    const maxAge = Number($("filter-age").value);
    const minScore = Number($("filter-score").value);
    if (minLiq && (liq === null || liq < minLiq)) return false;
    if (minVol && (vol === null || vol < minVol)) return false;
    if (minVol24 && (vol24 === null || vol24 < minVol24)) return false;
    if (minSwaps && (swaps === null || swaps < minSwaps)) return false;
    if (minBuyers && (buyers === null || buyers < minBuyers)) return false;
    if (maxAge && (age === null || age > maxAge)) return false;
    if (minScore && (score === null || score < minScore)) return false;
    return true;
  }

  function renderScanner() {
    const tokens = state.scan.filter(matchesFilters);
    $("scanner-count").textContent = tokens.length + " results · " + state.scan.length + " raw candidates";
    $("scanner-summary").innerHTML = "<span>" + tokens.length + " matching candidates</span><span>" +
      (state.scanStale ? "Cached snapshot · check timestamp." : "Fields without upstream values remain N/A; scores are heuristics, not trade advice.") + "</span>";
    if (!tokens.length) {
      $("scanner-rows").innerHTML = '<tr><td colspan="13" class="empty-cell">' + (state.scan.length ? "No tokens match the selected filters." : "No live candidates returned by the source.") + '</td></tr>';
      return;
    }
    $("scanner-rows").innerHTML = tokens.map(t => {
      const m = scannerMetrics(t);
      const score = numberOrNull(t.score);
      const change1 = numberOrNull(m.change1h);
      const change24 = numberOrNull(m.change24h);
      const age = niceAge(m.ageMinutes);
      const pass = t.gatePassed === true;
      const cls1 = change1 === null ? "neutral" : change1 >= 0 ? "positive" : "negative";
      const cls24 = change24 === null ? "neutral" : change24 >= 0 ? "positive" : "negative";
      return '<tr><td><div class="table-token"><i class="token-avatar">' + escapeHtml(String(t.symbol || "?").slice(0,1)) + '</i><div><b>' +
        escapeHtml(t.name || "N/A") + '</b><small>' + escapeHtml(t.symbol || "N/A") + ' · ' + escapeHtml(shortAddress(t.address)) + '</small></div></div></td>' +
        '<td>' + (t.priceUsd == null ? "N/A" : fmtUsd(t.priceUsd, 8)) + '</td>' +
        '<td>' + fmtUsd(t.marketCapUsd, 0) + '</td><td>' + fmtUsd(m.liquidityUsd, 0) + '</td>' +
        '<td>' + fmtUsd(m.volume1hUsd, 0) + '</td><td>' + fmtUsd(m.volume24hUsd, 0) + '</td>' +
        '<td>' + fmtNumber(m.swaps1h, 0) + '</td><td>' + fmtNumber(m.uniqueBuyers1h, 0) + '</td>' +
        '<td class="' + cls1 + '">' + fmtPct(change1) + '</td><td class="' + cls24 + '">' + fmtPct(change24) + '</td>' +
        '<td>' + age + '</td><td><span class="quality-pill ' + (pass ? "good" : score === null ? "" : "warn") + '">' +
        (score === null ? "N/A" : score + " / 100") + '</span></td>' +
        '<td><div class="table-actions"><button class="mini-action" type="button" data-inspect="' + escapeHtml(t.address) + '">Inspect</button><button class="mini-action" type="button" data-watch-add="' + escapeHtml(t.address) + '">Watch</button></div></td></tr>';
    }).join("");
  }
  function renderOverviewDiscovery() {
    const tokens = state.scan.slice(0, 5);
    if (!tokens.length) {
      $("overview-discovery").innerHTML = '<div class="empty-state">No candidates returned. Refresh the scanner to retry.</div>';
      return;
    }
    $("overview-discovery").innerHTML = tokens.map(t => {
      const m = scannerMetrics(t);
      const liq = fmtUsd(m.liquidityUsd, 0);
      const vol = fmtUsd(m.volume1hUsd, 0);
      const score = numberOrNull(t.score);
      return '<div class="discovery-row"><div class="token-identity"><i class="token-avatar">' + escapeHtml(String(t.symbol || "?").slice(0,1)) +
        '</i><div><b>' + escapeHtml(t.name || "N/A") + '</b><small>' + escapeHtml(t.symbol || "N/A") + ' · ' + escapeHtml(shortAddress(t.address)) + '</small></div></div>' +
        '<div class="data-cell"><small>LIQUIDITY</small><b>' + liq + '</b></div><div class="data-cell"><small>VOL 1H</small><b>' + vol + '</b></div>' +
        '<div class="data-cell"><small>AGE</small><b>' + niceAge(m.ageMinutes) + '</b></div><span class="quality-pill ' + (t.gatePassed ? "good" : "warn") + '">' +
        (score === null ? "N/A" : "Score " + score) + '</span></div>';
    }).join("");
  }

  function openDossierFromMint(mint, token) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(mint || ""))) {
      toast("A valid Solana mint address is required.", "error");
      return;
    }
    state.selectedMint = mint;
    state.selectedToken = token || state.scan.find(x => x.address === mint) || null;
    setPage("intelligence");
    $("token-lookup-address").value = mint;
    loadDossier(mint);
  }

  function drawChart(payload, sourceLabel) {
    const svg = $("price-chart");
    const empty = $("chart-stage").querySelector(".chart-empty");
    const candles = Array.isArray(payload && payload.candles) ? payload.candles : [];
    if (!candles.length) {
      svg.hidden = true;
      empty.hidden = false;
      empty.innerHTML = '<span class="chart-empty-mark">⌁</span><strong>No candle data returned</strong><span>The source did not return OHLCV bars for this market or timeframe.</span>';
      $("chart-candle-count").textContent = "0 candles";
      return;
    }
    const width = 1000, height = 420, left = 68, right = 26, top = 26, bottom = 52;
    const chartW = width - left - right, chartH = height - top - bottom;
    let low = Infinity, high = -Infinity;
    candles.forEach(c => { low = Math.min(low, Number(c.low)); high = Math.max(high, Number(c.high)); });
    if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high <= 0) {
      svg.hidden = true; empty.hidden = false; empty.innerHTML = "<strong>OHLCV values are invalid</strong><span>No synthetic candles were drawn.</span>"; return;
    }
    const pad = (high - low) * .06 || high * .002;
    low = Math.max(0, low - pad); high = high + pad;
    const range = high - low || 1;
    const y = (v) => top + (high - Number(v)) / range * chartH;
    const step = chartW / candles.length;
    const bodyW = Math.max(2, Math.min(12, step * .62));
    let out = "";
    for (let i = 0; i <= 4; i++) {
      const val = high - range * i / 4, yy = top + chartH * i / 4;
      out += '<line class="chart-grid-line" x1="' + left + '" y1="' + yy + '" x2="' + (width-right) + '" y2="' + yy + '"></line>';
      out += '<text class="chart-axis-text" x="' + (left-8) + '" y="' + (yy+4) + '" text-anchor="end">' + escapeHtml(fmtNumber(val, val < 1 ? 6 : 2)) + '</text>';
    }
    const volMax = Math.max(...candles.map(c => Number(c.volume) || 0), 0);
    candles.forEach((c, i) => {
      const x = left + step * i + step / 2;
      const open = Number(c.open), close = Number(c.close), highV = Number(c.high), lowV = Number(c.low);
      if (![open,close,highV,lowV].every(Number.isFinite)) return;
      const up = close >= open, cls = up ? "up" : "down";
      const yTop = Math.min(y(open), y(close));
      const bodyH = Math.max(1.5, Math.abs(y(open)-y(close)));
      out += '<line class="chart-wick-' + cls + '" x1="' + x + '" y1="' + y(highV) + '" x2="' + x + '" y2="' + y(lowV) + '"></line>';
      out += '<rect class="chart-candle-' + cls + '" x="' + (x-bodyW/2) + '" y="' + yTop + '" width="' + bodyW + '" height="' + bodyH + '" rx="1"></rect>';
      if (volMax > 0) {
        const vH = (Number(c.volume) || 0) / volMax * 35;
        out += '<rect x="' + (x-bodyW/2) + '" y="' + (height-12-vH) + '" width="' + bodyW + '" height="' + vH + '" fill="' + (up ? "rgba(105,232,176,.23)" : "rgba(255,120,142,.23)") + '"></rect>';
      }
    });
    function emaPoints(period) {
      if (candles.length < period) return "";
      const multiplier = 2 / (period + 1);
      const closes = candles.map(c => Number(c.close));
      let average = closes.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
      const points = [];
      for (let index = period - 1; index < closes.length; index++) {
        if (index > period - 1) average = closes[index] * multiplier + average * (1 - multiplier);
        const x = left + step * index + step / 2;
        points.push(x.toFixed(2) + "," + y(average).toFixed(2));
      }
      return points.join(" ");
    }
    if (state.chart.ema20) {
      const points = emaPoints(20);
      if (points) out += '<polyline class="chart-ema20" points="' + points + '"></polyline>';
    }
    if (state.chart.ema50) {
      const points = emaPoints(50);
      if (points) out += '<polyline class="chart-ema50" points="' + points + '"></polyline>';
    }
    const labelCount = Math.min(5, candles.length);
    for (let i=0;i<labelCount;i++) {
      const index = Math.round(i*(candles.length-1)/Math.max(1,labelCount-1));
      const t = Number(candles[index].time);
      const label = Number.isFinite(t) ? new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric"}) : "";
      const x = left + step*index + step/2;
      out += '<text class="chart-axis-text" x="' + x + '" y="' + (height-2) + '" text-anchor="middle">' + escapeHtml(label) + '</text>';
    }
    svg.innerHTML = out;
    svg.hidden = false; empty.hidden = true;
    const last = candles[candles.length-1];
    const first = candles[0];
    const previous = candles.length > 1 ? candles[candles.length-2] : null;
    const change = previous && Number(previous.close) > 0 ? (Number(last.close)/Number(previous.close)-1)*100 : null;
    const totalVol = candles.reduce((sum,c)=>sum+(Number(c.volume)||0),0);
    $("chart-metrics").innerHTML = [
      ["LAST CLOSE",fmtUsd(last.close,6)],["BAR CHANGE",fmtPct(change)],
      ["HIGH",fmtUsd(high,6)],["LOW",fmtUsd(low,6)],["VOLUME",fmtNumber(totalVol,2)]
    ].map(x=>'<div><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");
    $("chart-candle-count").textContent = candles.length + " actual candles";
    $("chart-stamp").textContent = "Updated " + new Date(payload.fetchedAt || payload.updatedAt || Date.now()).toLocaleTimeString() + " · " + sourceLabel;
    $("chart-market-source").textContent = sourceLabel;
  }

  async function loadChart() {
    const pool = state.chart.pool || "";
    const symbol = $("chart-symbol").value || "SOLUSDT";
    const interval = $("chart-timeframe").value || "1h";
    state.chart.symbol = symbol; state.chart.interval = interval;
    $("chart-market-name").textContent = pool ? "SOLANA TOKEN POOL" : symbol.replace("USDT"," / USD");
    $("chart-symbol-icon").textContent = pool ? "◈" : symbol.slice(0,1);
    $("chart-stage").querySelector(".chart-empty").hidden = false;
    $("chart-stage").querySelector(".chart-empty").innerHTML = '<span class="chart-empty-mark">⌁</span><strong>Loading genuine OHLCV data…</strong><span>Requesting upstream candles. No placeholders are used.</span>';
    $("price-chart").hidden = true;
    try {
      const data = pool
        ? await request("ohlcv", { mode:"pool", pool, limit:120 })
        : await request("ohlcv", { mode:"major", symbol, interval });
      state.chart.payload = data;
      drawChart(data, data.source || (pool ? "GeckoTerminal pool OHLCV" : "Kraken public OHLC"));
    } catch (error) {
      state.chart.payload = null;
      $("chart-stage").querySelector(".chart-empty").hidden = false;
      $("chart-stage").querySelector(".chart-empty").innerHTML = '<span class="chart-empty-mark">⌁</span><strong>Chart data unavailable</strong><span>' + escapeHtml(error.message) + '</span>';
      $("price-chart").hidden = true;
      $("chart-stamp").textContent = "Source unavailable";
      toast("OHLCV source unavailable · " + error.message, "error");
    }
  }

  function addPoolChart(pool) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(pool || ""))) {
      toast("A valid GeckoTerminal pool address is required for candle data.", "error"); return;
    }
    state.chart.pool = pool;
    $("chart-pool").value = pool;
    setPage("charts");
    loadChart();
  }

  async function loadDossier(mint) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(mint || ""))) return;
    state.selectedMint = mint;
    $("dossier-status").textContent = "Fetching metadata, market snapshot and RugCheck report…";
    $("token-dossier").innerHTML = '<div class="panel"><div class="empty-state">Loading live token dossier…</div></div>';
    const jobs = await Promise.allSettled([
      request("research", { address: mint }),
      request("risk", { address: mint }),
      request("quotes", { mode:"verify", address:mint })
    ]);
    const research = jobs[0].status === "fulfilled" ? jobs[0].value : null;
    const risk = jobs[1].status === "fulfilled" ? jobs[1].value : null;
    const quote = jobs[2].status === "fulfilled" ? jobs[2].value : null;
    state.dossier = { mint, research, risk, quote };
    if (!research && !risk && !quote) {
      $("token-dossier").innerHTML = '<div class="dossier-empty"><span>!</span><h2>Token dossier unavailable</h2><p>' + escapeHtml(jobs.map(x=>x.status==="rejected"?x.reason.message:"").filter(Boolean).join(" · ")) + '</p></div>';
      $("dossier-status").textContent = "No provider returned data for this mint.";
      return;
    }
    renderDossier();
    const problems = jobs.filter(x=>x.status==="rejected").length;
    $("dossier-status").textContent = problems ? problems + " of 3 core sources unavailable. Missing fields remain N/A." : "Core dossier updated from live sources.";
  }

  function renderDossier() {
    const d = state.dossier;
    if (!d) return;
    const t = d.research && d.research.token || {};
    const pair = d.quote && d.quote.pair || d.research && d.research.pair || {};
    const risk = d.risk || {};
    const name = t.name || (d.quote && d.quote.token && d.quote.token.name) || "Unknown token";
    const symbol = t.symbol || (d.quote && d.quote.token && d.quote.token.symbol) || "N/A";
    const image = t.imageUrl ? '<img src="' + escapeHtml(t.imageUrl) + '" alt="" onerror="this.style.display=\'none\'">' : escapeHtml(String(symbol).slice(0,1));
    const market = [
      ["PRICE",fmtUsd(pair.priceUsd,8)],["MARKET CAP",fmtUsd(pair.marketCapUsd,0)],
      ["LIQUIDITY",fmtUsd(pair.liquidityUsd,0)],["24H VOLUME",fmtUsd(pair.volume24hUsd,0)]
    ];
    const riskRows = [
      ["RugCheck verdict",risk.verdict || "N/A",risk.verdict === "LOWER RISK" ? "good" : risk.verdict ? "warn" : "neutral"],
      ["Normalised risk score",numberOrNull(risk.score) === null ? "N/A" : risk.score,"neutral"],
      ["Mint authority",risk.activeMintAuthority === true ? "ACTIVE" : risk.activeMintAuthority === false ? "REVOKED" : "N/A",risk.activeMintAuthority ? "warn" : "good"],
      ["Freeze authority",risk.activeFreezeAuthority === true ? "ACTIVE" : risk.activeFreezeAuthority === false ? "REVOKED" : "N/A",risk.activeFreezeAuthority ? "warn" : "good"],
      ["Top 5 holder share",fmtPct(risk.top5HolderPct),"neutral"],
      ["Holders tracked",fmtNumber(risk.totalHolders,0),"neutral"],
      ["Insider networks",fmtNumber(risk.insiderNetworks,0),"neutral"]
    ];
    const links = d.research && Array.isArray(d.research.links) ? d.research.links : [];
    $("token-dossier").innerHTML =
      '<section class="panel"><div class="dossier-hero"><div class="dossier-title"><i class="token-avatar">' + image + '</i><div><div class="panel-kicker">TOKEN DOSSIER</div><h2>' + escapeHtml(name) + ' <span class="muted">/' + escapeHtml(symbol) + '</span></h2><p>' + escapeHtml(d.mint) + '</p></div></div><div class="dossier-actions"><button class="button button-secondary" type="button" data-dossier-chart="' + escapeHtml(pair.address || "") + '">Open chart</button><button class="button button-primary" type="button" data-dossier-trade="' + escapeHtml(d.mint) + '">Trade token</button></div></div>' +
      '<div class="dossier-metrics">' + market.map(x=>'<div class="dossier-metric"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("") + '</div><div class="panel-foot"><span>' + escapeHtml((d.research && d.research.source && d.research.source.market) || (d.quote && d.quote.source) || "Market source N/A") + '</span><span>' + (d.quote && d.quote.verifiedAt ? "Verified " + new Date(d.quote.verifiedAt).toLocaleTimeString() : "Timestamp N/A") + '</span></div></section>' +
      '<div class="dossier-grid"><section class="panel"><div class="panel-head"><div><div class="panel-kicker">TOKEN SECURITY</div><h2>RugCheck report</h2></div><span class="source-caption">' + escapeHtml(risk.source || "RugCheck · N/A") + '</span></div>' +
      riskRows.map(x=>'<div class="risk-row"><span class="risk-label">'+escapeHtml(x[0])+'</span><span class="risk-value"><span class="risk-pill '+x[2]+'">'+escapeHtml(String(x[1]))+'</span></span></div>').join("") +
      '<div class="field-note">Risk indicators are incomplete and can become stale. “Lower risk” is not a safety guarantee. Missing report fields remain N/A.</div></section>' +
      '<section class="panel"><div class="panel-head"><div><div class="panel-kicker">IDENTITY & SOCIAL</div><h2>Metadata</h2></div><span class="source-caption">' + escapeHtml(d.research && d.research.source && d.research.source.metadata || "GeckoTerminal") + '</span></div>' +
      '<div class="source-field-row"><span class="risk-label">Description</span><span class="risk-value">' + escapeHtml(t.description || "N/A") + '</span></div>' +
      '<div class="source-field-row"><span class="risk-label">GT score</span><span class="risk-value">' + escapeHtml(t.gtScore == null ? "N/A" : t.gtScore) + '</span></div>' +
      '<div class="source-field-row"><span class="risk-label">Pool address</span><span class="risk-value">' + escapeHtml(pair.address || "N/A") + '</span></div>' +
      '<div class="source-links">' + links.map(x=>'<a href="'+escapeHtml(x.url)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(x.label)+' ↗</a>').join("") + '</div></section></div>' +
      '<section class="panel"><div class="panel-head"><div><div class="panel-kicker">OPTIONAL ENRICHMENT</div><h2>Additional intelligence sources</h2></div><span class="source-caption">On-demand only · provider usage may be metered</span></div><div class="enrichment-actions">' +
      '<button class="button button-secondary" type="button" data-enrich="solana-tracker-token" data-mint="' + escapeHtml(d.mint) + '">Solana Tracker</button>' +
      '<button class="button button-secondary" type="button" data-enrich="birdeye-token" data-mint="' + escapeHtml(d.mint) + '">Birdeye</button>' +
      '<button class="button button-secondary" type="button" data-enrich="cookin-token" data-mint="' + escapeHtml(d.mint) + '">Cookin snapshot</button>' +
      '</div><div id="dossier-enrichment" class="enrichment-block" style="margin-top:12px"><p class="field-note">Select a provider to make one on-demand request. Sources without a configured key will return “Missing key”; no automatic or paid calls are made.</p></div></section>';
  }

  async function loadGroupFeed() {
    $("group-feed-status").textContent = "Loading recent authorised group messages…";
    $("group-feed-items").innerHTML = '<div class="empty-state compact">Requesting Redis-backed community feed…</div>';
    try {
      const data = await request("group-feed");
      const messages = Array.isArray(data.messages) ? data.messages : [];
      if (!messages.length) {
        $("group-feed-status").textContent = "Feed connected · no messages returned.";
        $("group-feed-items").innerHTML = '<div class="empty-state compact">The group feed is empty. Forwarded messages will appear when received by the configured Telegram bot.</div>';
        return;
      }
      $("group-feed-status").textContent = messages.length + " recent messages · addresses and tickers are extracted text only and remain unverified.";
      $("group-feed-items").innerHTML = messages.slice(0,50).map(item => {
        const addresses = Array.isArray(item.addresses) ? item.addresses : [];
        const tickers = Array.isArray(item.tickers) ? item.tickers : [];
        const links = addresses.map(address => '<button class="mini-action" type="button" data-inspect="' + escapeHtml(address) + '">Inspect ' + escapeHtml(shortAddress(address)) + '</button>').join("");
        return '<article class="group-feed-item"><div class="group-feed-meta"><b>' + escapeHtml(item.chatTitle || "Telegram group") + '</b><time>' + escapeHtml(item.receivedAt ? new Date(item.receivedAt).toLocaleString() : "Time N/A") + '</time></div><p>' + escapeHtml(item.text || "No text supplied") + '</p><div class="group-feed-tags">' + tickers.map(t => '<span class="quality-pill">' + escapeHtml(t) + '</span>').join("") + '</div><div class="group-feed-links">' + links + '</div></article>';
      }).join("");
    } catch (error) {
      $("group-feed-status").textContent = "Group feed unavailable.";
      $("group-feed-items").innerHTML = '<div class="empty-state compact">' + escapeHtml(error.message) + '</div>';
      toast("Telegram group feed unavailable · " + error.message, "error");
    }
  }

  async function loadPumpProfile(userId) {
    const host = $("pump-profile-result");
    const id = String(userId || "").trim();
    if (!/^[A-Za-z0-9_.-]{1,128}$/.test(id)) {
      host.innerHTML = '<p class="field-note">Enter a valid Pump.fun public profile ID.</p>';
      return;
    }
    host.innerHTML = '<p class="field-note">Requesting read-only Pump.fun profile data…</p>';
    try {
      const data = await request("pump-profile", { userId:id });
      host.innerHTML = '<h3>Pump.fun public profile</h3><div class="enrichment-json">' + escapeHtml(JSON.stringify(data.data || data, null, 2)) + '</div>';
      toast("Pump.fun public profile loaded.", "success");
    } catch (error) {
      const label = error.status === 503 ? "Developer API key missing" : "Profile lookup unavailable";
      host.innerHTML = '<h3>' + label + '</h3><p class="field-note">' + escapeHtml(error.message) + '</p>';
      toast(error.message, "error");
    }
  }

  async function enrichToken(action, mint) {
    const host = $("dossier-enrichment");
    host.innerHTML = '<p class="field-note">Requesting ' + escapeHtml(action) + ' data…</p>';
    try {
      const data = await request(action, { address: mint });
      const payload = data.data || data;
      host.innerHTML = '<h3>' + escapeHtml(data.source || action) + '</h3><div class="enrichment-json">' + escapeHtml(JSON.stringify(payload, null, 2)) + '</div>';
      state.optional[action] = data;
      toast(action + " data loaded.", "success");
    } catch (error) {
      const label = error.status === 503 ? "Provider key missing" : "Provider request failed";
      host.innerHTML = '<h3>' + label + '</h3><p class="field-note">' + escapeHtml(error.message) + '</p>';
      toast(error.message, "error");
    }
  }

  function saveWatchlist() {
    localStorage.setItem(WATCH_KEY, JSON.stringify(state.watchlist));
    $("nav-alert-count").hidden = state.watchlist.length === 0;
    $("nav-alert-count").textContent = String(state.watchlist.length);
  }

  async function addWatch(mint) {
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(mint || ""))) throw new Error("Enter a valid Solana mint address.");
    if (state.watchlist.some(x => x.mint === mint)) throw new Error("This mint is already on your watchlist.");
    const result = await request("quotes", { mode:"verify", address:mint });
    const pair = result.pair || {};
    const price = numberOrNull(pair.priceUsd);
    state.watchlist.unshift({
      mint, name: result.token && result.token.name || "Unknown token",
      symbol: result.token && result.token.symbol || "N/A",
      basePrice: price, latestPrice: price, alertPct: 20,
      addedAt: new Date().toISOString(), pairAddress: pair.address || null, pairUrl: pair.url || null
    });
    saveWatchlist(); renderWatchlist(); toast("Token added using a live DexScreener market quote.", "success");
    $("watch-mint").value = "";
  }

  function renderWatchlist() {
    if (!state.watchlist.length) {
      $("watchlist-rows").innerHTML = '<tr><td colspan="6" class="empty-cell">No tokens saved to the watchlist yet.</td></tr>';
      $("nav-alert-count").hidden = true; return;
    }
    $("watchlist-rows").innerHTML = state.watchlist.map(item => {
      const base = numberOrNull(item.basePrice), live = numberOrNull(item.latestPrice);
      const delta = base !== null && base > 0 && live !== null ? (live/base - 1)*100 : null;
      const triggered = delta !== null && Math.abs(delta) >= Number(item.alertPct || 20);
      return '<tr><td><div class="table-token"><i class="token-avatar">' + escapeHtml(String(item.symbol || "?").slice(0,1)) + '</i><div><b>' + escapeHtml(item.name || "N/A") + '</b><small>' + escapeHtml(item.symbol || "N/A") + ' · ' + escapeHtml(shortAddress(item.mint)) + '</small></div></div></td>' +
        '<td>' + fmtUsd(live,8) + '</td><td class="' + (delta === null ? "neutral" : delta >= 0 ? "positive":"negative") + '">' + fmtPct(delta) + '</td>' +
        '<td>±' + fmtNumber(item.alertPct || 20,0) + '%</td><td><span class="watch-pill ' + (triggered ? "triggered" : "") + '">' + (triggered ? "TRIGGERED" : live === null ? "NO QUOTE" : "WATCHING") + '</span></td>' +
        '<td><div class="table-actions"><button class="mini-action" data-watch-inspect="' + escapeHtml(item.mint) + '" type="button">Inspect</button><button class="mini-action" data-watch-remove="' + escapeHtml(item.mint) + '" type="button">Remove</button></div></td></tr>';
    }).join("");
    $("nav-alert-count").hidden = state.watchlist.length === 0;
    $("nav-alert-count").textContent = String(state.watchlist.length);
  }

  function renderAlertHistory() {
    if (!state.alertEvents.length) {
      $("alert-history").innerHTML = '<div class="empty-state compact">No alerts have triggered.</div>'; return;
    }
    $("alert-history").innerHTML = state.alertEvents.slice(0,60).map(event =>
      '<div class="alert-event"><i class="notice-dot"></i><span>' + escapeHtml(event.message) + '</span><small>' + new Date(event.at).toLocaleString() + '</small></div>'
    ).join("");
  }

  async function refreshWatchlist() {
    if (!state.watchlist.length) { renderWatchlist(); return; }
    const tokens = state.watchlist.map(x=>x.mint);
    try {
      const data = await request("quotes", { mode:"tokens", tokens:tokens.join(",") });
      let changed = false;
      state.watchlist.forEach(item => {
        const quote = data.tokens && data.tokens[item.mint];
        const price = quote ? numberOrNull(quote.priceUsd) : null;
        item.latestPrice = price;
        item.quoteSource = quote && quote.source || null;
        const base = numberOrNull(item.basePrice);
        const delta = base !== null && base > 0 && price !== null ? (price/base-1)*100 : null;
        if (delta !== null && Math.abs(delta) >= Number(item.alertPct || 20) && !item.lastTrigger) {
          const event = { at:new Date().toISOString(), mint:item.mint, message:(item.symbol || shortAddress(item.mint)) + " moved " + fmtPct(delta) + " from its watchlist baseline." };
          state.alertEvents.unshift(event); item.lastTrigger = event.at; changed = true;
          toast(event.message, "error", true);
          if (state.settings.notifications === "on" && "Notification" in window && Notification.permission === "granted") {
            try { new Notification("TopLad price alert", { body:event.message }); } catch (_) {}
          }
        }
      });
      if (changed) localStorage.setItem(ALERT_KEY, JSON.stringify(state.alertEvents.slice(0,200)));
      saveWatchlist(); renderWatchlist(); renderAlertHistory();
      $("watchlist-refresh-stamp").textContent = "Quote batch · " + new Date(data.updatedAt || Date.now()).toLocaleTimeString() + " · " + (data.source || "N/A");
    } catch (error) {
      $("watchlist-refresh-stamp").textContent = "Quote source unavailable";
      toast("Watchlist quotes unavailable · " + error.message, "error");
    }
  }

  const SOL_MINT = "So11111111111111111111111111111111111111112";
  const TOKEN_PROGRAMS = [
    "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"
  ];

  function connectedWalletAddress() {
    try { return sessionStorage.getItem("toplad-phantom-session-v1:wallet") || null; }
    catch (_) { return null; }
  }

  function rawTokenAmount(raw, decimals) {
    try {
      const n = BigInt(String(raw || "0"));
      const d = Number(decimals);
      if (!Number.isInteger(d) || d < 0 || d > 18) return null;
      const base = 10n ** BigInt(d);
      const whole = n / base;
      const fraction = (n % base).toString().padStart(d, "0").replace(/0+$/, "");
      return fraction ? whole.toString() + "." + fraction : whole.toString();
    } catch (_) { return null; }
  }

  async function walletRpc(method, params) {
    const data = await request("solana-rpc", {}, { method:"POST", body:{ method, params } });
    if (!data || !data.result) throw new Error("Solana RPC returned no result for " + method + ".");
    return data.result;
  }

  function renderWalletEmpty(message) {
    $("portfolio-assets").innerHTML = '<div class="empty-state">' + escapeHtml(message) + '</div>';
    $("portfolio-value-chart").innerHTML = '<div class="empty-state compact">No real wallet snapshots available yet.</div>';
    $("portfolio-value-footnote").textContent = "N/A · A second complete wallet snapshot is required before a line can be drawn.";
  }

  function drawPortfolioHistory(wallet, currentTotal) {
    const key = "toplad-wallet-snapshots-v1:" + wallet;
    const snapshots = readJson(key, []);
    if (numberOrNull(currentTotal) !== null) {
      const last = snapshots[snapshots.length - 1];
      if (!last || Date.now() - Number(last.at) > 60 * 1000) {
        snapshots.push({ at:Date.now(), totalUsd:Number(currentTotal) });
        localStorage.setItem(key, JSON.stringify(snapshots.slice(-100)));
      }
    }
    const actual = readJson(key, []);
    if (actual.length < 2) {
      $("portfolio-value-chart").innerHTML = '<div class="empty-state compact">Collect one more complete live snapshot to create a real value-history line. No sample points are shown.</div>';
      $("portfolio-value-footnote").textContent = "1 observed snapshot · " + (actual[0] ? new Date(actual[0].at).toLocaleString() : "N/A");
      return;
    }
    const values = actual.map(x => Number(x.totalUsd)).filter(Number.isFinite);
    if (values.length < 2) {
      $("portfolio-value-chart").innerHTML = '<div class="empty-state compact">Insufficient verified snapshots for a chart.</div>';
      return;
    }
    let min = Math.min(...values), max = Math.max(...values);
    if (max === min) { const pad = Math.max(1, max * .002); min -= pad; max += pad; }
    const width = 600, height = 155, left = 12, right = 12, top = 12, bottom = 24;
    const points = values.map((v, i) => {
      const x = left + (i / Math.max(1, values.length - 1)) * (width - left - right);
      const y = top + ((max - v) / (max - min)) * (height - top - bottom);
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    const first = actual[0], last = actual[actual.length - 1];
    $("portfolio-value-chart").innerHTML =
      '<svg viewBox="0 0 600 155" preserveAspectRatio="none" role="img" aria-label="Observed wallet value history">' +
      '<line x1="12" y1="12" x2="588" y2="12" class="chart-grid-line"></line>' +
      '<line x1="12" y1="76" x2="588" y2="76" class="chart-grid-line"></line>' +
      '<line x1="12" y1="131" x2="588" y2="131" class="chart-grid-line"></line>' +
      '<polyline points="' + points + '" fill="none" stroke="#a98bf2" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></polyline>' +
      '<circle cx="' + points.split(" ").slice(-1)[0].split(",")[0] + '" cy="' + points.split(" ").slice(-1)[0].split(",")[1] + '" r="4" fill="#79e1dd"></circle>' +
      '<text x="12" y="151" class="chart-axis-text">' + escapeHtml(new Date(first.at).toLocaleDateString()) + '</text>' +
      '<text x="588" y="151" text-anchor="end" class="chart-axis-text">' + escapeHtml(new Date(last.at).toLocaleTimeString()) + '</text>' +
      '</svg><div class="wallet-chart-endpoints"><span>Start ' + fmtUsd(first.totalUsd) + '</span><span>Latest ' + fmtUsd(last.totalUsd) + '</span></div>';
    $("portfolio-value-footnote").textContent = actual.length + " real wallet snapshots · " + new Date(last.at).toLocaleString() + " · browser-local history for this wallet.";
  }

  async function refreshPortfolio(silent = false) {
    const wallet = connectedWalletAddress();
    if (!wallet) {
      state.lastWallet = null;
      renderWalletEmpty("Connect Phantom to load your live balances.");
      return;
    }
    if (state.walletRefreshing) return;
    state.walletRefreshing = true;
    $("portfolio-stamp").textContent = "Reading live balances…";
    try {
      const methods = [
        walletRpc("getBalance", [wallet, { commitment:"confirmed" }]),
        ...TOKEN_PROGRAMS.map(programId => walletRpc("getTokenAccountsByOwner", [wallet, { programId }, { encoding:"jsonParsed", commitment:"confirmed" }]))
      ];
      const results = await Promise.allSettled(methods);
      const native = results[0].status === "fulfilled" ? results[0].value : null;
      const accountResults = results.slice(1).filter(x => x.status === "fulfilled").map(x => x.value);
      if (!native && !accountResults.length) throw new Error(results.map(x => x.reason && x.reason.message).filter(Boolean).join(" · ") || "Wallet RPC unavailable.");
      const lamports = native ? numberOrNull(native.value) : null;
      const solBalance = lamports === null ? null : lamports / 1e9;
      const byMint = new Map();
      accountResults.forEach(result => {
        (Array.isArray(result.value) ? result.value : []).forEach(account => {
          const info = account.account && account.account.data && account.account.data.parsed && account.account.data.parsed.info;
          const token = info && info.tokenAmount;
          const mint = String(info && info.mint || "");
          const decimals = Number(token && token.decimals);
          const raw = String(token && token.amount || "0");
          if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint) || !Number.isInteger(decimals) || decimals < 0 || decimals > 18) return;
          let rawValue;
          try { rawValue = BigInt(raw); } catch (_) { return; }
          if (rawValue <= 0n) return;
          const previous = byMint.get(mint) || { mint, decimals, raw:0n };
          previous.raw += rawValue;
          byMint.set(mint, previous);
        });
      });
      const tokens = [...byMint.values()].map(item => {
        const amountText = rawTokenAmount(item.raw, item.decimals);
        const amount = numberOrNull(amountText);
        return { ...item, amountText:amountText || "N/A", amount };
      });
      const allMints = [SOL_MINT, ...tokens.map(x => x.mint)];
      const batches = [];
      for (let i = 0; i < allMints.length; i += 30) batches.push(allMints.slice(i, i + 30));
      const quoteResults = await Promise.all(batches.map(batch => request("quotes", { mode:"tokens", tokens:batch.join(",") }).catch(() => null)));
      const prices = {};
      quoteResults.filter(Boolean).forEach(result => Object.assign(prices, result.tokens || {}));
      const solPrice = numberOrNull(prices[SOL_MINT] && prices[SOL_MINT].priceUsd);
      let pricedTotal = 0;
      let pricedCount = 0;
      let unpricedCount = 0;
      if (solBalance !== null) {
        if (solBalance === 0) { pricedCount++; }
        else if (solPrice !== null) { pricedTotal += solBalance * solPrice; pricedCount++; }
        else { unpricedCount++; }
      } else { unpricedCount++; }
      tokens.forEach(token => {
        const quote = prices[token.mint];
        const price = numberOrNull(quote && quote.priceUsd);
        if (token.amount === null) { unpricedCount++; return; }
        if (token.amount === 0) { pricedCount++; return; }
        if (price === null) { unpricedCount++; return; }
        pricedTotal += token.amount * price;
        pricedCount++;
      });
      const complete = unpricedCount === 0 && pricedCount > 0 && accountResults.length === 2;
      const priceLabel = pricedCount ? (complete ? fmtUsd(pricedTotal) : "~" + fmtUsd(pricedTotal) + " partial") : "N/A";
      $("portfolio-summary").innerHTML =
        '<div class="metric-card"><small>ESTIMATED WALLET VALUE</small><strong>' + priceLabel + '</strong><span>' + (complete ? "All balances have current quotes" : unpricedCount + " balances are unpriced or unavailable") + '</span></div>' +
        '<div class="metric-card"><small>NATIVE SOL BALANCE</small><strong>' + (solBalance === null ? "N/A" : fmtNumber(solBalance, 6) + " SOL") + '</strong><span>' + (solPrice === null ? "USD quote N/A" : fmtUsd(solBalance * solPrice) + " estimated") + '</span></div>' +
        '<div class="metric-card"><small>TOKEN ACCOUNTS</small><strong>' + tokens.length + '</strong><span>' + (accountResults.length === 2 ? "SPL + Token-2022 checked" : "Partial token-account read") + '</span></div>';
      renderWalletAssets(tokens, prices, solBalance, solPrice);
      if (complete) drawPortfolioHistory(wallet, pricedTotal);
      else drawPortfolioHistory(wallet, null);
      $("portfolio-stamp").textContent = "Updated " + new Date().toLocaleTimeString() + " · RPC + quotes";
      state.lastWallet = true;
      if (!silent && accountResults.length < 2) toast("Wallet read completed with a partial token-account response. Unavailable assets are marked N/A.", "error");
    } catch (error) {
      $("portfolio-stamp").textContent = "Wallet data unavailable";
      renderWalletEmpty("Wallet read failed · " + error.message);
      if (!silent) toast("Could not load wallet balances · " + error.message, "error", true);
    } finally {
      state.walletRefreshing = false;
    }
  }

  function renderWalletAssets(tokens, prices, solBalance, solPrice) {
    const assets = [];
    if (solBalance !== null) {
      assets.push({
        mint:SOL_MINT, name:"Solana", symbol:"SOL", amount:solBalance,
        amountText:fmtNumber(solBalance, 8), price:solPrice,
        value:solPrice === null ? null : solBalance * solPrice, source:solPrice === null ? "Quote unavailable" : "DexScreener"
      });
    }
    tokens.forEach(token => {
      const quote = prices[token.mint] || null;
      const price = numberOrNull(quote && quote.priceUsd);
      assets.push({
        mint:token.mint, name:shortAddress(token.mint), symbol:shortAddress(token.mint),
        amount:token.amount, amountText:token.amountText, price,
        value:token.amount === null || price === null ? null : token.amount * price,
        source:quote && quote.source || (price === null ? "Quote unavailable" : "Live quote")
      });
    });
    if (!assets.length) {
      $("portfolio-assets").innerHTML = '<div class="empty-state">No non-zero token balances were returned by the connected wallet.</div>';
      return;
    }
    $("portfolio-assets").innerHTML = '<div class="wallet-assets-list">' + assets.map(asset =>
      '<div class="wallet-asset-row"><div class="wallet-asset-main"><i class="token-avatar">' + escapeHtml((asset.symbol || "?").slice(0,1)) + '</i><div><b>' + escapeHtml(asset.name) + '</b><small>' + escapeHtml(asset.symbol) + ' · ' + escapeHtml(shortAddress(asset.mint)) + '</small></div></div><div class="wallet-asset-amount"><small>BALANCE</small><b>' + escapeHtml(asset.amountText) + '</b></div><div class="wallet-asset-price"><small>PRICE</small><b>' + (asset.price === null ? "N/A" : fmtUsd(asset.price, 8)) + '</b></div><div class="wallet-asset-value"><small>VALUE</small><b>' + (asset.value === null ? "N/A" : fmtUsd(asset.value)) + '</b></div><a class="asset-link" href="https://solscan.io/token/' + encodeURIComponent(asset.mint) + '" target="_blank" rel="noopener noreferrer">↗</a></div>'
    ).join("") + '</div>';
  }

  function updatePortfolioStatus() {
    if (!state.lastWallet) {
      $("portfolio-wallet-title").textContent = "Connect your wallet";
      $("portfolio-wallet-copy").textContent = "TopLad only reads public wallet balances here. Connecting does not sign or send a transaction.";
      $("portfolio-stamp").textContent = "Wallet not connected";
      $("portfolio-summary").innerHTML = '<div class="metric-card"><small>ESTIMATED WALLET VALUE</small><strong>N/A</strong><span>Connect Phantom to load</span></div><div class="metric-card"><small>NATIVE SOL BALANCE</small><strong>N/A</strong><span>Live RPC balance</span></div><div class="metric-card"><small>TOKEN ACCOUNTS</small><strong>N/A</strong><span>Wallet not connected</span></div>';
      renderWalletEmpty("Connect Phantom to load your live balances.");
    }
  }

  function refreshAll() {
    if (state.busy) return;
    state.busy = true;
    Promise.allSettled([loadSnapshot(true), loadScanner(true), loadHealth()]).finally(() => {
      state.busy = false;
      toast("Live data refresh completed.", "success");
    });
    if (state.page === "charts") loadChart();
    if (state.page === "alerts") refreshWatchlist();
  }

  function bindEvents() {
    // Delegate navigation from the document so the same route controls work
    // in the desktop sidebar, compact mobile dock, and any responsive clones.
    document.addEventListener("click", event => {
      const btn = event.target.closest("[data-page], [data-go-page]");
      if (!btn) return;
      const page = btn.dataset.page || btn.dataset.goPage;
      if (!page) return;
      event.preventDefault();
      setPage(page);
    });
    document.querySelectorAll(".mobile-brand").forEach(btn => btn.addEventListener("click", () => setPage("overview")));
    $("refresh-all").addEventListener("click", refreshAll);
    $("overview-refresh").addEventListener("click", () => { loadSnapshot(); loadScanner(); });
    $("scanner-refresh").addEventListener("click", () => loadScanner());
    ["scanner-search","filter-liquidity","filter-volume","filter-volume24","filter-swaps","filter-buyers","filter-age","filter-score"].forEach(id => $(id).addEventListener(id === "scanner-search" ? "input" : "change", renderScanner));
    $("scanner-reset-filters").addEventListener("click", () => {
      ["scanner-search","filter-liquidity","filter-volume","filter-volume24","filter-swaps","filter-buyers","filter-age","filter-score"].forEach(id => { $(id).value = "0"; }); renderScanner();
    });
    $("scanner-rows").addEventListener("click", event => {
      const btn = event.target.closest("[data-inspect]");
      const watch = event.target.closest("[data-watch-add]");
      if (btn) openDossierFromMint(btn.dataset.inspect);
      if (watch) addWatch(watch.dataset.watchAdd).catch(error => toast(error.message, "error"));
    });
    $("chart-refresh").addEventListener("click", loadChart);
    $("chart-ema20").addEventListener("click", () => {
      state.chart.ema20 = !state.chart.ema20;
      $("chart-ema20").classList.toggle("active", state.chart.ema20);
      $("chart-ema20").setAttribute("aria-pressed", String(state.chart.ema20));
      if (state.chart.payload) drawChart(state.chart.payload, state.chart.payload.source || "Live OHLCV");
    });
    $("chart-ema50").addEventListener("click", () => {
      state.chart.ema50 = !state.chart.ema50;
      $("chart-ema50").classList.toggle("active", state.chart.ema50);
      $("chart-ema50").setAttribute("aria-pressed", String(state.chart.ema50));
      if (state.chart.payload) drawChart(state.chart.payload, state.chart.payload.source || "Live OHLCV");
    });
    $("chart-symbol").addEventListener("change", () => { state.chart.pool = null; loadChart(); });
    $("chart-timeframe").addEventListener("change", () => { state.chart.pool = null; loadChart(); });
    $("chart-token-load").addEventListener("click", () => {
      const pool = $("chart-pool").value.trim();
      state.chart.pool = pool; loadChart();
    });
    $("group-feed-refresh").addEventListener("click", loadGroupFeed);
    $("group-feed-items").addEventListener("click", event => {
      const inspect = event.target.closest("[data-inspect]");
      if (inspect) openDossierFromMint(inspect.dataset.inspect);
    });
    $("pump-profile-form").addEventListener("submit", event => {
      event.preventDefault();
      loadPumpProfile($("pump-profile-id").value);
    });
    $("token-lookup-form").addEventListener("submit", event => {
      event.preventDefault(); loadDossier($("token-lookup-address").value.trim());
    });
    $("token-dossier").addEventListener("click", event => {
      const inspect = event.target.closest("[data-enrich]");
      const chart = event.target.closest("[data-dossier-chart]");
      const trade = event.target.closest("[data-dossier-trade]");
      if (inspect) enrichToken(inspect.dataset.enrich, inspect.dataset.mint);
      if (chart) addPoolChart(chart.dataset.dossierChart);
      if (trade) {
        $("live-swap-mint").value = trade.dataset.dossierTrade;
        $("live-swap-direction").value = "buy";
        $("live-swap-amount").placeholder = "SOL amount";
        setPage("trade");
      }
    });
    $("watch-form").addEventListener("submit", async event => {
      event.preventDefault();
      const mint = $("watch-mint").value.trim();
      try { await addWatch(mint); } catch (error) { toast(error.message, "error"); }
    });
    $("alerts-refresh").addEventListener("click", refreshWatchlist);
    $("watchlist-rows").addEventListener("click", event => {
      const inspect = event.target.closest("[data-watch-inspect]");
      const remove = event.target.closest("[data-watch-remove]");
      if (inspect) openDossierFromMint(inspect.dataset.watchInspect);
      if (remove) {
        state.watchlist = state.watchlist.filter(x => x.mint !== remove.dataset.watchRemove);
        saveWatchlist(); renderWatchlist(); toast("Token removed from watchlist.");
      }
    });
    $("alerts-clear").addEventListener("click", () => {
      state.alertEvents = []; localStorage.setItem(ALERT_KEY, "[]"); renderAlertHistory();
    });
    $("settings-save").addEventListener("click", saveSettingsFromUi);
    $("settings-export").addEventListener("click", exportBackup);
    $("settings-restore").addEventListener("click", restorePrevious);
    $("settings-import-button").addEventListener("click", () => $("settings-import-file").click());
    $("settings-import-file").addEventListener("change", async event => {
      await importBackup(event.target.files && event.target.files[0]); event.target.value = "";
    });
    $("sound-test").addEventListener("click", () => { TopLadAudio.ensure(); TopLadAudio.play("success"); });
    $("sound-toggle").addEventListener("click", () => {
      state.settings.sound = state.settings.sound === "on" ? "off" : "on";
      $("sound-icon").textContent = state.settings.sound === "on" ? "♫" : "×";
      $("setting-sound").value = state.settings.sound;
      writeSettings(true);
      toast("Sound " + (state.settings.sound === "on" ? "enabled" : "muted") + ".");
      if (state.settings.sound === "on") { TopLadAudio.ensure(); TopLadAudio.play("click"); }
    });
    $("setting-volume").addEventListener("input", () => {
      $("sound-volume-value").textContent = $("setting-volume").value + "%";
    });
    $("wallet-refresh").addEventListener("click", () => window.dispatchEvent(new CustomEvent("toplad:wallet-refresh")));
    document.addEventListener("click", event => {
      const button = event.target.closest("button");
      if (!button) return;
      TopLadAudio.ensure();
      if (!button.dataset.page && !button.dataset.goPage && button.id !== "sound-toggle") TopLadAudio.play("click");
    }, { capture:true });
    window.addEventListener("toplad:wallet-connected", () => {
      state.lastWallet = true;
      $("wallet-pill").classList.add("connected");
      $("wallet-pill").innerHTML = '<i class="wallet-dot"></i> WALLET CONNECTED';
      $("portfolio-wallet-title").textContent = "Phantom connected";
      $("portfolio-wallet-copy").textContent = "Wallet reads are enabled. Every trade still requires a fresh quote and Phantom signature.";
      $("portfolio-stamp").textContent = "Connected · Solana mainnet";
      toast("Phantom wallet connected. No transaction has been signed.", "success");
      refreshPortfolio(true);
    });
    window.addEventListener("toplad:wallet-disconnected", () => {
      state.lastWallet = null;
      $("wallet-pill").classList.remove("connected");
      $("wallet-pill").innerHTML = '<i class="wallet-dot"></i> WALLET DISCONNECTED';
      $("portfolio-wallet-title").textContent = "Wallet disconnected";
      $("portfolio-wallet-copy").textContent = "Connect Phantom to read wallet balances. No funds are held by TopLad.";
      $("portfolio-stamp").textContent = "Disconnected";
      $("portfolio-assets").innerHTML = '<div class="empty-state">Connect Phantom to read your public token balances.</div>';
      $("portfolio-value-chart").innerHTML = '<div class="empty-state compact">Connect Phantom to begin collecting wallet snapshots.</div>';
      $("portfolio-value-footnote").textContent = "N/A · No wallet connected.";
      updatePortfolioStatus();
      toast("Wallet disconnected.");
    });
    window.addEventListener("toplad:live-swap-confirmed", event => {
      TopLadAudio.play("trade");
      toast("Jupiter confirmed a " + (event.detail && event.detail.mode || "live") + " swap.", "success", true);
      $("trade-execution-status").textContent = "CONFIRMED";
      $("portfolio-stamp").textContent = "Wallet transaction confirmed";
      window.setTimeout(() => refreshPortfolio(true), 2500);
    });
    window.addEventListener("toplad:wallet-refresh", () => {
      refreshPortfolio(false);
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.page === "alerts") refreshWatchlist();
    });
  }

  async function requestNotifications() {
    if (!("Notification" in window)) return;
    if (Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch (_) {}
    }
  }

  function startClock() {
    const tick = () => {
      const now = new Date().toLocaleTimeString();
      $("system-clock").textContent = now;
      $("footer-clock").textContent = now;
      $("overview-date").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
    };
    tick(); window.setInterval(tick,1000);
  }

  function startRefreshLoops() {
    (state.refreshTimers || []).forEach(timer => window.clearInterval(timer));
    state.refreshTimers = [];
    state.refreshTimers.push(window.setInterval(() => { if (!document.hidden) loadSnapshot(true); }, Math.max(15000, Number(state.settings.marketRefresh) || 30000)));
    state.refreshTimers.push(window.setInterval(() => { if (!document.hidden) loadScanner(true); }, Math.max(30000, Number(state.settings.scannerRefresh) || 60000)));
    state.refreshTimers.push(window.setInterval(() => { if (!document.hidden && state.page === "alerts") refreshWatchlist(); }, Math.max(30000, Number(state.settings.marketRefresh) || 60000)));
    state.refreshTimers.push(window.setInterval(() => { if (!document.hidden && state.lastWallet && state.page === "portfolio") refreshPortfolio(true); }, 45000));
  }

  async function init() {
    applySettings(); populateSettings(); bindEvents(); startClock();
    $("sound-icon").textContent = state.settings.sound === "on" ? "♫" : "×";
    $("setting-notifications").addEventListener("change", async () => {
      if ($("setting-notifications").value === "on") await requestNotifications();
    });
    renderWatchlist(); renderAlertHistory();
    state.lastWallet = Boolean(connectedWalletAddress());
    if (state.lastWallet) {
      $("wallet-pill").classList.add("connected");
      $("wallet-pill").innerHTML = '<i class="wallet-dot"></i> WALLET CONNECTED';
      $("portfolio-wallet-title").textContent = "Phantom connected";
    }
    await loadHealth();
    if (state.lastWallet) refreshPortfolio(true);
    await Promise.allSettled([loadSnapshot(true),loadScanner(true)]);
    startRefreshLoops();
    window.addEventListener("online", () => { toast("Connection restored. Refreshing live sources.", "success"); refreshAll(); });
    window.addEventListener("offline", () => toast("Network unavailable. Live data is paused.", "error", true));
  }

  document.addEventListener("DOMContentLoaded", init);
  window.TopLadWorkspace = { request, setPage, loadDossier, refreshAll };
})();