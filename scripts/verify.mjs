import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const runtimeFiles = [
  "api/gateway.js",
  "js/config.js",
  "js/intro.js",
  "terminal/app.js",
  "terminal/live-swap.js"
];
for (const file of runtimeFiles) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) throw new Error("Missing required runtime file: " + file);
  const check = spawnSync(process.execPath, ["--check", full], { encoding: "utf8" });
  if (check.status !== 0) throw new Error("JavaScript syntax check failed for " + file + ":\n" + check.stderr);
}

const html = fs.readFileSync(path.join(root, "terminal/index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "terminal/app.js"), "utf8");
const swap = fs.readFileSync(path.join(root, "terminal/live-swap.js"), "utf8");
const config = fs.readFileSync(path.join(root, "js/config.js"), "utf8");
const intro = fs.readFileSync(path.join(root, "js/intro.js"), "utf8");
const gateway = fs.readFileSync(path.join(root, "api/gateway.js"), "utf8");

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
if (duplicates.length) throw new Error("Duplicate HTML IDs: " + duplicates.join(", "));

const referencedIds = new Set([
  ...[...app.matchAll(/\$\(["']([^"']+)["']\)/g)].map(match => match[1]),
  ...[...swap.matchAll(/\$\(["']([^"']+)["']\)/g)].map(match => match[1])
]);
const dynamicIds = new Set(["dossier-enrichment"]);
const missingIds = [...referencedIds].filter(id => !ids.includes(id) && !dynamicIds.has(id));
if (missingIds.length) throw new Error("JavaScript references missing DOM IDs: " + missingIds.join(", "));

const buttonIds = [...html.matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(match => match[1]);
const unboundButtons = buttonIds.filter(id => !app.includes('$("' + id + '")') && !swap.includes('$("' + id + '")'));
if (unboundButtons.length) throw new Error("Buttons with IDs but no JavaScript binding: " + unboundButtons.join(", "));

const apiFiles = fs.readdirSync(path.join(root, "api")).filter(file => file.endsWith(".js"));
if (apiFiles.length !== 1 || apiFiles[0] !== "gateway.js") {
  throw new Error("Expected exactly one Vercel function api/gateway.js; found: " + apiFiles.join(", "));
}
if (!/USE_MOCK_DATA:\s*false/.test(config)) throw new Error("Mock mode must remain disabled.");
if (!/PAPER_TRADING_ENABLED:\s*false/.test(config)) throw new Error("Paper trading must remain disabled.");
if (intro.includes("toplad-next.vercel.app") || !intro.includes("/terminal/")) throw new Error("Galaxy intro must route only to the active /terminal/ workspace.");
if (/USE_MOCK_DATA:\s*true|PAPER_TRADING_ENABLED:\s*true|demoTrade|sampleTokens/.test(html + app + swap + gateway + config)) {
  throw new Error("Mock or paper-trading implementation detected in runtime files.");
}
if (swap.includes("https://api.jup.ag") || swap.includes("/api/solana-rpc")) {
  throw new Error("Wallet execution/RPC must use the same-origin TopLad gateway.");
}
if (!gateway.includes('if (jupiterKey) headers["x-api-key"]=jupiterKey') || !gateway.includes('if (key) headers["x-api-key"]=key')) throw new Error("Jupiter must support the keyless rate-limited tier and optional private API key.");
if (!swap.includes("lastOrderRequestAt") || !swap.includes("elapsed<2200")) throw new Error("Keyless Jupiter quote requests must be locally rate-limited.");
if (!swap.includes("Math.min(150") || !gateway.includes("slippageBps>150")) throw new Error("Jupiter slippage must be capped at 1.5% in both browser and gateway.");
if (!swap.includes("impactPct===null") || !swap.includes("did not return usable price-impact data")) throw new Error("Missing/unusable Jupiter price impact must block signing.");
if (!gateway.includes('action === "solana-rpc"') || !gateway.includes('action === "jupiter-order"') || !gateway.includes('action === "jupiter-execute"')) {
  throw new Error("Required allow-listed wallet routes are missing from the gateway.");
}
for (const id of ["filter-volume24","filter-buyers","filter-age","filter-score","portfolio-assets","portfolio-value-chart","group-feed-items"]) {
  if (!ids.includes(id)) throw new Error("Missing expected workspace control: " + id);
}

console.log("TopLad verification passed.");
console.log("- JavaScript syntax: " + runtimeFiles.length + " files");
console.log("- DOM IDs: " + ids.length + " unique IDs");
console.log("- Button IDs: " + buttonIds.length + " bound");
console.log("- Vercel API functions: " + apiFiles.length);
console.log("- Mock mode: disabled");
console.log("- Paper trading: disabled");
console.log("- Phantom/Jupiter: same-origin gateway, explicit Phantom approval, keyless low-rate fallback");
