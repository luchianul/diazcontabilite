/* Clients, quotes, invoices, price list, job sites and planning. The sums are in bizcalc.js, the PDF in bizpdf.js.
   Everything lives in st.biz: lists of rows with an id and u = time of the last change (for the sync). */
window.Biz = (() => {
  const A = window.AcApp, B = AcBiz, { $, esc, eur, eur0, fmtD, today, addDays, pid } = A, n = B.n;
  const D = () => A.st.biz, S = () => A.st.set, by = (k, id) => D()[k].find(x => x.id === +id);
  const touch = x => { x.u = Date.now(); A.save(); };
  const add = (k, x) => { const r = { id: pid(), ...x }; D()[k].unshift(r); touch(r); return r; };
  const drop = (k, id) => { A.st.del[id] = Date.now(); D()[k] = D()[k].filter(x => x.id !== id); A.save(); };
  const cname = id => (by("clients", id) || {}).name || "—", go = h => { if (location.hash === h) A.render(); else location.hash = h; };
  const sub = () => decodeURIComponent(location.hash.slice(1)).split("/");
  const exempt = () => S().vatStatus === "exempt", hrs = x => new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 2 }).format(x);
  const UN = ["pce", "h", "m", "m2", "ff", "j", "km"], VT = ["21", "6", "12", "0", "AE"], vlab = v => t("v" + v);
  const opts = (L, cur) => L.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur ?? "") ? " selected" : ""}>${esc(l)}</option>`).join("");
  const btn = (act, key, cls, id) => `<button type="button" class="${cls || "sec"}" data-b="${act}"${id != null ? ` data-id="${id}"` : ""}>${esc(t(key))}</button>`;
  const say = m => { const e = $("bizMsg"); e.textContent = m; e.hidden = !m; clearTimeout(say.t); if (m) say.t = setTimeout(() => { e.hidden = true; }, 6000); };
  const file = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w .-]+/g, " ").trim();

  /* ---------- a small window with fields ---------- */
  function ask(title, fields, vals, ok, del) {
    const dl = $("bizDlg"), v = { ...vals };
    const F = fields.map(f => {
      const val = v[f.k] ?? "", l = `<span>${esc(t(f.l))}</span>`, c = f.wide ? ' class="w"' : "";
      if (f.o) return `<label${c}>${l}<select data-f="${f.k}">${opts(f.o, val)}</select></label>`;
      if (f.t === "check") return `<label class="w ck"><input type="checkbox" data-f="${f.k}"${val ? " checked" : ""}> ${l}</label>`;
      if (f.t === "note") return `<p class="note w">${esc(t(f.l))}</p>`;
      if (f.t === "area") return `<label class="w">${l}<textarea data-f="${f.k}" rows="3">${esc(val)}</textarea></label>`;
      return `<label${c}>${l}<input data-f="${f.k}" type="${f.t || "text"}"${f.t === "number" ? ' step="any" inputmode="decimal"' : ""} value="${esc(val)}" autocomplete="off"></label>`;
    }).join("");
    dl.innerHTML = `<form><h2>${esc(title)}</h2><div class="f">${F}</div><p class="err" id="dlgErr" role="alert"></p><div class="row"><button class="pri">${esc(t("bSave"))}</button><button type="button" class="sec" data-x>${esc(t("bCancel"))}</button>${del ? `<button type="button" class="sec del" data-rm>${esc(t("bDel"))}</button>` : ""}</div></form>`;
    const read = () => { for (const e of dl.querySelectorAll("[data-f]")) v[e.dataset.f] = e.type === "checkbox" ? e.checked : e.value.trim(); return v; };
    const done = r => { if (typeof r === "string") { $("dlgErr").textContent = r; return; } dl.close(); A.render(); };
    dl.querySelector("form").onsubmit = e => { e.preventDefault(); done(ok(read())); };
    dl.querySelector("[data-x]").onclick = () => dl.close();
    if (del) dl.querySelector("[data-rm]").onclick = () => done(del());
    dl.showModal();
  }

  /* ---------- clients ---------- */
  function editClient(id, after) {
    const c = by("clients", id) || { type: "priv", lang: "fr" };
    ask(t(c.id ? "bEdit" : "bClient"), [{ k: "type", l: "cType", o: [["priv", t("cPriv")], ["pro", t("cPro")]] }, { k: "lang", l: "cLang", o: [["fr", "Français"], ["nl", "Nederlands"]] }, { k: "name", l: "cName", wide: 1 }, { k: "vat", l: "cVat" }, { k: "tel", l: "cTel", t: "tel" }, { k: "addr", l: "cAddr", wide: 1 }, { k: "zip", l: "cZip" }, { k: "city", l: "cCity" }, { k: "mail", l: "cMail", t: "email", wide: 1 }, { k: "note", l: "bOwn", t: "area" }], c, v => {
      if (!v.name) return t("eName"); if (v.vat && v.type === "pro" && !B.beOk(v.vat)) return t("eCVat");
      const r = c.id ? Object.assign(c, v) : add("clients", v); touch(r); if (after) after(r);
    }, c.id && (() => { if ([...D().quotes, ...D().invs, ...D().sites].some(x => x.client === c.id)) return t("eUse"); drop("clients", c.id); }));
  }
  function clients() {
    const q = A.norm($("cQ").value), L = D().clients.filter(c => !q || A.norm(c.name + c.city + c.vat + c.tel).includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    $("cList").innerHTML = L.length ? L.map(c => {
      const Q = D().quotes.filter(x => x.client === c.id), I = D().invs.filter(x => x.client === c.id && x.no), net = I.reduce((a, i) => a + B.sign(i) * B.totals(i).net, 0);
      return `<button type="button" class="card brow" data-b="client" data-id="${c.id}"><span><b>${esc(c.name)}</b><small>${esc([[c.addr, [c.zip, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", "), c.tel].filter(Boolean).join(" · "))}</small></span><span class="r"><b>${eur(net)}</b><small>${esc(t("hN", { n: Q.length }))} · ${esc(t("nInv", { n: I.length }))}</small></span></button>`;
    }).join("") : `<p class="empty card">${esc(t("bNoC"))}</p>`;
  }

  /* ---------- quotes and invoices: lists ---------- */
  let tab = "q", ed = null, dirty = false, qf = "";
  const qst = q => q.st === "sent" && q.due && q.due < today() ? "late" : q.st || "draft";
  const chip = s => `<span class="chip ${{ ok: "inc", late: "bad", no: "bad", sent: "warn" }[s] || ""}">${esc(t({ draft: "sDraft", sent: "sSent", ok: "sOk", no: "sNo", late: "sLate" }[s]))}</span>`;
  const income = i => A.st.income.find(x => x.bid === i.id);
  function quotes() {
    const [, k, id] = sub();
    if (k === "q" || k === "i") {
      const o = by(k === "q" ? "quotes" : "invs", id);
      if (ed && ed.k === k && ed.id === +id) return;                     // being edited: leave the fields alone
      if (!o) return go("#quotes"); ed = null; dirty = false;
      $("qLists").hidden = true; $("qEd").hidden = false;
      return (k === "i" ? !o.no : !o.st || o.st === "draft") ? editor(k, o) : detail(k, o);
    }
    if (["quotes", "invoices", "prices"].includes(k)) tab = k[0] === "q" ? "q" : k[0] === "i" ? "i" : "p";
    ed = null; dirty = false; $("qLists").hidden = false; $("qEd").hidden = true;
    for (const b of document.querySelectorAll("#qTabs button")) b.classList.toggle("on", b.dataset.qt === tab);
    $("qNew").textContent = t(tab === "q" ? "bNewQ" : tab === "i" ? "bNewI" : "bNewP"); $("qFilt").hidden = tab !== "q";
    const s = A.norm($("qQ").value), hit = x => !s || A.norm([x.no, x.title, cname(x.client), x.d, x.nl].join(" ")).includes(s), row = (h, c) => `<tr${h}>${c}</tr>`;
    const tb = (H, R) => `<div class="card"><div class="scroll"><table class="stack bt"><thead><tr>${H.map(([x, r]) => `<th${r ? ' class="n"' : ""}>${esc(x)}</th>`).join("")}</tr></thead><tbody>${R}</tbody></table></div></div>`;
    let h;
    if (tab === "q") {
      const L = D().quotes.filter(x => hit(x) && (!qf || qst(x) === qf)).sort((a, b) => String(b.date).localeCompare(a.date) || b.id - a.id);
      h = L.length ? tb([[t("bNo")], [t("bDate")], [t("bClient")], [t("bNet"), 1], [t("bTotal"), 1], [t("bStatus")]], L.map(q => { const T = B.totals(q), iv = B.sumv(B.invoiced(D().invs, q.id)); return row(` class="go" tabindex="0" data-b="oq" data-id="${q.id}"`, `<td><b>${esc(q.no)}</b></td><td>${esc(fmtD(q.date))}</td><td>${esc(cname(q.client))}<br><small class="mute">${esc(q.title || "")}</small></td><td class="n">${eur(T.net)}</td><td class="n">${eur(T.total)}</td><td>${chip(qst(q))}${q.st === "ok" && iv ? `<br><small class="mute">${Math.round(iv / (T.net || 1) * 100)}% ${esc(t("kInvd").toLowerCase())}</small>` : ""}</td>`); }).join("")) : `<p class="empty card">${esc(t(D().quotes.length ? "bNothing" : "bNoQ"))}</p>`;
    } else if (tab === "i") {
      const L = D().invs.filter(hit).sort((a, b) => !!a.no - !!b.no || String(b.no || "").localeCompare(String(a.no || "")) || b.id - a.id);
      h = L.length ? tb([[t("bNo")], [t("bDate")], [t("bClient")], [t("bNet"), 1], [t("bTotal"), 1], [t("bStatus")]], L.map(i => { const T = B.totals(i), g = B.sign(i), r = income(i); return row(` class="go" tabindex="0" data-b="oi" data-id="${i.id}"`, `<td><b>${esc(i.no || "—")}</b>${i.kind === "cn" ? `<br><small class="mute">${esc(t("bCN"))}</small>` : ""}</td><td>${esc(fmtD(i.date))}</td><td>${esc(cname(i.client))}<br><small class="mute">${esc(i.title || "")}</small></td><td class="n">${eur(g * T.net)}</td><td class="n">${eur(g * T.total)}</td><td>${!i.no ? `<span class="chip">${esc(t("bDraftN"))}</span>` : r ? A.payChip("inc", r) : `<span class="chip bad">${esc(t("bGone"))}</span>`}</td>`); }).join("")) : `<p class="empty card">${esc(t("bNoI"))}</p>`;
    } else {
      const L = D().prices.filter(hit).sort((a, b) => String(a.d).localeCompare(b.d));
      h = D().prices.length ? tb([[t("bDesc")], [t("bUnit")], [t("bPrice"), 1], [t("bCost"), 1]], L.map(p => row(` data-id="${p.id}"`, `<td><button type="button" class="lnk" data-b="price" data-id="${p.id}">${esc(p.d)}</button></td><td>${esc(t("u_" + p.un))}</td><td class="n"><input class="pi" type="number" step="any" inputmode="decimal" value="${esc(p.p ?? "")}" data-pp="p" aria-label="${esc(t("bPrice"))}"></td><td class="n"><input class="pi" type="number" step="any" inputmode="decimal" value="${esc(p.c ?? "")}" data-pp="c" aria-label="${esc(t("bCost"))}"></td>`)).join("")) : `<div class="card empty"><p>${esc(t("bNoP"))}</p>${btn("seed", "bSeed", "pri")}</div>`;
    }
    $("qList").innerHTML = h;
  }
  function editPrice(id) {
    const p = by("prices", id) || { un: "pce" };
    ask(t("bTabP"), [{ k: "d", l: "bDesc", wide: 1 }, { k: "nl", l: "bDescNl", wide: 1 }, { k: "un", l: "bUnit", o: UN.map(u => [u, t("u_" + u)]) }, { k: "p", l: "bPrice", t: "number" }, { k: "c", l: "bCost", t: "number" }], p, v => { if (!v.d) return t("eName"); touch(p.id ? Object.assign(p, v) : add("prices", v)); }, p.id && (() => drop("prices", p.id)));
  }

  /* ---------- new documents ---------- */
  const vatFor = c => exempt() ? "E" : c && c.type === "pro" ? "AE" : "21";
  function newQuote(from) {
    const y = today().slice(0, 4), o = { no: B.nextNo(D().quotes.map(q => q.no), y, "D"), date: today(), due: addDays(today(), n(S().quoteDays) || 30), st: "draft", client: 0, title: "", lines: [], disc: "", note: "", own: "" };
    if (from) for (const k of ["client", "title", "lines", "disc", "note"]) o[k] = JSON.parse(JSON.stringify(from[k] ?? ""));
    go("#quotes/q/" + add("quotes", o).id);
  }
  const newInv = o => { const i = add("invs", { kind: "inv", date: today(), due: addDays(today(), n(S().payDays) || 30), client: 0, title: "", lines: [], disc: "", note: "", ...o }); tab = "i"; go("#quotes/i/" + i.id); };
  function invoiceQuote(q) {
    const T = B.totals(q), done = B.sumv(B.invoiced(D().invs, q.id)); if (Math.abs(done - T.net) < .005) return say(t("bAllInv"));
    ask(t("bInvIt"), [{ k: "how", l: "bHow", o: [["dep", t("bHowDep")], ["pro", t("bHowPro")], ["rest", t("bHowRest")]], wide: 1 }, { k: "pct", l: "bPct", t: "number" }], { how: done ? "rest" : "dep", pct: 30 }, v => {
      const lang = (by("clients", q.client) || {}).lang, X = DOCTXT[lang] || DOCTXT.fr, dd = d => new Date(d + "T12:00:00").toLocaleDateString(lang === "nl" ? "nl-BE" : "fr-BE"), rest = v.how === "rest";
      if (!rest && !(n(v.pct) > 0 && n(v.pct) <= 100)) return t("bPct") + ": 1–100";
      const r = B.fromQuote(q, D().invs, rest ? "rest" : "pct", v.pct, { part: rest ? "" : BizPDF.fill(X.part[v.how], { p: v.pct, n: q.no }), minus: i => BizPDF.fill(i.kind === "cn" ? X.minusCn : X.minus, { n: i.no, d: dd(i.date) }) });
      if (!r.lines.length) return t("bAllInv");
      setTimeout(() => newInv({ ...r, qid: q.id, client: q.client, title: q.title, site: q.site || 0 }), 0);
    });
  }

  /* ---------- editor (quotes and draft invoices) ---------- */
  function editor(k, o) {
    ed = { k, id: o.id, o: JSON.parse(JSON.stringify(o)) }; dirty = false; drawEd();
  }
  function drawEd() {
    const { k, o } = ed, q = k === "q", vats = exempt() ? ["E"] : VT;
    if (exempt()) for (const l of o.lines) if (l.h == null) l.v = "E";
    const L = o.lines.map((l, i) => l.h != null
      ? `<div class="ln hd" data-l="${i}"><input data-k="h" value="${esc(l.h)}" placeholder="${esc(t("bHead"))}" aria-label="${esc(t("bHead"))}"><span class="mv"><button type="button" class="mini" data-b="up" aria-label="↑">↑</button><button type="button" class="mini" data-b="rm" aria-label="${esc(t("bDel"))}">✕</button></span></div>`
      : `<div class="ln" data-l="${i}"><label class="ld"><span>${esc(t("bDesc"))}</span><input data-k="d" list="bizPrices" value="${esc(l.d)}"></label><label><span>${esc(t("bQty"))}</span><input data-k="q" type="number" step="any" inputmode="decimal" value="${esc(l.q)}"></label><label><span>${esc(t("bUnit"))}</span><select data-k="u">${opts(UN.map(u => [u, t("u_" + u)]), l.u)}</select></label><label><span>${esc(t("bPrice"))}</span><input data-k="p" type="number" step="any" inputmode="decimal" value="${esc(l.p)}"></label>${q ? `<label class="lc"><span>${esc(t("bCost"))}</span><input data-k="c" type="number" step="any" inputmode="decimal" value="${esc(l.c ?? "")}"></label>` : ""}<label><span>${esc(t("bVat"))}</span><select data-k="v">${opts(vats.map(v => [v, v === "AE" ? "0% AE" : v === "E" ? "–" : v + "%"]), l.v)}</select></label><b class="la" data-sum="${i}">${eur(B.lineNet(l))}</b><span class="mv"><button type="button" class="mini" data-b="up" aria-label="↑">↑</button><button type="button" class="mini" data-b="rm" aria-label="${esc(t("bDel"))}">✕</button></span></div>`).join("");
    const v0 = [...new Set(o.lines.filter(l => l.h == null).map(l => l.v))], one = v0.length === 1 ? v0[0] : o.lines.length ? "" : vatFor(by("clients", o.client));
    $("qEd").innerHTML = `<button type="button" class="lnk back" data-b="back">${esc(t("bBackL"))}</button>
    <div class="card"><h2>${esc(q ? t("b1Q") + " " + o.no : t(o.kind === "cn" ? "bCN" : "b1I") + " · " + t("bDraftN"))}</h2>
     <div class="f">
      <label class="w"><span>${esc(t("bClient"))}</span><span class="cp"><select data-h="client">${opts([["0", t("cEmpty")], ...D().clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => [c.id, c.name])], o.client)}</select><button type="button" class="sec" data-b="edcl">${esc(t(o.client ? "bEdit" : "bNewC"))}</button></span></label>
      <label class="w"><span>${esc(t("bTitle"))}</span><input data-h="title" value="${esc(o.title)}"></label>
      <label><span>${esc(t("bDate"))}</span><input data-h="date" type="date" value="${esc(o.date)}"></label>
      <label><span>${esc(t(q ? "bValid" : "bDue"))}</span><input data-h="due" type="date" value="${esc(o.due)}"></label>
      ${q ? "" : `<label class="w"><span>${esc(t("bSite"))}</span><select data-h="site">${opts([["0", t("bNoSite")], ...D().sites.map(s => [s.id, s.name])], o.site)}</select></label>`}
     </div></div>
    <div class="card lines${q ? "" : " noc"}">
     ${exempt() ? "" : `<div class="row avat"><label><span>${esc(t("bAllVat"))}</span> <select data-b="allv"><option value=""></option>${opts(VT.map(v => [v, vlab(v)]), one)}</select></label></div><p class="note" id="vHint"></p>`}
     ${L}
     <div class="row"><button type="button" class="pri" data-b="addl">${esc(t("bAddL"))}</button><button type="button" class="sec" data-b="addh">${esc(t("bAddH"))}</button></div>
     ${q ? `<p class="note">${esc(t("bCostN"))}</p>` : ""}
     <div class="tot" id="edTot"></div></div>
    <div class="card"><div class="f"><label class="w"><span>${esc(t("bNote"))}</span><textarea data-h="note" rows="2">${esc(o.note)}</textarea></label>${q ? `<label class="w"><span>${esc(t("bOwn"))}</span><textarea data-h="own" rows="2">${esc(o.own)}</textarea></label>` : ""}</div></div>
    <div class="acts"><button type="button" class="${q ? "pri" : "sec"}" data-b="save">${esc(t("bSave"))}</button>${q ? btn("sent", "bMarkS") + btn("acc", "bAcc") : btn("issue", "bIssue", "pri")}${btn("pdf", "bPdf")}${btn("deld", "bDel", "sec del")}</div>`;
    $("bizPrices").innerHTML = D().prices.map(p => `<option value="${esc(nl() && p.nl || p.d)}">`).join("");
    sums();
  }
  const nl = () => ed && (by("clients", ed.o.client) || {}).lang === "nl";
  function sums() {
    const o = ed.o, T = B.totals(o), V = new Set(T.rates.map(g => g.v));
    o.lines.forEach((l, i) => { const e = document.querySelector(`[data-sum="${i}"]`); if (e) e.textContent = eur(B.lineNet(l)); });
    const box = $("edTot"), keep = box.querySelector("input");
    const rows = `${T.off ? `<div><span>${esc(t("bDiscA"))}</span><b>−${eur(T.off)}</b></div>` : ""}<div><span>${esc(t("bNet"))}</span><b>${eur(T.net)}</b></div>${T.rates.filter(g => B.rate(g.v)).map(g => `<div><span>${esc(t("bVat"))} ${esc(g.v)}%</span><b>${eur(g.vat)}</b></div>`).join("")}<div class="big"><span>${esc(t("bTotal"))}</span><b>${eur(T.total)}</b></div>${ed.k === "q" && T.cost ? `<div class="own"><span>${esc(t("kMargin"))}</span><b>${eur(B.r2(T.net - T.cost))}${T.net ? ` · ${Math.round((T.net - T.cost) / T.net * 100)}%` : ""}</b></div>` : ""}`;
    if (keep) box.querySelector(".rows").innerHTML = rows;
    else box.innerHTML = `<label><span>${esc(t("bDisc"))}</span><input data-h="disc" type="number" min="0" max="100" step="any" inputmode="decimal" value="${esc(o.disc)}"></label><div class="rows">${rows}</div>`;
    const h = $("vHint"); if (h) h.textContent = [V.has("6") && t("vh6"), V.has("AE") && t("vhAE")].filter(Boolean).join(" ");
  }
  function store() { const x = by(ed.k === "q" ? "quotes" : "invs", ed.id); Object.assign(x, ed.o); touch(x); dirty = false; return x; }
  function check(o, inv) {
    const c = by("clients", o.client), T = B.totals(o);
    if (!c) return "eClient"; if (!T.rates.length || !T.sum) return "eLines";
    if (!inv) return "";
    const s = S(); if (!s.company || !s.fAddr || !s.fZip || !s.fCity || !s.myVat) return "eMe"; if (!B.beOk(s.myVat)) return "eMyVat";
    if (!c.addr || !c.zip || !c.city) return "eAddr"; if (T.total < 0) return "eNeg";
    if (T.rates.some(g => g.v === "AE") && c.type !== "pro") return "eAEp";
    if (c.type === "pro" && !B.beOk(c.vat)) return "eCVat"; return "";
  }
  /* the document as printed; an issued invoice keeps its own copy of both parties */
  function doc(k, o) {
    const s = S(), c = by("clients", o.client) || {}, st = by("sites", o.site);
    const from = o.from || { name: s.company, addr: s.fAddr, zip: s.fZip, city: s.fCity, vat: s.myVat, tel: s.fTel, mail: s.fMail, iban: s.fIban }, to = o.to || { name: c.name, addr: c.addr, zip: c.zip, city: c.city, vat: c.type === "pro" ? c.vat : "" };
    return { ...o, kind: k === "q" ? "quote" : o.kind, from, to, lang: o.lang || c.lang || "fr", siteAddr: st ? st.addr : "", logo: s.avatar, foot: s.docFoot, ogm: o.no && k === "i" ? B.ogm(o.no) : "" };
  }
  const fname = (k, o, ext) => file(`${(DOCTXT[doc(k, o).lang] || DOCTXT.fr)[k === "q" ? "quote" : o.kind]} ${o.no || ""} ${cname(o.client)}`) + ext;
  async function pdf(k, o) {
    try { const b = await BizPDF.make(doc(k, o)); await A.viewPdf(b, fname(k, o, ".pdf")); } catch (e) { say("PDF: " + (e && e.message || e)); }
  }
  function xml(o) {
    const d = doc("i", o), X = DOCTXT[d.lang] || DOCTXT.fr;
    A.fileOut(new Blob([B.ubl({ ...d, mentions: B.totals(o).rates.some(g => g.v === "6") ? [X.m6] : [] }, { ae: X.mAE, e: X.mE, disc: X.disc })], { type: "application/xml" }), fname("i", o, ".xml"));
  }
  function issue(o) {
    const e = check(o, 1); if (e) return say(t(e));
    const Y = o.date.slice(0, 4), lastD = D().invs.filter(i => i.no && i.date.slice(0, 4) === Y).map(i => i.date).sort().pop();
    if (lastD && o.date < lastD) return say(t("eOld", { d: fmtD(lastD) }));
    // numbers typed by hand in Income count too, so the series has no doubles
    const no = B.nextNo([...D().invs.map(i => i.no), ...A.st.income.map(x => /^\d{4}\D\d{1,4}$/.test(x.inv || "") ? x.inv : "")], Y, "", S().lastInv), T = B.totals(o), g = B.sign(o);
    if (!confirm(t("bIssueQ", { n: no, a: eur(g * T.total) }))) return;
    const x = store(), d = doc("i", x); Object.assign(x, { no, from: d.from, to: d.to, lang: d.lang }); touch(x);
    const r = { id: pid(), bid: x.id, inv: no, client: d.to.name, date: x.date, due: x.due, total: (g * T.total).toFixed(2), vat: (g * T.vat).toFixed(2), desc: x.title || "", paid: false, src: "own", site: x.site || 0, u: Date.now() };
    A.st.income.unshift(r); A.save(); ed = null;
    BizPDF.make(doc("i", x)).then(b => A.keepDoc(r.id, { name: fname("i", x, ".pdf"), type: "application/pdf", blob: b })).catch(() => {});
    say(t("bIssued", { n: no })); quotes(); scrollTo(0, 0);
  }
  function accept(q) {
    if (!q.site) { const c = by("clients", q.client) || {}; q.site = add("sites", { name: q.title || c.name, client: q.client, addr: [c.addr, [c.zip, c.city].filter(Boolean).join(" ")].filter(Boolean).join(", "), st: "plan", start: "", end: "", note: "" }).id; }
    q.st = "ok"; q.okOn = today(); touch(q);
  }

  /* ---------- a sent / accepted quote or an issued invoice: read only ---------- */
  function detail(k, o) {
    const q = k === "q", T = B.totals(o), g = q ? 1 : B.sign(o), r = !q && income(o), iv = q ? B.sumv(B.invoiced(D().invs, o.id)) : 0, hasI = q && D().invs.some(i => i.qid === o.id), s = by("sites", o.site), c = by("clients", o.client) || {};
    const quote = !q && by("quotes", o.qid);
    $("qEd").innerHTML = `<button type="button" class="lnk back" data-b="back">${esc(t("bBackL"))}</button>
    <div class="card" data-doc-k="${k}" data-doc-id="${o.id}"><div class="dh"><div><h2>${esc((q ? t("b1Q") : t(o.kind === "cn" ? "bCN" : "b1I")) + " " + o.no)}</h2><p>${esc(o.to ? o.to.name : c.name || "—")}<br><span class="mute">${esc(o.title || "")}</span></p></div><div class="r">${q ? chip(qst(o)) : r ? A.payChip("inc", r) : `<span class="chip bad">${esc(t("bGone"))}</span>`}<strong>${eur(g * T.total)}</strong><small class="mute">${eur(g * T.net)} ${esc(t("bNet"))}</small></div></div>
     <p class="mute">${esc(fmtD(o.date))} · ${esc(t(q ? "bValid" : "bDue"))} ${esc(fmtD(o.due))}${o.cnOf ? " · " + esc(t("bCNof", { n: o.cnOf })) : ""}${quote ? ` · <a href="#quotes/q/${quote.id}">${esc(quote.no)}</a>` : ""}${s ? ` · <a href="#sites/${s.id}">${esc(s.name)}</a>` : ""}</p>
     ${q && o.st === "ok" ? `<div class="bar"><i style="width:${Math.max(0, Math.min(100, iv / (T.net || 1) * 100))}%"></i></div><p class="note">${esc(t("bInvd", { a: eur(iv), b: eur(T.net) }))}</p>` : ""}
     ${!q && c.type === "pro" ? `<p class="hint">${esc(t("bB2B"))}</p>` : ""}
     ${o.own ? `<p class="note">${esc(t("bOwn"))}: ${esc(o.own)}</p>` : ""}
     <div class="acts in">${q ? (o.st === "ok" ? (Math.abs(iv - T.net) < .005 ? "" : btn("inv", "bInvIt", "pri")) : o.st === "no" ? btn("reopen", "bReopen") : btn("acc", "bAcc", "pri") + btn("ref", "bRef")) : ""}${!q && c.type === "pro" ? btn("xml", "bXml", "pri") : ""}${btn("pdf", "bPdf")}${q && !hasI && o.st !== "no" ? btn("reopen", "bEdit") : ""}${q ? btn("dup", "bDup") : ""}${!q && o.kind !== "cn" ? btn("cn", "bCN") : ""}</div></div>
    <div class="card"><div class="scroll"><table class="stack bt"><thead><tr><th>${esc(t("bDesc"))}</th><th class="n">${esc(t("bQty"))}</th><th class="n">${esc(t("bPrice"))}</th><th class="n">${esc(t("bVat"))}</th><th class="n">${esc(t("bSum"))}</th></tr></thead><tbody>${o.lines.map(l => l.h != null ? `<tr><td colspan="5"><b>${esc(l.h)}</b></td></tr>` : `<tr><td>${esc(l.d)}</td><td class="n">${esc(hrs(n(l.q)))} ${esc(t("u_" + l.u))}</td><td class="n">${eur(n(l.p))}</td><td class="n">${l.v === "AE" ? "AE" : l.v === "E" ? "–" : esc(l.v) + "%"}</td><td class="n">${eur(B.lineNet(l))}</td></tr>`).join("")}</tbody></table></div></div>`;
  }

  /* ---------- job sites ---------- */
  const costOf = x => B.r2((+x.total || 0) - A.calc(x).vatBack);
  const nums = s => B.site(s, { quotes: D().quotes, invs: D().invs, items: A.st.items, plan: D().plan, team: D().team, costOf });
  const SST = ["run", "plan", "done"], slab = s => t({ plan: "stPlan", run: "stRun", done: "stDone" }[s] || "stPlan");
  const marg = N => `<b class="${N.margin < 0 ? "neg" : "pos"}">${eur(N.margin)}</b>`;
  function editSite(id) {
    const s = by("sites", id) || { st: "plan" };
    ask(t("bSite"), [{ k: "name", l: "cName", wide: 1 }, { k: "client", l: "bClient", o: [["0", t("cEmpty")], ...D().clients.map(c => [c.id, c.name])], wide: 1 }, { k: "addr", l: "cAddr", wide: 1 }, { k: "st", l: "bStatus", o: SST.map(x => [x, slab(x)]) }, { k: "start", l: "bStart", t: "date" }, { k: "end", l: "bEnd", t: "date" }, { k: "note", l: "bOwn", t: "area" }], s, v => { if (!v.name) return t("eName"); v.client = +v.client; touch(s.id ? Object.assign(s, v) : add("sites", v)); },
      s.id && (() => { if ([...D().quotes, ...D().invs, ...D().plan, ...A.st.items].some(x => x.site === s.id)) return t("eUse"); drop("sites", s.id); go("#sites"); }));
  }
  function sites() {
    const s = by("sites", sub()[1]); $("sNew").hidden = !!s;
    if (!s) {
      const L = D().sites.slice().sort((a, b) => SST.indexOf(a.st) - SST.indexOf(b.st) || b.id - a.id);
      $("sBox").innerHTML = L.length ? `<div class="sgrid">${L.map(s => { const N = nums(s); return `<a class="card lift site" href="#sites/${s.id}"><div class="dh"><b>${esc(s.name)}</b><span class="chip ${s.st === "run" ? "inc" : s.st === "plan" ? "warn" : ""}">${esc(slab(s.st))}</span></div><small class="mute">${esc(cname(s.client))}${s.addr ? " · " + esc(s.addr) : ""}</small><div class="bar"><i style="width:${N.sold ? Math.max(0, Math.min(100, N.inv / N.sold * 100)) : 0}%"></i></div><small class="mute">${esc(t("bInvd", { a: eur0(N.inv), b: eur0(N.sold) }))}</small><div class="dh"><span>${esc(t("kMargin"))}</span>${marg(N)}</div></a>`; }).join("")}</div>` : `<p class="empty card">${esc(t("bNoS"))}</p>`;
      return;
    }
    const N = nums(s), E = A.st.items.filter(x => x.site === s.id).sort((a, b) => String(b.date).localeCompare(a.date)), Q = D().quotes.filter(q => q.site === s.id), I = D().invs.filter(i => i.site === s.id), H = D().plan.filter(p => p.site === s.id).sort((a, b) => b.d.localeCompare(a.d));
    const free = A.st.items.filter(x => !x.site && x.cat !== "private").sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 80), k = (l, v, sm) => `<div class="card kb"><span>${esc(t(l))}</span><strong>${v}</strong><small>${sm || ""}</small></div>`;
    $("sBox").innerHTML = `<a class="lnk back" href="#sites">${esc(t("bBackL"))}</a>
    <div class="card"><div class="dh"><div><h2>${esc(s.name)}</h2><p class="mute">${esc(cname(s.client))}${s.addr ? " · " + esc(s.addr) : ""}${s.start ? " · " + esc(fmtD(s.start)) + (s.end ? " – " + esc(fmtD(s.end)) : "") : ""}</p>${s.note ? `<p>${esc(s.note)}</p>` : ""}</div><div class="r"><select data-b="sst" data-id="${s.id}" aria-label="${esc(t("bStatus"))}">${opts(SST.map(x => [x, slab(x)]), s.st)}</select>${btn("edsite", "bEdit", "sec", s.id)}</div></div></div>
    <div class="kbs">${k("kSold", eur(N.sold), esc(t("kLeft")) + ": " + eur(N.left))}${k("kInvd", eur(N.inv))}${k("kMat", eur(N.mat), esc(t("bExpNet")))}${k("kLab", eur(N.lab), esc(t("kHours", { a: hrs(N.hDone), b: hrs(N.hPlan) })))}<div class="card kb hero"><span>${esc(t("kMargin"))}</span><strong>${eur(N.margin)}</strong><small>${[N.pct != null && esc(t("kMarginN", { p: Math.round(N.pct * 100) })), N.planned && esc(t("kPlanned", { a: eur0(N.planned) }))].filter(Boolean).join(" · ")}</small></div></div>
    <div class="two"><div class="card"><h2>${esc(t("bDocs"))}</h2>${Q.length + I.length ? [...Q.map(q => `<a class="li" href="#quotes/q/${q.id}"><span>${esc(t("b1Q"))} ${esc(q.no)}</span>${chip(qst(q))}<b>${eur(B.totals(q).net)}</b></a>`), ...I.map(i => `<a class="li" href="#quotes/i/${i.id}"><span>${esc(t(i.kind === "cn" ? "bCN" : "b1I"))} ${esc(i.no || t("bDraftN"))}</span><b>${eur(B.sign(i) * B.totals(i).net)}</b></a>`)].join("") : `<p class="mute">${esc(t("bNothing"))}</p>`}</div>
    <div class="card"><h2>${esc(t("bHoursT"))}</h2>${H.length ? H.map(p => `<button type="button" class="li" data-b="work" data-id="${p.id}"><span>${esc(fmtD(p.d))} · ${esc((by("team", p.who) || {}).name || "—")}</span><span class="chip ${p.done ? "inc" : "warn"}">${esc(t(p.done ? "wDone" : "bPlan").split(" (")[0])}</span><b>${hrs(n(p.h))} ${esc(t("u_h"))}</b></button>`).join("") : `<p class="mute">${esc(t("bNothing"))}</p>`}<div class="row" style="margin-top:10px">${btn("addwork", "wAdd", "sec", s.id)}</div></div></div>
    <div class="card"><h2>${esc(t("bSiteExp"))}</h2>${E.map(x => `<div class="li"><span>${esc(fmtD(x.date))} · ${esc(x.vendor || "—")}${x.desc ? ` <small class="mute">${esc(x.desc)}</small>` : ""}</span><b>${eur(costOf(x))}</b><button type="button" class="mini" data-b="unlink" data-id="${x.id}">${esc(t("bUnlink"))}</button></div>`).join("") || `<p class="mute">${esc(t("bNothing"))}</p>`}
     <div class="row" style="margin-top:12px"><select data-b="link" data-id="${s.id}" aria-label="${esc(t("bLinkE"))}"><option value="">${esc(t("bLinkE"))}</option>${free.map(x => `<option value="${x.id}">${esc(fmtD(x.date) + " · " + (x.vendor || "—") + " · " + eur(+x.total || 0))}</option>`).join("")}</select></div></div>`;
  }
  function siteOpts(cur) {
    const e = $("fSite"), w = $("fSiteW"); if (!e) return;
    const L = D().sites.filter(s => s.st !== "done" || s.id === cur); w.hidden = !L.length || $("tInc").classList.contains("on");
    e.innerHTML = opts([["0", t("bNoSite")], ...L.map(s => [s.id, s.name])], cur || 0);
  }

  /* ---------- planning ---------- */
  const monday = d => { const x = new Date(d + "T12:00:00"); return addDays(d, -((x.getDay() + 6) % 7)); };
  let wk = monday(today());
  // the first person is always there, with the same id on every device
  const team = () => { if (!D().team.length) D().team.push({ id: 1, u: 1, name: t("wMe"), cost: "" }); return D().team.slice().sort((a, b) => a.id - b.id); };
  function editMan(id) {
    const m = by("team", id) || {};
    ask(t("wTeam"), [{ k: "name", l: "cName" }, { k: "cost", l: "wCost", t: "number" }, { l: "wCostN", t: "note" }], m, v => { if (!v.name) return t("eName"); touch(m.id ? Object.assign(m, v) : add("team", v)); }, m.id && D().team.length > 1 && (() => { if (D().plan.some(p => p.who === m.id)) return t("eUse"); drop("team", m.id); }));
  }
  function editWork(p) {
    const old = p.id && by("plan", p.id), tm = team(); p = old || p;
    ask(t(old ? "bEdit" : "wAdd"), [{ k: "who", l: "wWho", o: tm.map(m => [m.id, m.name]) }, { k: "d", l: "bDate", t: "date" }, { k: "site", l: "bSite", o: [["0", t("bNoSite")], ...D().sites.filter(s => s.st !== "done" || s.id === p.site).map(s => [s.id, s.name])], wide: 1 }, { k: "note", l: "wNote", wide: 1 }, { k: "from", l: "wFrom", t: "time" }, { k: "h", l: "wHours", t: "number" }, ...(old ? [] : [{ k: "days", l: "wDays", t: "number" }]), { k: "done", l: "wDone", t: "check" }], { h: 8, from: "08:00", days: 1, ...p }, v => {
      if (!v.d) return t("bDate") + "?"; if (!(n(v.h) > 0 && n(v.h) <= 24)) return t("wHours") + "?";
      const N = old ? 1 : Math.max(1, Math.min(60, Math.round(n(v.days)))), r = { who: +v.who, d: v.d, site: +v.site, note: v.note, from: v.from, h: v.h, done: v.done };
      // hours already worked keep the hourly cost of that moment, also when the wage changes later
      if (r.done) r.cost = old && old.done && old.who === r.who && old.cost != null ? old.cost : (by("team", r.who) || {}).cost || 0; else r.cost = null;
      if (old) touch(Object.assign(old, r));
      else for (let i = 0, d = v.d; i < N; d = addDays(d, 1)) { if (N > 1 && [0, 6].includes(new Date(d + "T12:00:00").getDay())) continue; add("plan", { ...r, d }); i++; }
      const s = by("sites", r.site); if (r.done && s && s.st === "plan") { s.st = "run"; touch(s); }
    }, old && (() => drop("plan", old.id)));
  }
  function plan() {
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(wk, i)), T = team(), P = D().plan, loc = I18N.locale, dn = d => new Date(d + "T12:00:00");
    $("wLab").textContent = dn(wk).toLocaleDateString(loc, { day: "numeric", month: "long" }) + " – " + dn(days[6]).toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
    const item = p => { const s = by("sites", p.site); return `<button type="button" class="wi${p.done ? " done" : ""}" data-b="work" data-id="${p.id}" style="--h:${(p.site || 0) % 6}"><b>${esc(s ? s.name : p.note || "—")}</b><small>${p.done ? "✓ " : ""}${esc(p.from || "")} · ${hrs(n(p.h))} ${esc(t("u_h"))}${s && p.note ? " · " + esc(p.note) : ""}</small></button>`; };
    const cell = (m, d) => `<div class="wc${d === today() ? " now" : ""}" data-day="${esc(dn(d).toLocaleDateString(loc, { weekday: "short", day: "numeric" }))}">${P.filter(p => p.who === m.id && p.d === d).sort((a, b) => String(a.from).localeCompare(b.from)).map(item).join("")}<button type="button" class="wa" data-b="cell" data-w="${m.id}" data-d="${d}" aria-label="${esc(t("wAdd"))} ${esc(m.name)} ${d}">+</button></div>`;
    $("wGrid").innerHTML = `<div class="wh"></div>${days.map(d => `<div class="wh${d === today() ? " now" : ""}">${esc(dn(d).toLocaleDateString(loc, { weekday: "short", day: "numeric" }))}</div>`).join("")}${T.map(m => { const h = P.filter(p => p.who === m.id && p.d >= wk && p.d <= days[6]).reduce((a, p) => a + n(p.h), 0); return `<button type="button" class="wm" data-b="man" data-id="${m.id}"><b>${esc(m.name)}</b><small>${hrs(h)} ${esc(t("u_h"))}${n(m.cost) ? " · " + eur(n(m.cost)) + "/" + esc(t("u_h")) : ""}</small></button>${days.map(d => cell(m, d)).join("")}`; }).join("")}`;
  }

  /* ---------- Home: what is going on ---------- */
  function home() {
    const Q = D().quotes.filter(q => ["sent", "late"].includes(qst(q))), ok = D().quotes.filter(q => q.st === "ok"), e = addDays(monday(today()), 6);
    $("bizHome").hidden = !(D().quotes.length + D().sites.length + D().plan.length);
    const left = ok.reduce((a, q) => a + Math.max(0, B.totals(q).net - B.sumv(B.invoiced(D().invs, q.id))), 0);
    const set = (k, v, s) => { $(k).textContent = v; $(k + "N").textContent = s || ""; };
    set("hbQ", eur0(Q.reduce((a, q) => a + B.totals(q).net, 0)), t("hN", { n: Q.length })); set("hbI", eur0(B.r2(left)), t("bNet"));
    set("hbS", D().sites.filter(s => s.st === "run").length, D().sites.filter(s => s.st === "plan").length + " " + t("stPlan").toLowerCase());
    set("hbW", hrs(D().plan.filter(p => p.d >= monday(today()) && p.d <= e).reduce((a, p) => a + n(p.h), 0)) + " " + t("u_h"));
  }

  /* ---------- clicks and typing ---------- */
  const cur = b => { const c = b.closest("#qEd").querySelector("[data-doc-id]"); return ed ? { k: ed.k, o: ed.o } : { k: c.dataset.docK, o: by(c.dataset.docK === "q" ? "quotes" : "invs", c.dataset.docId) }; };
  const redraw = () => { ed = null; quotes(); };
  const ACT = {
    client: b => editClient(+b.dataset.id), price: b => editPrice(+b.dataset.id), oq: b => go("#quotes/q/" + b.dataset.id), oi: b => go("#quotes/i/" + b.dataset.id),
    seed: () => { const now = Date.now(); SEED.forEach(([d, l, u], i) => D().prices.push({ id: now + i, d, nl: l, un: u, u: now, p: "", c: "" })); A.save(); say(t("bSeedN", { n: SEED.length })); A.render(); },
    back: () => { if (dirty && !confirm(t("eLeave"))) return; dirty = false; const k = sub()[1]; tab = k; go("#quotes"); },
    addl: () => { const o = ed.o, last = [...o.lines].reverse().find(l => l.h == null); o.lines.push({ d: "", q: 1, u: "pce", p: "", c: "", v: last ? last.v : $("qEd").querySelector('[data-b="allv"]')?.value || vatFor(by("clients", o.client)) }); dirty = true; drawEd(); const i = $("qEd").querySelectorAll('[data-k="d"]'); i[i.length - 1].focus(); },
    addh: () => { ed.o.lines.push({ h: "" }); dirty = true; drawEd(); const i = $("qEd").querySelectorAll('[data-k="h"]'); i[i.length - 1].focus(); },
    rm: b => { ed.o.lines.splice(+b.closest("[data-l]").dataset.l, 1); dirty = true; drawEd(); },
    up: b => { const i = +b.closest("[data-l]").dataset.l, L = ed.o.lines; if (i) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; dirty = true; drawEd(); } },
    edcl: () => editClient(ed.o.client, c => { ed.o.client = c.id; dirty = true; drawEd(); }),
    save: () => { store(); say(t("stSaved")); }, deld: () => { if (!confirm(t("eDelQ", { n: ed.o.no || ed.o.title || t("bDraftN") }))) return; const k = ed.k; drop(k === "q" ? "quotes" : "invs", ed.id); ed = null; dirty = false; tab = k; go("#quotes"); },
    sent: () => { const e = check(ed.o); if (e) return say(t(e)); ed.o.st = "sent"; store(); redraw(); },
    acc: b => { const { o } = cur(b), e = check(o); if (e) return say(t(e)); const x = ed ? store() : o; accept(x); redraw(); },
    ref: b => { const { o } = cur(b); o.st = "no"; touch(o); redraw(); }, reopen: b => { const { o } = cur(b); o.st = "draft"; touch(o); redraw(); },
    dup: b => newQuote(cur(b).o), inv: b => invoiceQuote(cur(b).o), issue: () => issue(ed.o), pdf: b => { const { k, o } = cur(b); pdf(k, o); }, xml: b => xml(cur(b).o),
    cn: b => { const { o } = cur(b); newInv({ kind: "cn", cnOf: o.no, qid: o.qid || 0, site: o.site || 0, client: o.client, title: o.title, lines: JSON.parse(JSON.stringify(o.lines)), disc: o.disc }); },
    edsite: b => editSite(+b.dataset.id), unlink: b => { const x = A.st.items.find(y => y.id === +b.dataset.id); x.site = 0; touch(x); A.render(); },
    work: b => editWork({ id: +b.dataset.id }), addwork: b => editWork({ site: +b.dataset.id, d: today(), who: team()[0].id }), cell: b => editWork({ who: +b.dataset.w, d: b.dataset.d }), man: b => editMan(+b.dataset.id)
  };
  document.addEventListener("click", e => { const b = e.target.closest("[data-b]"); if (!b || b.tagName === "SELECT" || e.target.closest("[data-pay]")) return; const f = ACT[b.dataset.b]; if (f) f(b); });
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("tr[data-b]")) ACT[e.target.dataset.b](e.target); });
  document.addEventListener("change", e => {
    const x = e.target, k = x.dataset.b;
    if (k === "allv" && x.value) { for (const l of ed.o.lines) if (l.h == null) l.v = x.value; dirty = true; drawEd(); }
    if (k === "sst") { const s = by("sites", x.dataset.id); s.st = x.value; touch(s); A.render(); }
    if (k === "link" && x.value) { const i = A.st.items.find(y => y.id === +x.value); i.site = +x.dataset.id; touch(i); A.render(); }
    if (x.dataset.pp) { const p = by("prices", x.closest("tr").dataset.id); p[x.dataset.pp] = x.value; touch(p); }
  });
  $("qEd").addEventListener("input", e => {
    const x = e.target, h = x.dataset.h, k = x.dataset.k; if (!ed || !(h || k)) return; dirty = true;
    if (h) {
      ed.o[h] = ["client", "site"].includes(h) ? +x.value : x.value;
      if (h === "client") return drawEd(); if (h === "disc") sums(); return;
    }
    const l = ed.o.lines[+x.closest("[data-l]").dataset.l]; l[k] = x.value;
    if (k === "d") { const p = D().prices.find(p => p.d === x.value || p.nl === x.value); if (p) { l.u = p.un; if (p.p !== "" && p.p != null) l.p = p.p; if (p.c !== "" && p.c != null) l.c = p.c; const r = x.closest(".ln"); for (const f of ["u", "p", "c"]) { const i = r.querySelector(`[data-k="${f}"]`); if (i) i.value = l[f] ?? ""; } } }
    sums();
  });
  $("qTabs").addEventListener("click", e => { const b = e.target.closest("[data-qt]"); if (b) go("#quotes/" + { q: "quotes", i: "invoices", p: "prices" }[b.dataset.qt]); });
  $("qQ").addEventListener("input", quotes); $("qFilt").addEventListener("change", e => { qf = e.target.value; quotes(); }); $("cQ").addEventListener("input", clients);
  $("qNew").addEventListener("click", () => tab === "q" ? newQuote() : tab === "i" ? newInv({}) : editPrice());
  $("cNew").addEventListener("click", () => editClient()); $("sNew").addEventListener("click", () => editSite());
  $("wPrev").addEventListener("click", () => { wk = addDays(wk, -7); plan(); }); $("wNext").addEventListener("click", () => { wk = addDays(wk, 7); plan(); }); $("wNow").addEventListener("click", () => { wk = monday(today()); plan(); }); $("wNew").addEventListener("click", () => editMan());
  $("fIban").addEventListener("change", e => say(e.target.value && !B.ibanOk(e.target.value) ? t("ibanBad") : ""));
  addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
  // leaving the editor by the menu: what was typed is kept in the draft
  addEventListener("hashchange", () => { if (ed && dirty && !(sub()[0] === "quotes" && +sub()[2] === ed.id) && by(ed.k === "q" ? "quotes" : "invs", ed.id)) store(); if (sub()[0] !== "quotes") { ed = null; } }, true);

  function render(v) {
    const F = $("qFilt"), c = F.value; F.innerHTML = opts([["", t("allStatus")], ["draft", t("sDraft")], ["sent", t("sSent")], ["ok", t("sOk")], ["no", t("sNo")], ["late", t("sLate")]], c);
    ({ quotes, sites, plan, clients, home, scan: () => siteOpts(+$("fSite").value || 0) }[v] || (() => {}))();
  }
  siteOpts(0);
  return { render, siteOpts, openInv: id => { if (!by("invs", id)) return false; go("#quotes/i/" + id); return true; } };
})();
I18N.apply(); AcApp.render();
