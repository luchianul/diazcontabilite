/* Merging two copies of the data (PC and phone).
   Every item carries u = time of its last change; deletions are remembered in del = {id: time}.
   The newer version of each item wins; a deletion wins over older versions. */
(function (root) {
  const LOCAL_ONLY = ["apiKey", "year", "engine"];

  function mergeList(a, b, del) {
    const m = new Map();
    for (const x of [...(a || []), ...(b || [])]) {
      const cur = m.get(x.id);
      if (!cur || (x.u || 0) > (cur.u || 0)) m.set(x.id, x);
    }
    let out = [...m.values()].filter(x => !(del[x.id] && del[x.id] >= (x.u || 0)));
    // the same e-invoice added on both devices: keep the oldest copy
    const seen = new Map();
    out.sort((p, q) => p.id - q.id);
    out = out.filter(x => {
      if (!x.inv) return true;
      const k = String(x.inv).toLowerCase() + "|" + String(x.vendor || x.client || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 4) + "|" + x.total;
      if (seen.has(k)) { del[x.id] = Math.max(del[x.id] || 0, x.u || 1); return false; }
      seen.set(k, 1); return true;
    });
    return out.sort((p, q) => q.id - p.id);
  }

  /* Payments: every month is merged payment by payment (newest change wins), so a list that is
     older on one side never wipes out what the other side added or ticked. */
  function mergePlati(lp, rp) {
    if (!rp) return lp; if (!lp) return rp;
    const newer = (rp.u || 0) > (lp.u || 0) ? rp : lp;
    const del = { ...(lp.del || {}) };
    for (const [k, v] of Object.entries(rp.del || {})) del[k] = Math.max(del[k] || 0, v);
    const m = {};
    for (const k of new Set([...Object.keys(lp.m || {}), ...Object.keys(rp.m || {})])) {
      const order = [...((newer.m || {})[k] || []), ...(((newer === lp ? rp : lp).m || {})[k] || [])];
      const byId = new Map();
      for (const x of order) { const c = byId.get(x.id); if (!c || (x.u || 0) > (c.u || 0)) byId.set(x.id, x); }
      const byName = new Map();
      for (const x of byId.values()) {
        if (del[x.id] && del[x.id] >= (x.u || 0)) continue;
        const nk = String(x.n || "").trim().toLowerCase() || "#" + x.id, c = byName.get(nk);
        if (!c || (x.u || 0) > (c.u || 0)) byName.set(nk, x);
      }
      m[k] = [...byName.values()];
    }
    return { ...newer, m, del, sheetMonth: lp.sheetMonth || rp.sheetMonth };
  }

  /* clients, quotes, invoices, job sites, planning: per row, the newest change wins */
  const BIZ = ["clients", "prices", "quotes", "invs", "sites", "team", "plan"];
  function mergeBiz(a, b, del) {
    const out = {};
    for (const k of BIZ) {
      const m = new Map();
      for (const x of [...((a || {})[k] || []), ...((b || {})[k] || [])]) { const c = m.get(x.id); if (!c || (x.u || 0) > (c.u || 0)) m.set(x.id, x); }
      out[k] = [...m.values()].filter(x => !(del[x.id] && del[x.id] >= (x.u || 0))).sort((p, q) => q.id - p.id);
    }
    return out;
  }

  function merge(local, remote) {
    const del = { ...(local.del || {}) };
    for (const [k, v] of Object.entries(remote.del || {})) del[k] = Math.max(del[k] || 0, v);
    const items = mergeList(local.items, remote.items, del);
    const income = mergeList(local.income, remote.income, del);
    let set = { ...local.set }, setU = local.setU || 0;
    if ((remote.setU || 0) > setU) {
      for (const [k, v] of Object.entries(remote.set || {})) if (!LOCAL_ONLY.includes(k)) set[k] = v;
      setU = remote.setU;
    }
    // forget deletions older than a year
    const cut = Date.now() - 365 * 864e5;
    for (const k of Object.keys(del)) if (del[k] < cut) delete del[k];
    const plati = mergePlati(local.plati, remote.plati);
    const lt = local.tax || { u: 0 }, rt = remote.tax;
    const tax = rt && (rt.u || 0) > (lt.u || 0) ? rt : local.tax;
    const lv = local.priv || { u: 0 }, rv = remote.priv;
    let priv = rv && (rv.u || 0) > (lv.u || 0) ? rv : local.priv;
    if (priv && (lv.spent || (rv && rv.spent))) priv = { ...priv, spent: mergeList(lv.spent, rv && rv.spent, del) };
    const biz = mergeBiz(local.biz, remote.biz, del);
    return { items, income, del, set, setU, plati, tax, priv, biz };
  }

  /* what is sent to the other device: never the API key */
  function outgoing(st) {
    const set = { ...st.set };
    for (const k of LOCAL_ONLY) delete set[k];
    return { items: st.items, income: st.income, del: st.del || {}, set, setU: st.setU || 0, plati: st.plati, tax: st.tax, priv: st.priv, biz: mergeBiz(st.biz, null, st.del || {}) };
  }

  const changes = (before, after) => {
    const sig = s => JSON.stringify([s.items.map(x => [x.id, x.u || 0]), s.income.map(x => [x.id, x.u || 0])]);
    if (sig(before) === sig(after)) return 0;
    const ids = s => new Set([...s.items, ...s.income].map(x => x.id + ":" + (x.u || 0)));
    const a = ids(before), b = ids(after);
    let n = 0; for (const x of b) if (!a.has(x)) n++; for (const x of a) if (!b.has(x)) n++;
    return Math.max(1, Math.ceil(n / 2));
  };

  const api = { merge, outgoing, changes };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AcSync = api;
})(typeof window !== "undefined" ? window : globalThis);
