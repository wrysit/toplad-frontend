/* TopLad manual live swap test — Phantom approval required for every transaction.
 * Jupiter Swap API V2 Order/Execute. No private keys are read or stored.
 */
(()=>{
 "use strict";
 const $=id=>document.getElementById(id);
 const panel=$("toplad-live-swap");if(!panel)return;
 const SOL="So11111111111111111111111111111111111111112";
 const RPC="/api/gateway?action=solana-rpc";
 const JUP="/api/gateway";
 const MIN_SOL_RESERVE=0.01;
 const MAX_PRICE_IMPACT_PCT=3;
 const HISTORY_KEY="toplad-live-swaps-v1";
 let provider=null,wallet=null,orderState=null,busy=false,orderAt=0,orderInfo=null,sharedSecret=null,lastOrderRequestAt=0;
 const base58=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
 const status=(msg,error=false)=>{const e=$("live-swap-status");if(e){e.textContent=msg;e.style.color=error?"var(--red)":"var(--muted)"}};
 const short=s=>s?s.slice(0,6)+"…"+s.slice(-6):"";
 const fmt=(n,d=8)=>Number(n).toLocaleString("en-US",{maximumFractionDigits:d});
 const fmtUsd=n=>Number.isFinite(Number(n))?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:4}).format(Number(n)):"—";
 const getProvider=()=>window.phantom?.solana||window.solana||null;
 async function rpc(method,params){
  const r=await fetch(RPC,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({method,params})});
  const j=await r.json();if(!r.ok||j.error)throw Error(j.error||("RPC HTTP "+r.status));return j.result;
 }
 async function getDecimals(mint){
  const r=await rpc("getTokenSupply",[mint,{commitment:"confirmed"}]);
  const d=Number(r?.value?.decimals);if(!Number.isInteger(d)||d<0||d>18)throw Error("Could not verify token decimals");return d;
 }
 function toRaw(text,decimals){
  const v=String(text||"").trim();if(!/^(?:\d+)(?:\.\d*)?$/.test(v))throw Error("Enter a valid positive amount");
  const [whole,frac=""]=v.split(".");if(frac.length>decimals)throw Error("Amount has too many decimal places");
  const raw=BigInt(whole||"0")*10n**BigInt(decimals)+BigInt((frac+"0".repeat(decimals)).slice(0,decimals)||"0");
  if(raw<=0n)throw Error("Amount must be greater than zero");return raw;
 }
 function fromRaw(raw,decimals){
  const n=BigInt(raw),base=10n**BigInt(decimals),whole=n/base,frac=(n%base).toString().padStart(decimals,"0").replace(/0+$/,"");
  return frac?whole.toString()+"."+frac:whole.toString();
 }
 async function ownedRaw(mint){
  if(!wallet)throw Error("Connect Phantom first");
  const programs=["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA","TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];
  const accounts=await Promise.all(programs.map(programId=>rpc("getTokenAccountsByOwner",[wallet,{programId},{encoding:"jsonParsed",commitment:"confirmed"}])));
  let raw=0n,decimals=null;
  for(const a of accounts)for(const item of a.value||[]){
   const info=item.account?.data?.parsed?.info;if(info?.mint!==mint)continue;
   const token=info.tokenAmount||{};raw+=BigInt(token.amount||"0");
   const d=Number(token.decimals);if(Number.isInteger(d))decimals=d;
  }
  if(decimals===null)throw Error("No token account found for this mint in the connected wallet");
  return {raw,decimals};
 }
 async function walletSol(){
  const result=await rpc("getBalance",[wallet,{commitment:"confirmed"}]);return Number(result.value||0)/1e9;
 }
 function readForm(){
  const mode=$("live-swap-direction").value,mint=$("live-swap-mint").value.trim(),amount=$("live-swap-amount").value.trim();
  if(!base58.test(mint))throw Error("Enter a valid Solana token mint address");
  if(mint===SOL)throw Error("Enter a token mint, not the wrapped SOL address");
  return {mode,mint,amount};
 }
 async function createOrder(){
  if(!wallet)throw Error("Connect Phantom first");
  const f=readForm();let inputMint,outputMint,amountRaw,amountLabel,inputDecimals;
  if(f.mode==="buy"){
   const sol=Number(f.amount);if(!Number.isFinite(sol)||sol<=0)throw Error("Enter a valid positive SOL amount");
   const balance=await walletSol();if(balance-sol<MIN_SOL_RESERVE)throw Error("This would leave less than "+MIN_SOL_RESERVE+" SOL for fees and future transactions");
   inputMint=SOL;outputMint=f.mint;inputDecimals=9;amountRaw=toRaw(f.amount,9).toString();amountLabel=sol+" SOL";
  }else{
   const owned=await ownedRaw(f.mint);inputDecimals=owned.decimals;
   const requestedRaw=toRaw(f.amount,owned.decimals);
   if(requestedRaw>owned.raw)throw Error("Sell amount exceeds the connected wallet's verified token balance");
   amountRaw=requestedRaw.toString();
   inputMint=f.mint;outputMint=SOL;amountLabel=f.amount+" token";
  }
  const elapsed=Date.now()-lastOrderRequestAt;
  if(elapsed<2200)throw Error("Jupiter keyless tier is rate-limited. Wait "+Math.ceil((2200-elapsed)/1000)+" second(s) before requesting another quote.");
  lastOrderRequestAt=Date.now();
  const outDecimals=outputMint===SOL?9:await getDecimals(outputMint);
  let tradePrefs={};try{tradePrefs=JSON.parse(localStorage.getItem("toplad-workspace-settings-v1")||"{}")}catch(e){}
  const slippageBps=Math.max(50,Math.min(150,Number(tradePrefs.slippageBps)||100));
  const maxImpactPct=Math.max(1,Math.min(MAX_PRICE_IMPACT_PCT,Number(tradePrefs.maxImpact)||MAX_PRICE_IMPACT_PCT));
  const params=new URLSearchParams({inputMint,outputMint,amount:amountRaw,taker:wallet,slippageBps:String(slippageBps)});
  status("Requesting a fresh Jupiter quote…");
  const response=await fetch(JUP+"?action=jupiter-order&"+params.toString(),{headers:{accept:"application/json"}});
  const body=await response.json();if(!response.ok)throw Error(body.error||body.errorMessage||("Jupiter order HTTP "+response.status));
  if(!body.transaction||!body.requestId)throw Error(body.errorMessage||"Jupiter returned a quote without a signable transaction");
  const out=fromRaw(body.outAmount||"0",outDecimals);
  const impactRaw=body.priceImpactPct??body.priceImpact??null;
  let impactPct=null;if(impactRaw!==null&&Number.isFinite(Number(impactRaw)))impactPct=body.priceImpactPct!==undefined?Number(impactRaw)*100:Number(impactRaw);
  if(impactPct===null||!Number.isFinite(impactPct))throw Error("Quote rejected: Jupiter did not return usable price-impact data. No transaction will be signed.");
  if(impactPct>maxImpactPct)throw Error("Quote rejected: price impact "+impactPct.toFixed(2)+"% exceeds your "+maxImpactPct+"% settings limit");
  const route=Array.isArray(body.routePlan)?body.routePlan.map(x=>x.swapInfo?.label||x.label).filter(Boolean).join(" → "):"Jupiter routed";
  orderState=body;orderAt=Date.now();orderInfo={mode:f.mode,mint:f.mint,inputMint,outputMint,amountRaw,amountLabel,inputDecimals,outDecimals,out,impactPct,route};
  $("live-swap-quote").hidden=false;
  $("live-swap-quote").textContent=[
   (f.mode==="buy"?"BUY":"SELL")+" · "+amountLabel,
   "Token mint: "+f.mint,
   "Expected output: "+fmt(out,8)+(outputMint===SOL?" SOL":" token units"),
   "Router: "+(body.router||"Jupiter"),
   "Route: "+(route||"Jupiter route"),
   "Fee rate reported: "+(body.feeBps!==undefined?body.feeBps+" bps":"not supplied"),
   "Price impact: "+(impactPct!==null?impactPct.toFixed(2)+"%":"not supplied"),
   "Quote age: fresh",
   "This is an estimate; output can change and the transaction can fail."
  ].join("\n");
  $("live-swap-sign").hidden=false;
  status("Quote ready. Review details, then tap Sign in Phantom.");
 }
 async function signAndExecute(){
  if(!wallet)throw Error("Connect Phantom first");
  if(!orderState||!orderInfo)throw Error("Get a quote first");
  if(Date.now()-orderAt>25000){orderState=null;orderInfo=null;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;throw Error("Quote expired locally. Get a fresh quote before signing.");}
  if(!provider)return signViaDeeplink();
  if(!window.solanaWeb3?.VersionedTransaction)throw Error("Transaction library did not load. Refresh and try again.");
  const f=orderInfo;
  const prompt=[
   "You are about to request a REAL Solana swap.",
   f.mode==="buy"?"BUY "+f.amountLabel:"SELL "+f.amountLabel,
   "Token mint: "+f.mint,
   "Expected output: "+f.out+(f.outputMint===SOL?" SOL":" token units"),
   "Router: "+(orderState.router||"Jupiter"),
   "Reported fee: "+(orderState.feeBps!==undefined?orderState.feeBps+" bps":"not supplied"),
   "Price impact: "+(f.impactPct!==null?f.impactPct.toFixed(2)+"%":"not supplied"),
   "",
   "Only continue if this matches what you intend. Phantom will show the transaction for your approval. TopLad never receives your seed phrase.",
   "",
   "Continue to Phantom?"
  ].join("\n");
  if(!confirm(prompt))return;
  busy=true;$("live-swap-sign").disabled=true;status("Opening Phantom for your approval…");
  try{
   const bytes=Uint8Array.from(atob(orderState.transaction),c=>c.charCodeAt(0));
   const tx=window.solanaWeb3.VersionedTransaction.deserialize(bytes);
   const signed=await provider.signTransaction(tx);
   if(Date.now()-orderAt>25000){orderState=null;orderInfo=null;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;throw Error("Quote expired while Phantom was open. The signed transaction was not submitted; request a fresh quote.");}
   const signedBase64=btoa(String.fromCharCode(...signed.serialize()));
   status("Phantom signed. Submitting to Jupiter for confirmation…");
   const response=await fetch(JUP+"?action=jupiter-execute",{method:"POST",headers:{"Content-Type":"application/json",accept:"application/json"},body:JSON.stringify({signedTransaction:signedBase64,requestId:orderState.requestId})});
   const result=await response.json();
   if(!response.ok||result.status!=="Success")throw Error(result.error||result.errorMessage||result.code||("Jupiter execute "+response.status+" · "+(result.status||"failed")));
   const row={id:result.signature||result.txid||String(Date.now()),signature:result.signature||result.txid||null,createdAt:new Date().toISOString(),mode:f.mode,mint:f.mint,inputMint:f.inputMint,outputMint:f.outputMint,inputAmount:f.amountLabel,expectedOutput:f.out,actualInput:result.inputAmountResult||result.totalInputAmount||null,actualOutput:result.outputAmountResult||result.totalOutputAmount||null,actualInputDecimals:f.inputDecimals,actualOutputDecimals:f.outDecimals,router:orderState.router||null,status:result.status};
   let history=[];try{history=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");if(!Array.isArray(history))history=[]}catch{}
   history.unshift(row);localStorage.setItem(HISTORY_KEY,JSON.stringify(history.slice(0,100)));
   renderHistory();
   const sig=row.signature;
   status("Swap confirmed by Jupiter. Actual fill details saved below; refreshing live token holdings…",false);
   $("live-swap-result").innerHTML="";
   const msg=document.createElement("p");msg.className="tiny";msg.textContent="Confirmed · "+(row.mode==="buy"?"Bought":"Sold")+" · "+row.inputAmount+" · "+(sig?short(sig):"signature unavailable");
   $("live-swap-result").append(msg);
   if(sig){const a=document.createElement("a");a.href="https://solscan.io/tx/"+encodeURIComponent(sig);a.target="_blank";a.rel="noopener noreferrer";a.textContent="View transaction on Solscan";$("live-swap-result").append(a)}
   orderState=null;orderInfo=null;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;await renderPositions();window.dispatchEvent(new CustomEvent("toplad:live-swap-confirmed",{detail:{signature:sig,mint:f.mint,mode:f.mode}}));
  }finally{busy=false;$("live-swap-sign").disabled=false}
 }
 function renderHistory(){
  const host=$("live-swap-history");if(!host)return;host.replaceChildren();
  let rows=[];try{rows=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");if(!Array.isArray(rows))rows=[]}catch{}
  if(!rows.length){host.textContent="No live swap records saved on this device.";return}
  for(const item of rows.slice(0,5)){
   const p=document.createElement("p");p.className="tiny";p.textContent=new Date(item.createdAt).toLocaleString()+" · "+item.mode.toUpperCase()+" · "+short(item.mint)+" · "+item.inputAmount+(item.actualOutput!==null&&item.actualOutput!==undefined?" · filled "+rawAmount(item.actualOutput,item.actualOutputDecimals):" · fill amount unavailable")+" · "+item.status;
   if(item.signature){const a=document.createElement("a");a.href="https://solscan.io/tx/"+encodeURIComponent(item.signature);a.target="_blank";a.rel="noopener noreferrer";a.textContent=" Tx";p.append(" · ",a)}
   host.append(p);
  }
  renderPositions();
 }

 function rawAmount(raw,decimals){
  try{const n=BigInt(String(raw)),d=Number(decimals);if(!Number.isInteger(d)||d<0||d>18)return String(raw);const base=10n**BigInt(d),whole=n/base,frac=(n%base).toString().padStart(d,"0").replace(/0+$/,"");return frac?whole.toString()+"."+frac:whole.toString()}catch{return String(raw)}
 }
 function rawNumber(raw,decimals){const n=Number(rawAmount(raw,decimals));return Number.isFinite(n)?n:0}
 async function renderPositions(){
  /* Wallet balance rendering belongs to the terminal portfolio page.
     This module only asks the workspace to refresh after connection or a swap. */
  window.dispatchEvent(new CustomEvent("toplad:wallet-refresh"));
 }


 const PHANTOM_UL="https://phantom.app/ul/v1/";
 const EXT_PREFIX="toplad-phantom-session-v1:";
 const SESSION_KEY=EXT_PREFIX+"session",PUB_KEY=EXT_PREFIX+"dapp-public",SECRET_KEY=EXT_PREFIX+"dapp-secret",PHANTOM_KEY=EXT_PREFIX+"phantom-public",PENDING_KEY=EXT_PREFIX+"pending";
 function b58encode(bytes){const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";let n=0n;for(const b of bytes)n=(n<<8n)|BigInt(b);let out="";while(n>0n){out=alphabet[Number(n%58n)]+out;n/=58n}let zeros=0;while(zeros<bytes.length&&bytes[zeros]===0)zeros++;return "1".repeat(zeros)+out}
 function b58decode(text){const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";let n=0n;for(const c of text){const v=alphabet.indexOf(c);if(v<0)throw Error("Invalid base58 response");n=n*58n+BigInt(v)}let hex=n.toString(16);if(hex.length%2)hex="0"+hex;const body=n===0n?new Uint8Array(0):Uint8Array.from(hex.match(/.{2}/g),x=>parseInt(x,16));let zeros=0;while(zeros<text.length&&text[zeros]==="1")zeros++;const out=new Uint8Array(zeros+body.length);out.set(body,zeros);return out}
 function bytesToB64(bytes){let out="";for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out)}
 function b64ToBytes(text){return Uint8Array.from(atob(text),c=>c.charCodeAt(0))}
 function encryptForPhantom(payload){if(!sharedSecret)throw Error("Connect Phantom first");const nonce=window.nacl.randomBytes(24),message=new TextEncoder().encode(JSON.stringify(payload)),encrypted=window.nacl.box.after(message,nonce,sharedSecret);return {nonce:b58encode(nonce),payload:b58encode(encrypted)}}
 function decryptFromPhantom(data,nonce){if(!sharedSecret)throw Error("Phantom session encryption is missing. Connect again.");const clear=window.nacl.box.open.after(b58decode(data),b58decode(nonce),sharedSecret);if(!clear)throw Error("Could not decrypt Phantom response. Reconnect.");return JSON.parse(new TextDecoder().decode(clear))}
 function callbackUrl(type){const u=new URL(location.href);u.hash="";u.search="";u.searchParams.set("phantom_callback",type);return u.toString()}
 function cleanCallbackUrl(){const u=new URL(location.href);for(const key of ["phantom_callback","phantom_encryption_public_key","nonce","data","errorCode","errorMessage"])u.searchParams.delete(key);history.replaceState(null,"",u.pathname+(u.search?u.search:"")+u.hash)}
 function openPhantom(url){status("Opening Phantom securely. Approve there, then return to TopLad…");location.assign(url)}
 function restoreExternalSession(){try{const secret=sessionStorage.getItem(SECRET_KEY),remote=sessionStorage.getItem(PHANTOM_KEY),sess=sessionStorage.getItem(SESSION_KEY);if(secret&&remote&&sess){sharedSecret=window.nacl.box.before(b58decode(remote),b58decode(secret));wallet=sessionStorage.getItem(EXT_PREFIX+"wallet")||null;if(wallet){$("live-swap-wallet").textContent="Connected: "+short(wallet);$("live-swap-connect").textContent="Connected to Phantom";$("live-swap-connect").disabled=true;status("Connected to Phantom from Safari. Swaps require approval.");$("live-swap-disconnect").hidden=false;window.dispatchEvent(new CustomEvent("toplad:wallet-connected"));}}}catch(e){sharedSecret=null;wallet=null;status("Saved Phantom session could not be restored. Reconnect.",true)}}
 async function handlePhantomCallback(){const u=new URL(location.href),type=u.searchParams.get("phantom_callback");if(!type)return;if(u.searchParams.has("errorCode")){const msg=u.searchParams.get("errorMessage")||u.searchParams.get("errorCode");cleanCallbackUrl();status("Phantom cancelled or rejected: "+msg,true);return}try{const data=u.searchParams.get("data"),nonce=u.searchParams.get("nonce");if(!data||!nonce)throw Error("Phantom returned without a response. Connect again.");if(type==="connect"){const remote=u.searchParams.get("phantom_encryption_public_key"),secret=sessionStorage.getItem(SECRET_KEY);if(!remote||!secret)throw Error("Connection keys missing. Tap Connect Phantom again.");sharedSecret=window.nacl.box.before(b58decode(remote),b58decode(secret));const result=decryptFromPhantom(data,nonce);if(!result.public_key||!result.session)throw Error("Phantom connection response incomplete.");sessionStorage.setItem(PHANTOM_KEY,remote);sessionStorage.setItem(SESSION_KEY,result.session);sessionStorage.setItem(EXT_PREFIX+"wallet",result.public_key);wallet=result.public_key;cleanCallbackUrl();$("live-swap-wallet").textContent="Connected: "+short(wallet);$("live-swap-connect").textContent="Connected to Phantom";$("live-swap-connect").disabled=true;status("Connected to Phantom in Safari. Every swap requires approval.");$("live-swap-disconnect").hidden=false;window.dispatchEvent(new CustomEvent("toplad:wallet-connected"));await renderPositions();return}if(type==="signTransaction"){if(!sharedSecret)restoreExternalSession();const result=decryptFromPhantom(data,nonce),pending=JSON.parse(sessionStorage.getItem(PENDING_KEY)||"null");if(!result.transaction||!pending)throw Error("Signed transaction or pending quote missing. Get a fresh quote.");if(!Number.isFinite(Number(pending.createdAt))||Date.now()-Number(pending.createdAt)>25000){sessionStorage.removeItem(PENDING_KEY);throw Error("Quote expired while Phantom was open. The signed transaction was not submitted; get a fresh quote.");}status("Phantom signed the transaction. Sending to Jupiter…");const response=await fetch(JUP+"?action=jupiter-execute",{method:"POST",headers:{"Content-Type":"application/json",accept:"application/json"},body:JSON.stringify({signedTransaction:bytesToB64(b58decode(result.transaction)),requestId:pending.requestId})});const execution=await response.json();if(!response.ok||execution.status!=="Success")throw Error(execution.error||execution.errorMessage||execution.code||("Jupiter execute "+response.status+" · "+(execution.status||"failed")));const f=pending.info,sig=execution.signature||execution.txid||null,row={id:sig||String(Date.now()),signature:sig,createdAt:new Date().toISOString(),mode:f.mode,mint:f.mint,inputMint:f.inputMint,outputMint:f.outputMint,inputAmount:f.amountLabel,expectedOutput:f.out,actualInput:execution.inputAmountResult||execution.totalInputAmount||null,actualOutput:execution.outputAmountResult||execution.totalOutputAmount||null,actualInputDecimals:f.inputDecimals,actualOutputDecimals:f.outDecimals,router:pending.router||null,status:execution.status};let rows=[];try{rows=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");if(!Array.isArray(rows))rows=[]}catch{}rows.unshift(row);localStorage.setItem(HISTORY_KEY,JSON.stringify(rows.slice(0,100)));sessionStorage.removeItem(PENDING_KEY);cleanCallbackUrl();renderHistory();status("Swap confirmed by Jupiter. Refreshing wallet positions…");const box=$("live-swap-result");box.replaceChildren();const msg=document.createElement("p");msg.className="tiny";msg.textContent="Confirmed · "+(row.mode==="buy"?"Bought":"Sold")+" · "+row.inputAmount+" · "+(sig?short(sig):"signature unavailable");box.append(msg);if(sig){const a=document.createElement("a");a.href="https://solscan.io/tx/"+encodeURIComponent(sig);a.target="_blank";a.rel="noopener noreferrer";a.textContent="View transaction on Solscan";box.append(a)}orderState=null;orderInfo=null;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;await renderPositions();return}throw Error("Unknown Phantom response type")}catch(e){cleanCallbackUrl();status(e.message||"Phantom response could not be processed.",true)}}
 async function connectViaDeeplink(){if(!window.nacl)throw Error("Secure wallet library failed to load. Refresh.");const kp=window.nacl.box.keyPair();sessionStorage.setItem(PUB_KEY,b58encode(kp.publicKey));sessionStorage.setItem(SECRET_KEY,b58encode(kp.secretKey));const params=new URLSearchParams({app_url:location.origin+"/terminal/",dapp_encryption_public_key:b58encode(kp.publicKey),redirect_link:callbackUrl("connect"),cluster:"mainnet-beta"});openPhantom(PHANTOM_UL+"connect?"+params.toString())}
 async function signViaDeeplink(){const sess=sessionStorage.getItem(SESSION_KEY),pub=sessionStorage.getItem(PUB_KEY);if(!sess||!pub||!sharedSecret)throw Error("Connect Phantom in Safari first.");const encrypted=encryptForPhantom({session:sess,transaction:b58encode(b64ToBytes(orderState.transaction))});sessionStorage.setItem(PENDING_KEY,JSON.stringify({requestId:orderState.requestId,router:orderState.router||null,info:orderInfo,createdAt:Date.now()}));const params=new URLSearchParams({dapp_encryption_public_key:pub,nonce:encrypted.nonce,redirect_link:callbackUrl("signTransaction"),payload:encrypted.payload});openPhantom(PHANTOM_UL+"signTransaction?"+params.toString())}

 async function disconnect(){
  try{if(provider&&typeof provider.disconnect==="function")await provider.disconnect()}catch(e){}
  provider=null;wallet=null;sharedSecret=null;orderState=null;orderInfo=null;
  for(const key of Object.keys(sessionStorage)){if(key.startsWith(EXT_PREFIX))sessionStorage.removeItem(key)}
  $("live-swap-wallet").textContent="Not connected";$("live-swap-connect").textContent="Connect Phantom for trading";$("live-swap-connect").disabled=false;
  $("live-swap-disconnect").hidden=true;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;
  status("This browser session is disconnected. Revoke TopLad in Phantom connected-app settings as well if you want to remove its wallet permission.");
  await renderPositions();window.dispatchEvent(new CustomEvent("toplad:wallet-disconnected"));
 }
 async function connect(){
  provider=getProvider();if(!provider||!provider.isPhantom){provider=null;return connectViaDeeplink();}
  const result=await provider.connect();wallet=result.publicKey?.toString()||provider.publicKey?.toString();if(!wallet)throw Error("Phantom did not return a wallet address");try{sessionStorage.setItem(EXT_PREFIX+"wallet",wallet)}catch{}
  $("live-swap-wallet").textContent="Connected: "+short(wallet);$("live-swap-connect").textContent="Connected to Phantom";$("live-swap-connect").disabled=true;
  status("Wallet connected. Swaps are manual and require Phantom approval.");$("live-swap-disconnect").hidden=false;window.dispatchEvent(new CustomEvent("toplad:wallet-connected"));await renderPositions();
 }

 const amountInput=$("live-swap-amount");
 if(amountInput){
  const fill=document.createElement("button");fill.type="button";fill.className="btn secondary";fill.textContent="Use wallet token balance";fill.style.marginTop="6px";
  amountInput.parentElement.append(fill);
  fill.addEventListener("click",async()=>{try{if($("live-swap-direction").value!=="sell")throw Error("Switch direction to Sell first");if(!wallet)throw Error("Connect Phantom first");const mint=$("live-swap-mint").value.trim();if(!base58.test(mint))throw Error("Enter the token mint first");const owned=await ownedRaw(mint);if(owned.raw<=0n)throw Error("No token balance available to sell");amountInput.value=fromRaw(owned.raw,owned.decimals);status("Filled with the verified wallet balance. Review the amount and request a fresh quote.");}catch(e){status(e.message,true)}});
 }

 $("live-swap-connect")?.addEventListener("click",()=>connect().catch(e=>status(e.message,true)));
 $("live-swap-disconnect")?.addEventListener("click",()=>disconnect().catch(e=>status(e.message,true)));
 $("live-swap-direction")?.addEventListener("change",()=>{orderState=null;orderInfo=null;$("live-swap-sign").hidden=true;$("live-swap-quote").hidden=true;$("live-swap-amount").placeholder=$("live-swap-direction").value==="buy"?"SOL amount":"Token amount to sell"});
 $("live-swap-quote-button")?.addEventListener("click",async()=>{if(busy)return;busy=true;const button=$("live-swap-quote-button");if(button)button.disabled=true;try{$("live-swap-sign").hidden=true;orderState=null;orderInfo=null;await createOrder()}catch(e){status(e.message,true)}finally{busy=false;if(button)button.disabled=false}});
 $("live-swap-sign")?.addEventListener("click",()=>{if(busy)return;signAndExecute().catch(e=>status(e.message,true))});
 window.addEventListener("toplad:wallet-refresh",()=>{if(wallet&&!busy)renderPositions()});
 restoreExternalSession();
 handlePhantomCallback();
 renderHistory();

})();