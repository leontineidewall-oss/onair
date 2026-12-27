// end to end: node test/site.js  (fake Jupiter, RPC, Upstash and PumpPortal; real pages, real API code, real ed25519)
const { chromium } = require("playwright"); const crypto = require("crypto"); const { srv, M, L } = require("./server");
const OUT = "/tmp/onair-test"; require("fs").mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const t = (ok, name) => { ok ? pass++ : fail++; console.log((ok ? "ok   " : "FAIL ") + name); };
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"; const b58 = buf => { let x = BigInt("0x" + (Buffer.from(buf).toString("hex") || "0")), s = ""; while (x > 0n) { s = B58[Number(x % 58n)] + s; x /= 58n; } for (const b of buf) { if (b) break; s = "1" + s; } return s; };
const FAKE_WIRE = mint => { class FW { constructor(){ setTimeout(() => { this.onopen && this.onopen(); let i = 0; const names = [["Moon Cat", "MCAT"], ["visit evil.com", "EVIL"], ["Late Night", "LATE"], ["Gm Chat", "GMCHAT"]];
  this.t = setInterval(() => { const n = names[i % names.length]; i++; this.onmessage && this.onmessage({ data: JSON.stringify({ txType: "create", name: n[0], symbol: n[1], mint: "M" + i, marketCapSol: 28 + i }) });
    if (window.__mint && i % 2 === 0) this.onmessage({ data: JSON.stringify({ txType: i % 4 ? "buy" : "sell", mint: window.__mint, solAmount: i % 4 ? .4 : 2.5, traderPublicKey: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", marketCapSol: 60 }) }); }, 500); }, 150); } send(){} close(){ clearInterval(this.t); } } window.WebSocket = FW;
  window.__spoken = []; const ss = window.speechSynthesis; if (ss) { ss.speak = u => { window.__spoken.push(u.text); setTimeout(() => { u.onstart && u.onstart(); setTimeout(() => u.onend && u.onend(), 300); }, 10); }; ss.cancel = () => {}; } };
async function api(path, body){ const r = await fetch("http://localhost:4521/api/onair?" + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); return [r.status, await r.json()]; }

srv.listen(4521, async () => { const realFetch = global.fetch; const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = async (u, o) => { o = o || {}; const p = await b.newPage({ viewport: o.vp || { width: 1440, height: 900 } }); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/favicon/.test(m.text())) p.errs.push(m.text()); });
    await p.addInitScript(FAKE_WIRE); if (o.mint) await p.addInitScript(m => { window.__mint = m; }, o.mint); if (o.init) await p.addInitScript(o.init); await p.goto("http://localhost:4521" + u); await p.waitForTimeout(o.wait || 2500); return p; };
  try {
    // ---- before launch
    let [s, j] = await api("a=config"); t(s === 200 && j.launch === false && j.tiers.length === 4, "api: config says not launched, four tiers");
    [s, j] = await api("a=feed"); t(s === 200 && j.live === false, "api: feed is honest when the store isn't set up");
    [s, j] = await api("a=line", { wallet: "x" }); t(s === 400 && /launch/.test(j.error), "api: lines refused before launch");
    [s, j] = await api("a=sol"); t(s === 200 && j.price === 123.45, "api: SOL from Jupiter");
    let p = await page("/?nointro", { wait: 4000 });
    t(p.errs.length === 0, "home: no errors " + p.errs.join(" | "));
    t(await p.$eval("#c1", e => e.textContent) === "$123.45" && await p.$eval("#nsol", e => e.textContent) === "$123.45", "home: SOL price live in cells and nav");
    t(await p.$eval("#c2", e => e.textContent) === "391,234,567", "home: slot live");
    t(await p.$eval("#c3", e => e.textContent) === "—", "home: $ONAIR shows a dash before launch");
    t(+(await p.$eval("#c4", e => e.textContent)) >= 3, "home: wire counter counts new coins");
    const chat = await p.$$eval("#chat li", l => l.map(x => x.textContent).join("\n")); t(/Moon Cat/.test(chat) && !/evil/i.test(chat), "home: chat shows new coins and skips unsafe names");
    t(await p.$eval("#wsrc", e => e.textContent) === "warm-up · new pump.fun coins, live", "home: wire label says warm-up");
    t(await p.$eval("#st", c => c.dataset.ok === "1" && !c.hidden), "home: 3D studio renders");
    await p.screenshot({ path: OUT + "/home.png" });
    t(await p.$eval("#tsign", e => e.disabled), "try: signing closed before launch");
    await p.evaluate(() => document.getElementById("try").scrollIntoView()); await p.waitForTimeout(800);
    await p.$eval("#ts", e => { e.value = 1000 * (Math.log10(1.2) + 2) / 3; e.dispatchEvent(new Event("input")); }); t(await p.$eval(".tr.on", e => e.dataset.t) === "2" && /\/ 140/.test(await p.$eval("#tn", e => e.textContent)), "try: 1.2 SOL lights the 140-character tier");
    await p.$eval("#ts", e => { e.value = 0; e.dispatchEvent(new Event("input")); }); t(await p.$eval(".tr.on", e => e.dataset.t) === "-1", "try: 0.01 SOL carries no line");
    await p.$eval("#ts", e => { e.value = 600; e.dispatchEvent(new Event("input")); }); await p.fill("#tl", "go to scam.com now"); await p.click("#tgo"); t(/links/.test(await p.$eval("#tnote", e => e.textContent)), "try: links are refused");
    await p.fill("#tl", "x".repeat(120)); t(await p.$eval("#tn", e => e.classList.contains("over")), "try: counter turns red past the tier");
    await p.fill("#tl", "gm chat. read this out loud."); await p.click("#tgo"); await p.waitForTimeout(500); t((await p.evaluate(() => window.__spoken)).includes("gm chat. read this out loud."), "try: the voice reads the line");
    await p.evaluate(() => document.querySelector('.st[data-k="2"]').scrollIntoView({ block: "center" })); await p.waitForTimeout(1200); t(await p.$eval("#lc", e => e.dataset.k) === "2" && await p.$eval("#lnow", e => e.textContent) === "03", "how: the card follows the steps");
    await p.evaluate(() => document.getElementById("wire").scrollIntoView()); await p.waitForTimeout(600); t((await p.$$("#live li:not(.empty)")).length >= 3 && /first line/.test(await p.$eval("#feed", e => e.textContent)), "wire: live list fills, lines show an honest empty state");
    await p.keyboard.press("/"); await p.waitForTimeout(200); await p.fill("#tin", "len 0.3"); await p.keyboard.press("Enter"); await p.waitForTimeout(200); t(/80 characters/.test(await p.$eval("#tout", e => e.textContent)), "terminal: len computes the tier");
    await p.keyboard.press("Escape"); await p.click("#snd"); await p.waitForTimeout(400); t(await p.$eval("#snd", e => e.getAttribute("aria-pressed")) === "true" && (await p.evaluate(() => window.__spoken)).includes("We're on air."), "stream: sound turns on and greets");
    t(!(await p.evaluate(() => document.body.innerText)).match(/\bdemo\b|\bpreview\b|lorem/i), "copy: no demo or preview words");
    await p.close();
    // intro
    p = await page("/", { wait: 900 }); t(await p.evaluate(() => document.documentElement.classList.contains("i")), "intro: plays on first visit"); await p.screenshot({ path: OUT + "/intro.png" }); await p.waitForTimeout(2600);
    t(!(await p.evaluate(() => document.documentElement.classList.contains("i"))), "intro: ends by itself"); await p.reload(); await p.waitForTimeout(500); t(!(await p.evaluate(() => document.documentElement.classList.contains("i"))), "intro: once per tab"); await p.close();
    // no WebGL: the still
    p = await page("/?nointro", { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(k, o){ return /webgl/.test(k) ? null : g.call(this, k, o); }; } });
    t(await p.$eval("#stimg", e => !e.hidden && e.naturalWidth > 0), "studio: a still when WebGL is missing"); await p.close();
    // mobile
    p = await page("/?nointro", { vp: { width: 390, height: 844 } }); t(await p.evaluate(() => document.documentElement.scrollWidth <= 391), "mobile: no sideways scroll"); await p.screenshot({ path: OUT + "/mobile.png", fullPage: false }); await p.close();
    p = await page("/docs"); t(p.errs.length === 0 && /ONAIR\(7\)/.test(await p.textContent("body")), "docs: the manual loads"); await p.screenshot({ path: OUT + "/docs.png" }); await p.close();
    p = await page("/nope"); t(/isn't on air/.test(await p.textContent("h1")), "404: off air"); await p.close();

    // ---- after launch: real signatures, a buy on chain, one line per buy
    const MINT = "onairMint1111111111111111111111111111111111"; process.env.ONAIR_MINT = MINT; process.env.UPSTASH_REDIS_REST_URL = "https://fake.upstash.io"; process.env.UPSTASH_REDIS_REST_TOKEN = "x"; L.memo.clear();
    M.coin = { id: MINT, usdPrice: .00042, mcap: 420000, holderCount: 1337 };
    const kp = crypto.generateKeyPairSync("ed25519"), pub = kp.publicKey.export({ format: "der", type: "spki" }).slice(-32), W = b58(pub);
    const signed = (line, at) => { at = at || new Date().toISOString(); return { wallet: W, line, at, sig: b58(crypto.sign(null, Buffer.from(L.message(W, line, at)), kp.privateKey)) }; };
    const buy = (sig, sol, ago) => { M.sigs[W] = [{ signature: sig, blockTime: Math.floor((Date.now() - (ago || 60e3)) / 1000), err: null }].concat(M.sigs[W] || []);
      M.txs[sig] = { meta: { preBalances: [5e9], postBalances: [5e9 - sol * 1e9], preTokenBalances: [], postTokenBalances: [{ owner: W, mint: MINT, uiTokenAmount: { amount: "1000000" } }] }, transaction: { message: { accountKeys: [{ pubkey: W }] } } }; };
    [s, j] = await api("a=line", signed("gm chat")); t(s === 404 && /no fresh/.test(j.error), "line: refused without a fresh buy");
    buy("sigA", .3); [s, j] = await api("a=line", signed("x".repeat(90))); t(s === 400 && /80 characters/.test(j.error), "line: sized by the SOL spent (0.3 SOL → 80)");
    [s, j] = await api("a=line", Object.assign(signed("gm chat"), { sig: signed("other").sig })); t(s === 400 && /signature/.test(j.error), "line: a forged signature is refused");
    [s, j] = await api("a=line", signed("gm chat", new Date(Date.now() - 6 * 60e3).toISOString())); t(s === 400 && /too old/.test(j.error), "line: an old signature is refused");
    [s, j] = await api("a=line", signed("follow @scammer")); t(s === 400 && /links/.test(j.error), "line: handles are refused");
    [s, j] = await api("a=line", signed("gm chat. we bond tonight.")); t(s === 200 && j.line.sol === .3 && j.line.tx === "sigA", "line: accepted and tied to the buy");
    [s, j] = await api("a=line", signed("again")); t(s === 404, "line: one line per buy");
    buy("sigOld", 2, 11 * 60e3); [s, j] = await api("a=line", signed("late")); t(s === 404, "line: buys older than 10 minutes don't count");
    [s, j] = await api("a=feed"); t(j.live && j.lines.length === 1 && j.lines[0].line === "gm chat. we bond tonight.", "feed: the line is in the feed");
    [s, j] = await api("a=config"); t(j.launch && j.lines && j.mint === MINT, "config: launched");
    p = await page("/?nointro", { mint: MINT, wait: 4500 });
    t(p.errs.length === 0, "launched: no errors " + p.errs.join(" | "));
    t(await p.$eval("#c3", e => e.textContent) === "$420.0K" && /1,337 holders/.test(await p.$eval("#c3s", e => e.textContent)), "launched: market cap and holders live");
    t(!(await p.$eval("#tsign", e => e.disabled)), "launched: signing opens");
    const ch2 = await p.$$eval("#chat li", l => l.map(x => x.className + ":" + x.textContent).join("\n")); t(/buy:BUY0\.40 SOL · 7xKX…gAsU/.test(ch2) && /ai:/.test(ch2), "launched: $ONAIR buys show, big sells get roasted");
    t(/gm chat\. we bond tonight\./.test(await p.$eval("#feed", e => e.textContent)), "launched: lines read show in the wire");
    buy("sigB", 1.5); await api("a=line", signed("hello from the chain")); await p.waitForTimeout(5000);
    t(/hello from the chain/.test(await p.$$eval("#chat li.line", l => l.map(x => x.textContent).join(" "))), "launched: a new line pops into the stream");
    await p.click("#snd"); await p.waitForTimeout(2500); t((await p.evaluate(() => window.__spoken)).some(x => /hello from the chain|We're on air/.test(x)), "launched: the stream speaks with sound on");
    await p.screenshot({ path: OUT + "/launched.png" }); await p.close();
  } catch (e) { fail++; console.log("FAIL crashed:", e.stack); }
  console.log(`\n${pass}/${pass + fail} pass`); await b.close(); srv.close(); process.exit(fail ? 1 : 0); });
