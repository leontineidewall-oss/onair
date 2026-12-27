// onair · shared: data, formatting, the voice, the live pump.fun wire, scroll and the terminal
export const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
export const CFG = window.ONAIR_CONFIG || {}, D = "—";
const cache = {};
export async function api(a, p, post){ const k = new URLSearchParams(Object.assign({ a }, p || {})).toString();
  if (!post && cache[k] && Date.now() - cache[k].t < 3000) return cache[k].v;
  const r = await fetch("/api/onair?" + k, post ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(post) } : { headers: { accept: "application/json" } });
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error((j && j.error) || "unavailable right now"), { status: r.status }); if (!post) cache[k] = { t: Date.now(), v: j }; return j; }
export const set = (id, v) => { const e = typeof id === "string" ? document.getElementById(id) : id; if (e) e.textContent = v; return e; };
export const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const fmt = {
  num: (v, d) => v == null || !isFinite(v) ? D : (+v).toLocaleString("en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }),
  usd: v => v == null || !isFinite(v) ? D : "$" + (+v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  big: v => v == null || !isFinite(v) ? D : v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + (v / 1e3).toFixed(1) + "K" : "$" + v.toFixed(0),
  sol: v => v == null || !isFinite(v) ? D : (+v < 10 ? (+v).toFixed(2) : (+v).toFixed(1)) + " SOL",
  short: a => a ? a.slice(0, 4) + "…" + a.slice(-4) : D,
  ago: t => { if (!t) return D; const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : Math.floor(s / 3600) + "h ago"; } };
export const TIERS = [{ sol: .05, chars: 40 }, { sol: .25, chars: 80 }, { sol: 1, chars: 140 }, { sol: 5, chars: 280 }];
export const tierFor = s => { let t = null; for (const x of TIERS) if (s >= x.sol) t = x; return t; };
export const message = (wallet, line, at) => "onair · read my line\n" + line + "\nwallet " + wallet + "\nat " + at;
export const BAD = /(https?:\/\/|www\.|\.(com|io|xyz|fun|net|org|gg|app)\b|t\.me|discord\.gg|@\w{3,}|\b[1-9A-HJ-NP-Za-km-z]{32,44}\b|\d{7,}|\bn[i1]gg|\bf[a@]gg|\bk[i1]ll (yo)?u|\bretard|\btr[a@]nny|\bkike|\bsp[i1]c\b|\bchink)/i;

// ---- the voice: the browser's own speech, with a level the streamer's mouth follows
export const voice = { on: false, level: 0, busy: false, q: [], listeners: new Set(), v: null,
  pick(){ const vs = speechSynthesis.getVoices(); this.v = vs.find(v => /en(-|_)(US|GB)/i.test(v.lang) && /Google|Samantha|Daniel|Aria|Guy|Natural/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || vs[0] || null; },
  ok(){ return "speechSynthesis" in window; },
  say(text, o){ o = o || {}; return new Promise(done => { if (!this.ok()) return done(false); const u = new SpeechSynthesisUtterance(text); if (!this.v) this.pick(); if (this.v) u.voice = this.v; u.rate = o.rate || 1.02; u.pitch = o.pitch || 1.05; u.volume = this.on || o.force ? 1 : 0;
    let kick = 0; const pulse = () => { kick = 1; }; u.onboundary = pulse; let raf; const lv = () => { kick = Math.max(.35, kick * .9); this.level = .45 + .55 * kick * Math.random(); this.emit(); raf = requestAnimationFrame(lv); };
    u.onstart = () => { this.busy = true; lv(); if (o.start) o.start(); }; const end = ok => { cancelAnimationFrame(raf); this.level = 0; this.busy = false; this.emit(); done(ok); };
    u.onend = () => end(true); u.onerror = () => end(false); speechSynthesis.speak(u); }); },
  emit(){ this.listeners.forEach(f => f(this.level)); }, sub(f){ this.listeners.add(f); return () => this.listeners.delete(f); } };
if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => voice.pick();

// ---- the wire: live pump.fun launches and $ONAIR trades, straight from PumpPortal's public stream
export function wire(mint, on){ let ws, dead = false, tries = 0; const open = () => { if (dead) return; try { ws = new WebSocket("wss://pumpportal.fun/api/data"); } catch (e) { on({ type: "down" }); return; }
    ws.onopen = () => { tries = 0; on({ type: "up" }); ws.send(JSON.stringify({ method: "subscribeNewToken" })); if (mint) ws.send(JSON.stringify({ method: "subscribeTokenTrade", keys: [mint] })); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!m || !m.txType) return;
      if (m.txType === "create") on({ type: "new", name: m.name, symbol: m.symbol, mint: m.mint, mcap: m.marketCapSol, sol: m.solAmount, at: Date.now() });
      else if (mint && m.mint === mint) on({ type: m.txType, sol: m.solAmount, wallet: m.traderPublicKey, mcap: m.marketCapSol, sig: m.signature, at: Date.now() }); };
    ws.onclose = () => { on({ type: "down" }); if (!dead) setTimeout(open, Math.min(30000, 1500 * 2 ** tries++)); }; ws.onerror = () => { try { ws.close(); } catch (x) {} }; };
  open(); return () => { dead = true; try { ws.close(); } catch (x) {} }; }
// what the stream may say from a coin name: printable, short, no links or slurs
export const safeName = s => { s = String(s || "").normalize("NFKC").replace(/[^\p{L}\p{N} .,'!?$&-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 28); return !s || BAD.test(s) ? null : s; };

// ---- wallet
const B = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function b58(bytes){ let x = 0n, s = ""; for (const b of bytes) x = x * 256n + BigInt(b); while (x > 0n) { s = B[Number(x % 58n)] + s; x /= 58n; } for (const b of bytes) { if (b) break; s = "1" + s; } return s; }
const prov = () => (window.phantom && window.phantom.solana) || window.solflare || window.backpack || window.solana;
export async function connect(){ const p = prov(); if (!p || !p.connect) throw new Error("no Solana wallet in this browser"); const r = await p.connect(); return ((r && r.publicKey) || p.publicKey).toString(); }
export async function signText(t){ const p = prov(); if (!p || !p.signMessage) throw new Error("this wallet can't sign messages"); const r = await p.signMessage(new TextEncoder().encode(t), "utf8"); return b58(r.signature || r); }

// ---- page bits
export function clock(){ const u = $("#utc"); const t = () => { if (u) u.textContent = new Date().toISOString().slice(11, 19); }; t(); setInterval(t, 1000); }
export function navSolid(){ const n = $(".top"), p = $(".top .prog"); if (!n) return; const f = () => { n.classList.toggle("solid", scrollY > 24); if (p) p.style.setProperty("--p", (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) * 100).toFixed(1) + "%"); }; f(); addEventListener("scroll", f, { passive: true });
  $$(".top .links a").forEach(a => { if (a.getAttribute("href") === location.pathname.replace(/\.html$/, "")) a.classList.add("on"); }); }
let tt; export function toast(m){ const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200); }
export function reveal(){ const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); $$(".rv").forEach(e => io.observe(e)); }
export function tick(el, v, f){ if (!el) return; if (v == null || !isFinite(v)) { el.textContent = D; el._v = null; return; } const a = el._v == null ? v * .995 : el._v, t0 = performance.now(), d = 700; el._v = v;
  const st = now => { const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = f(a + (v - a) * e); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); }
export function words(){ $$("h1.rv,h2.rv").forEach(h => { let i = 0; const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) { f.appendChild(document.createTextNode(w)); return; } const o = document.createElement("span"), x = document.createElement("span"); o.className = "w"; x.textContent = w; x.style.setProperty("--i", i++); o.appendChild(x); f.appendChild(o); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c); }); }; walk(h); h.classList.add("words"); }); }
export function glide(){ if (matchMedia("(prefers-reduced-motion: reduce)").matches || !matchMedia("(pointer:fine)").matches) return; let ty = scrollY, cy = scrollY, on = false; const max = () => document.documentElement.scrollHeight - innerHeight;
  addEventListener("wheel", e => { if (e.ctrlKey || e.target.closest(".term,textarea,pre,.scroll")) return; e.preventDefault(); if (!on) ty = cy = scrollY; ty = Math.max(0, Math.min(max(), ty + e.deltaY * (e.deltaMode ? 40 : 1))); on = true; }, { passive: false });
  document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"],a[href^="/#"]'); if (!a || (a.getAttribute("href").startsWith("/#") && location.pathname !== "/")) return; const el = document.querySelector(a.getAttribute("href").replace(/^\//, "")); if (!el) return; e.preventDefault(); if (!on) cy = scrollY; ty = Math.min(max(), el.getBoundingClientRect().top + scrollY - 64); on = true; });
  addEventListener("scroll", () => { if (!on) ty = cy = scrollY; }, { passive: true });
  const g = () => { if (on) { cy += (ty - cy) * .11; if (Math.abs(ty - cy) < .6) { cy = ty; on = false; } scrollTo(0, cy); } requestAnimationFrame(g); }; requestAnimationFrame(g); }
export function spy(){ const ls = $$(".top .links a[href^='/#']"), ids = ls.map(a => a.getAttribute("href").slice(2)); if (!ls.length) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) ls.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "/#" + e.target.id)); }), { rootMargin: "-45% 0px -50% 0px" });
  ids.forEach(i => { const el = document.getElementById(i); if (el) io.observe(el); }); }

// ---- the terminal: / opens it anywhere
export const term = { cmds: {}, hist: [], hi: 0, add(n, h, f){ this.cmds[n] = { h, f }; },
  print(s){ const o = $("#tout"); if (!o) return; o.insertAdjacentHTML("beforeend", s + "\n"); o.scrollTop = o.scrollHeight; },
  open(){ const t = $("#term"); if (!t) return; t.classList.add("on"); setTimeout(() => $("#tin").focus(), 30); }, close(){ const t = $("#term"); if (t) { t.classList.remove("on"); $("#tin").blur(); } },
  async run(line){ line = String(line || "").trim(); if (!line) return; this.print("<b>›</b> <i>" + esc(line) + "</i>"); this.hist.push(line); this.hi = this.hist.length; const [c, ...a] = line.split(/\s+/), k = this.cmds[c.toLowerCase()];
    if (!k) return this.print("not a command. type help"); try { const r = await k.f(a); if (r) this.print(r); } catch (e) { this.print("error: " + esc(e.message || e)); } },
  init(){ const f = $("#tf"), i = $("#tin"); if (!f) return;
    this.add("help", "list commands", () => Object.entries(this.cmds).map(([n, c]) => "  <i>" + n.padEnd(8) + "</i>" + c.h).join("\n"));
    this.add("clear", "clear the screen", () => { $("#tout").innerHTML = ""; });
    this.add("len", "len <sol> · how long a line that buy carries", a => { const s = +a[0]; if (!(s > 0)) return "give a SOL amount, like len 0.5"; const t = tierFor(s); return t ? s + " SOL carries " + t.chars + " characters" : "under 0.05 SOL carries no line"; });
    this.add("say", "say <text> · hear it in the stream's voice", async a => { const s = a.join(" "); if (!s) return "give it a line"; if (BAD.test(s)) return "the stream won't read that"; voice.say(s, { force: true }); return "reading…"; });
    this.add("price", "SOL price", async () => { const s = await api("sol"); return "SOL " + fmt.usd(s.price); });
    this.add("slot", "the Solana slot", async () => { const s = await api("slot"); return "slot " + fmt.num(s.slot); });
    this.add("coin", "$ONAIR right now", async () => { const c = await api("coin"); return c.live ? "$ONAIR · mcap " + fmt.big(c.mcap) + " · holders " + fmt.num(c.holders) : "$ONAIR isn't live yet"; });
    this.add("feed", "the last lines read", async () => { const f = await api("feed"); if (!f.live || !f.lines.length) return "no lines yet"; return f.lines.slice(0, 8).map(l => "  " + fmt.short(l.wallet) + " · " + l.sol + " SOL · " + esc(l.line)).join("\n"); });
    this.add("goto", "goto <section>", a => { const el = document.getElementById(a[0]); if (!el) return "sections: " + $$("section[id]").map(s => s.id).join(", "); el.scrollIntoView({ behavior: "smooth" }); this.close(); });
    f.addEventListener("submit", e => { e.preventDefault(); const v = i.value; i.value = ""; this.run(v); });
    i.addEventListener("keydown", e => { if (e.key === "ArrowUp") { this.hi = Math.max(0, this.hi - 1); i.value = this.hist[this.hi] || ""; e.preventDefault(); } if (e.key === "Escape") this.close(); if (e.key === "Tab") { e.preventDefault(); const m = Object.keys(this.cmds).filter(n => n.startsWith(i.value)); if (m.length === 1) i.value = m[0] + " "; } });
    addEventListener("keydown", e => { if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); this.open(); } if (e.key === "Escape") this.close(); });
    const b = $("#tbtn"); if (b) b.addEventListener("click", () => this.open()); this.print("<b>onair</b> console. type <i>help</i>. esc to close."); } };
