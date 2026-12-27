// one endpoint: /api/onair?a=sol | slot | coin | feed | config, and POST ?a=line
const L = require("./_lib");
function send(res, code, body, age){ res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("access-control-allow-origin", "*");
  res.setHeader("cache-control", age ? "public, max-age=0, must-revalidate" : "no-store"); if (age) res.setHeader("vercel-cdn-cache-control", "max-age=" + age + ", stale-while-revalidate=" + age * 2); res.end(JSON.stringify(body)); }
const q = (req, k) => (new URL(req.url, "http://x").searchParams.get(k) || "").trim();
const body = req => new Promise(ok => { if (req.body && typeof req.body === "object") return ok(req.body); let s = ""; req.on("data", c => { s += c; if (s.length > 4096) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch (e) { ok({}); } }); });
const A = {
  async sol(){ return [200, await L.sol(), 30]; },
  async slot(){ return [200, await L.slot(), 2]; },
  async coin(){ return [200, await L.coin(), 15]; },
  async feed(){ return [200, await L.feed(), 3]; },
  async config(){ return [200, { launch: !!L.MINT(), mint: L.MINT() || null, lines: L.UP(), tiers: L.TIERS }, 60]; },
  async line(req){ if (req.method !== "POST") return [405, { error: "POST a signed line" }]; return [200, await L.line(await body(req))]; } };
module.exports = async (req, res) => { const a = A[q(req, "a")]; if (!a) return send(res, 400, { error: "unknown action" });
  try { const [code, b, age] = await a(req); send(res, code, b, age); } catch (e) { send(res, [400, 404, 405, 409, 503].includes(e.status) ? e.status : 502, { error: (e && e.message) || "unavailable right now" }); } };
