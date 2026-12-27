// onair · the home page: the studio, the wire, the lines, the voice tool
import { $, $$, api, set, esc, fmt, tick, reveal, words, glide, spy, navSolid, clock, term, toast, voice, wire, safeName, tierFor, message, BAD, connect, signText, CFG, D } from "./core.js?v=1";

// ---- intro: the lamp strikes on, once per tab
const H = document.documentElement;
if (H.classList.contains("i")) { const done = () => { const i = $("#intro"); if (!i || i.classList.contains("out")) return; i.classList.add("out"); try { sessionStorage.setItem("onair:intro", 1); } catch (e) {} setTimeout(() => { H.classList.remove("i"); }, 700); };
  setTimeout(done, 2300); $("#skip").addEventListener("click", done); $("#intro").addEventListener("click", done); }

words(); reveal(); glide(); spy(); navSolid(); clock(); term.init();

// ---- the studio
const low = /lowfx/.test(location.search) || (navigator.hardwareConcurrency || 8) < 4 || innerWidth <= 700;
let st = null; const fallback = () => { $("#st").hidden = true; $("#stimg").hidden = false; };
try { const ok = (() => { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); })();
  if (!ok) fallback(); else { const m = await import("./studio.js?v=1"); st = m.studio($("#st"), { low, offset: (W, H) => W < 600 ? -W * .04 : W / H > 1.1 ? -W * .16 : -W * .1 }); if (!st) fallback(); } } catch (e) { fallback(); }
voice.sub(l => { if (st) st.talk(l); });

// little waveforms that follow the voice
const bars = (cv, n, col) => { const x = cv.getContext("2d"), hist = new Array(n).fill(0); let t = 0;
  const draw = () => { requestAnimationFrame(draw); t += .05; const lv = voice.level; hist.push(lv > 0 ? lv : .08 + .05 * Math.sin(t)); hist.shift(); const W = cv.width, Hh = cv.height, w = W / n; x.clearRect(0, 0, W, Hh);
    hist.forEach((v, i) => { const h = Math.max(Hh * .1, v * Hh * (.55 + .45 * Math.sin(i * 1.7 + t * 3) ** 2)); x.fillStyle = col(i / n, v); const r = Math.min(w * .25, 4); x.beginPath(); x.roundRect(i * w + w * .22, (Hh - h) / 2, w * .56, h, r); x.fill(); }); }; draw(); };
bars($("#cwv"), 16, () => "#ff4a32"); bars($("#twv"), 56, (p, v) => v > .05 ? "#ff4a32" : "rgba(255,255,255,.16)");

// ---- sound
const snd = $("#snd"); snd.addEventListener("click", () => { voice.on = !voice.on; snd.setAttribute("aria-pressed", voice.on); snd.querySelector("span").textContent = voice.on ? "sound on" : "tap for sound"; if (voice.on) { voice.pick(); say("We're on air.", "on air"); } else speechSynthesis.cancel(); });
if (!voice.ok()) { snd.disabled = true; snd.querySelector("span").textContent = "no voice in this browser"; }

// ---- the stream: chat, caption, what it says
const chat = $("#chat"), cap = $("#ctx"), MAXC = 6;
function push(html, cls){ const li = document.createElement("li"); if (cls) li.className = cls; li.innerHTML = html; chat.appendChild(li); while (chat.children.length > MAXC) (chat.querySelector("li:not(.line)") || chat.firstElementChild).remove();
  const ls = chat.querySelectorAll("li.line"); if (ls.length > 2) ls[0].remove(); }
function list(id, html, cls){ const ol = $("#" + id); const e = ol.querySelector(".empty"); if (e) e.remove(); const li = document.createElement("li"); if (cls) li.className = cls; li.innerHTML = html; ol.prepend(li); while (ol.children.length > 24) ol.lastElementChild.remove(); }
let lastSaid = 0; const lines = [];
function say(text, shown){ cap.textContent = shown || text; if (!voice.on) return Promise.resolve(); lastSaid = Date.now(); return voice.say(text); }
async function pump(){ if (voice.busy || !lines.length) return; const l = lines.shift(); if (st) st.react(); await say(l.line, "reading: “" + l.line + "”"); }
setInterval(pump, 600);

const ROAST = ["seller spotted. we'll miss you. not really.", "paper hands, live on air.", "and there goes another one. bye.", "sold? bold. the chat will remember.", "thanks for the liquidity.", "you'll be back. they always come back."];
let cfg = { launch: false, mint: null }, seen = 0, trades = 0;
try { cfg = await api("config"); } catch (e) {}
const mint = cfg.mint || CFG.ca || null;
set("cav", mint || D); if (mint) $("#ca").addEventListener("click", () => navigator.clipboard.writeText(mint).then(() => toast("contract address copied")));
if (mint) { set("c4s", "$ONAIR trades since you opened this"); set("wl", "$ONAIR trades + new coins · live"); }

wire(mint, ev => {
  if (ev.type === "up") { set("wsrc", mint ? "live · $ONAIR trades and new pump.fun coins" : "warm-up · new pump.fun coins, live"); return; }
  if (ev.type === "down") { set("wsrc", "the wire dropped · reconnecting"); return; }
  if (ev.type === "new") { const nm = safeName(ev.name), sy = safeName(String(ev.symbol || "").replace(/^\$+/, "")); seen++; if (!mint) set("c4", fmt.num(seen)); set("wc", fmt.num(seen) + " new");
    if (!nm || !sy) return; const mc = ev.mcap ? fmt.num(ev.mcap, 1) + " SOL mcap" : "";
    push("<em>NEW</em>" + esc(nm) + " · $" + esc(sy.toUpperCase()));
    list("live", "<em>NEW</em><span>" + esc(nm) + " · $" + esc(sy.toUpperCase()) + "</span><i>" + (mc || D) + "</i>");
    if (st && Math.random() < .35) st.react();
    if (!voice.busy && !lines.length && Date.now() - lastSaid > 9000) say("New coin. " + nm + ".", "new on pump.fun: " + nm); else if (!voice.busy) cap.textContent = "new on pump.fun: " + nm;
    return; }
  if (ev.type === "buy" || ev.type === "sell") { trades++; set("c4", fmt.num(trades)); const w = fmt.short(ev.wallet), s = ev.sol;
    push("<em>" + ev.type.toUpperCase() + "</em>" + fmt.sol(s) + " · " + esc(w), ev.type);
    list("live", "<em>" + ev.type.toUpperCase() + "</em><span>" + fmt.sol(s) + " · " + esc(w) + "</span><i>" + (ev.mcap ? fmt.num(ev.mcap, 1) + " SOL mcap" : D) + "</i>", ev.type);
    if (st) st.react();
    if (ev.type === "sell" && s >= 1) { const r = ROAST[Math.floor(Math.random() * ROAST.length)]; push("“" + esc(r) + "”", "ai"); lines.push({ line: r }); }
    else if (ev.type === "buy" && !voice.busy && !lines.length && Date.now() - lastSaid > 5000) say("New buy. " + (+s).toFixed(2) + " sol.", "buy: " + fmt.sol(s)); }
});

// ---- lines from the chain
const read = new Set(); let first = true;
async function feed(){ try { const f = await api("feed"); if (!f.live) { set("fl", D); return; } set("fl", fmt.num(f.lines.length) + (f.lines.length === 50 ? "+" : ""));
    const fresh = f.lines.filter(l => !read.has(l.tx)).reverse();
    for (const l of fresh) { read.add(l.tx); list("feed", "<em>LINE</em><span>" + esc(l.line) + "</span><i>" + fmt.sol(l.sol) + " · " + esc(fmt.short(l.wallet)) + "</i>");
      if (!first) { push("<em>LINE</em>" + esc(l.line), "line"); lines.push(l); } }
    first = false; } catch (e) {} }
feed(); setInterval(feed, 4000);

// ---- live numbers
async function stats(){ try { const s = await api("sol"); tick($("#c1"), s.price, fmt.usd); set("nsol", fmt.usd(s.price)); } catch (e) { set("c1", D); }
  try { const c = await api("coin"); if (c.live) { tick($("#c3"), c.mcap, fmt.big); set("c3s", "market cap · " + fmt.num(c.holders) + " holders"); } else { set("c3", D); set("c3s", "goes live at launch"); } } catch (e) { set("c3", D); } }
async function slot(){ try { const s = await api("slot"); tick($("#c2"), s.slot, v => fmt.num(v)); } catch (e) { set("c2", D); } }
stats(); slot(); setInterval(stats, 30000); setInterval(slot, 4000);
if (!mint) set("c4", "0");

// ---- how: the card follows the step on screen
const lc = $("#lc"), rows = $$(".lrow");
const step = k => { lc.dataset.k = k; lc.style.setProperty("--k", k); rows.forEach((r, i) => { r.classList.toggle("on", i <= k); r.classList.toggle("now", i === k); }); set("lnow", "0" + (k + 1)); $$(".st").forEach(s => s.classList.toggle("on", +s.dataset.k === k)); };
step(0); const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) step(+e.target.dataset.k); }), { rootMargin: "-45% 0px -45% 0px" }); $$(".st").forEach(s => so.observe(s));

// ---- try the voice
const tl = $("#tl"), ts = $("#ts"), tn = $("#tn"), note = $("#tnote");
const solOf = () => +Math.pow(10, -2 + 3 * (+ts.value / 1000)).toPrecision(2);
function upd(){ const s = solOf(), t = tierFor(s), max = t ? t.chars : 0, len = tl.value.trim().length; set("tsv", s + " SOL"); ts.style.setProperty("--f", ts.value / 10 + "%");
  tn.textContent = len + " / " + (max || 0); tn.classList.toggle("over", len > max);
  const ti = t ? [.05, .25, 1, 5].indexOf(t.sol) : -1; $$(".tr").forEach(r => r.classList.toggle("on", +r.dataset.t === ti)); }
tl.addEventListener("input", upd); ts.addEventListener("input", upd); upd();
const why = () => { const s = solOf(), t = tierFor(s), txt = tl.value.trim(); if (!txt) return "write a line first"; if (!t) return "buys under 0.05 SOL don't carry a line"; if (txt.length > t.chars) return "a " + s + " SOL buy carries " + t.chars + " characters"; if (BAD.test(txt)) return "no links, addresses, long numbers or slurs"; return null; };
$("#tgo").addEventListener("click", () => { const w = why(); if (w) { note.textContent = w; note.className = "note err"; return; } note.textContent = "reading it in your browser's voice"; note.className = "note"; voice.say(tl.value.trim(), { force: true }).then(ok => { note.textContent = ok ? "that's how the stream says it." : "your browser couldn't play the voice"; }); if (st) st.react(); });
const sign = $("#tsign"); if (!cfg.launch || !cfg.lines) { sign.disabled = true; sign.title = "lines open when $ONAIR launches"; }
sign.addEventListener("click", async () => { const w = why(); if (w) { note.textContent = w; note.className = "note err"; return; }
  try { note.className = "note"; note.textContent = "connect your wallet"; const wallet = await connect(); const at = new Date().toISOString(), line = tl.value.trim(); note.textContent = "sign the line in your wallet. it's free";
    const sig = await signText(message(wallet, line, at)); note.textContent = "checking your buy on chain…"; const r = await api("line", null, { wallet, line, at, sig });
    note.textContent = "on air. your line is in the queue."; note.className = "note ok"; toast("your line is on air"); feed(); } catch (e) { note.textContent = e.message || "that didn't work"; note.className = "note err"; } });
if (!cfg.launch) note.textContent = "Your browser's voice reads it here. Signing opens when $ONAIR launches.";

// ---- terminal extras
term.add("sound", "turn the stream's sound on or off", () => { snd.click(); return voice.on ? "sound on" : "sound off"; });
