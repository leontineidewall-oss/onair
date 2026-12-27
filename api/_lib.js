// onair · the server. SOL from Jupiter, the slot from Solana, the coin from Jupiter, lines checked against the chain and kept in Upstash. Nothing is filled in by hand.
const crypto = require("crypto");
const JUP = "https://lite-api.jup.ag", SOL = "So11111111111111111111111111111111111111112";
const RPC = () => process.env.SOLANA_RPC || "https://api.mainnet-beta.solana.com", MINT = () => process.env.ONAIR_MINT || "";
async function http(url, o, ms){ const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 9000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal, headers: { accept: "application/json", "content-type": "application/json" } }, o || {}));
    const j = await r.json().catch(() => null); if (!r.ok) { const e = new Error((j && (j.reason || j.error || j.message)) || "http " + r.status); e.status = r.status; throw e; } return j; } finally { clearTimeout(to); } }
const memo = new Map();
async function cached(k, ms, fn){ const m = memo.get(k); if (m && Date.now() - m.t < ms) return m.v; if (m && m.p) return m.p; const p = fn(); memo.set(k, Object.assign(m || {}, { p }));
  try { const v = await p; memo.set(k, { t: Date.now(), v }); return v; } catch (e) { if (m && m.v !== undefined) { memo.set(k, m); delete m.p; return m.v; } memo.delete(k); throw e; } }
const n = v => v == null || v === "" || isNaN(+v) ? null : +v;
const rpc = (method, params) => http(RPC(), { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then(j => { if (!j || j.error) throw Object.assign(new Error((j && j.error && j.error.message) || "rpc error"), { status: 502 }); return j.result; });

async function sol(){ return cached("sol", 3e4, async () => { const l = await http(JUP + "/tokens/v2/search?query=" + SOL); const t = Array.isArray(l) ? l.find(x => x && x.id === SOL) : null;
  if (!t) throw new Error("can't read SOL right now"); return { price: n(t.usdPrice), ch24h: t.stats24h ? n(t.stats24h.priceChange) : null }; }); }
async function slot(){ return cached("slot", 4e3, async () => ({ slot: await rpc("getSlot", [{ commitment: "confirmed" }]), at: Date.now() })); }
async function coin(){ const m = MINT(); if (!m) return { live: false };
  return cached("coin", 2e4, async () => { const l = await http(JUP + "/tokens/v2/search?query=" + m); const t = Array.isArray(l) ? l.find(x => x && x.id === m) : null;
    return { live: true, mint: m, price: t ? n(t.usdPrice) : null, mcap: t ? n(t.mcap) : null, holders: t ? n(t.holderCount) : null, vol24h: t && t.stats24h ? n((t.stats24h.buyVolume || 0) + (t.stats24h.sellVolume || 0)) : null }; }); }

// ---- lines: how long a line can be, by the SOL the buy spent
const TIERS = [{ sol: .05, chars: 40 }, { sol: .25, chars: 80 }, { sol: 1, chars: 140 }, { sol: 5, chars: 280 }];
const tierFor = s => { let t = null; for (const x of TIERS) if (s >= x.sol) t = x; return t; };
const WINDOW = 10 * 60e3, SIGN_AGE = 5 * 60e3;
// what never gets read: links, addresses, long numbers, and a short list of slurs and threats
const BAD = /(https?:\/\/|www\.|\.(com|io|xyz|fun|net|org|gg|app)\b|t\.me|discord\.gg|@\w{3,}|\b[1-9A-HJ-NP-Za-km-z]{32,44}\b|\d{7,}|\bn[i1]gg|\bf[a@]gg|\bk[i1]ll (yo)?u|\bretard|\btr[a@]nny|\bkike|\bsp[i1]c\b|\bchink)/i;
const clean = s => String(s || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function unb58(s){ let x = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error("bad base58"); x = x * 58n + BigInt(i); } const out = []; while (x > 0n) { out.unshift(Number(x & 255n)); x >>= 8n; } for (const c of s) { if (c !== "1") break; out.unshift(0); } return Buffer.from(out); }
function verify(wallet, text, sig){ try { const pub = unb58(wallet), s = unb58(sig); if (pub.length !== 32 || s.length !== 64) return false;
  const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), pub]), format: "der", type: "spki" }); return crypto.verify(null, Buffer.from(text, "utf8"), key, s); } catch (e) { return false; } }
const message = (wallet, line, at) => "onair · read my line\n" + line + "\nwallet " + wallet + "\nat " + at;
// the newest buy of the coin by this wallet in the last 10 minutes that hasn't carried a line yet
async function lastBuy(wallet, used){ const m = MINT(); const sigs = await rpc("getSignaturesForAddress", [wallet, { limit: 15, commitment: "confirmed" }]);
  for (const s of sigs || []) { if (s.err || !s.blockTime || Date.now() - s.blockTime * 1000 > WINDOW) continue; if (await used(s.signature)) continue;
    const tx = await rpc("getTransaction", [s.signature, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]); if (!tx || !tx.meta) continue;
    const keys = tx.transaction.message.accountKeys.map(k => typeof k === "string" ? k : k.pubkey), i = keys.indexOf(wallet); if (i < 0) continue;
    const amt = list => (list || []).filter(b => b.owner === wallet && b.mint === m).reduce((a, b) => a + (+b.uiTokenAmount.amount), 0);
    const got = amt(tx.meta.postTokenBalances) - amt(tx.meta.preTokenBalances), spent = (tx.meta.preBalances[i] - tx.meta.postBalances[i]) / 1e9;
    if (got > 0 && spent > 0) return { sig: s.signature, sol: +spent.toFixed(4), at: s.blockTime * 1000 }; }
  return null; }

const UP = () => !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
async function up(cmd){ const r = await http(process.env.UPSTASH_REDIS_REST_URL, { method: "POST", headers: { authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN, "content-type": "application/json" }, body: JSON.stringify(cmd) }); return r && r.result; }
async function feed(){ if (!UP()) return { live: false, lines: [] }; return cached("feed", 3e3, async () => { const r = await up(["LRANGE", "onair:feed", 0, 49]) || []; return { live: true, lines: r.map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean) }; }); }
async function line(b){ if (!MINT()) throw Object.assign(new Error("lines open when $ONAIR launches"), { status: 400 }); if (!UP()) throw Object.assign(new Error("the line store isn't set up yet"), { status: 503 });
  const wallet = String(b.wallet || ""), at = String(b.at || ""), text = clean(b.line), sig = String(b.sig || "");
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)) throw Object.assign(new Error("that isn't a wallet address"), { status: 400 });
  if (!text) throw Object.assign(new Error("write a line first"), { status: 400 });
  const t = Date.parse(at); if (!t || Math.abs(Date.now() - t) > SIGN_AGE) throw Object.assign(new Error("that signature is too old. sign again"), { status: 400 });
  if (!verify(wallet, message(wallet, text, at), sig)) throw Object.assign(new Error("the signature doesn't match this wallet"), { status: 400 });
  if (BAD.test(text)) throw Object.assign(new Error("no links, addresses, long numbers or slurs. the stream won't read that"), { status: 400 });
  const buy = await lastBuy(wallet, async s => !!(await up(["SISMEMBER", "onair:used", s])));
  if (!buy) throw Object.assign(new Error("no fresh $ONAIR buy from this wallet in the last 10 minutes"), { status: 404 });
  const tier = tierFor(buy.sol); if (!tier) throw Object.assign(new Error("buys under 0.05 SOL don't carry a line"), { status: 400 });
  if (text.length > tier.chars) throw Object.assign(new Error("a " + buy.sol + " SOL buy carries " + tier.chars + " characters. this line has " + text.length), { status: 400 });
  if (!(await up(["SADD", "onair:used", buy.sig]))) throw Object.assign(new Error("that buy already carried a line"), { status: 409 });
  const row = { line: text, wallet, sol: buy.sol, tx: buy.sig, at: Date.now() }; await up(["LPUSH", "onair:feed", JSON.stringify(row)]); await up(["LTRIM", "onair:feed", 0, 199]); memo.delete("feed");
  return { ok: true, line: row }; }

module.exports = { sol, slot, coin, feed, line, message, verify, unb58, TIERS, tierFor, BAD, clean, memo, UP, MINT };
