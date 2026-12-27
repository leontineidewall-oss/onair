// a fake Jupiter, Solana RPC and Upstash so onair runs offline
module.exports = function(){ const M = { calls: [], down: {}, db: { lists: {}, sets: {} }, txs: {}, sigs: {} }, real = global.fetch;
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  global.fetch = async (url, o) => { url = String(url); if (/^http:\/\/localhost/.test(url)) return real(url, o); M.calls.push(url);
    if (/jup\.ag/.test(url)) { if (M.down.jup) return { ok: false, status: 503, json: async () => ({ error: "down" }) };
      const q = decodeURIComponent(url.split("query=")[1] || ""); if (M.coin && q === M.coin.id) return ok([M.coin]);
      return ok([{ id: "So11111111111111111111111111111111111111112", usdPrice: 123.45, stats24h: { priceChange: 1.2 } }]); }
    if (/upstash|redis/.test(url)) { const c = JSON.parse(o.body), [cmd, k] = c, d = M.db; d.lists[k] = d.lists[k] || []; d.sets[k] = d.sets[k] || new Set();
      if (cmd === "LRANGE") return ok({ result: d.lists[k].slice(c[2], c[3] + 1) });
      if (cmd === "LPUSH") { d.lists[k].unshift(c[2]); return ok({ result: d.lists[k].length }); }
      if (cmd === "LTRIM") { d.lists[k] = d.lists[k].slice(c[2], c[3] + 1); return ok({ result: "OK" }); }
      if (cmd === "SISMEMBER") return ok({ result: d.sets[k].has(c[2]) ? 1 : 0 });
      if (cmd === "SADD") { const had = d.sets[k].has(c[2]); d.sets[k].add(c[2]); return ok({ result: had ? 0 : 1 }); } return ok({ result: null }); }
    if (/solana|rpc/.test(url)) { if (M.down.rpc) return { ok: false, status: 429, json: async () => ({}) }; const b = JSON.parse(o.body);
      if (b.method === "getSlot") return ok({ jsonrpc: "2.0", id: 1, result: 391234567 });
      if (b.method === "getSignaturesForAddress") return ok({ jsonrpc: "2.0", id: 1, result: M.sigs[b.params[0]] || [] });
      if (b.method === "getTransaction") return ok({ jsonrpc: "2.0", id: 1, result: M.txs[b.params[0]] || null });
      return ok({ jsonrpc: "2.0", id: 1, result: null }); }
    return { ok: false, status: 404, json: async () => ({}) }; };
  return M; };
