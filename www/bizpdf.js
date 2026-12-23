/* The PDF of a quote, invoice or credit note, in French or Dutch, made on the device itself. */
window.BizPDF = (() => {
  let fonts;
  const b64 = async u => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); };
  const load = () => fonts || (fonts = Promise.all([b64("vendor/inter-400.ttf"), b64("vendor/inter-700.ttf")]).catch(e => { fonts = null; throw e; }));
  const fill = (s, v) => s.replace(/\{(\w)\}/g, (_, k) => v[k] ?? "");
  async function logo(src) {
    if (!src) return null;
    try { const im = new Image(); im.src = src; await im.decode(); const k = Math.min(1, 400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return { d: c.toDataURL("image/png"), w: c.width, h: c.height }; } catch (e) { return null; }
  }
  /* o: {kind: quote|inv|cn, no, date, due, title, lines, disc, note, from, to, siteAddr, lang, ogm, cnOf, foot} */
  async function make(o) {
    const [reg, bold] = await load(), B = AcBiz, X = DOCTXT[o.lang] || DOCTXT.fr, T = B.totals(o), loc = o.lang === "nl" ? "nl-BE" : "fr-BE";
    const pdf = new jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
    pdf.addFileToVFS("r.ttf", reg); pdf.addFont("r.ttf", "I", "normal"); pdf.addFileToVFS("b.ttf", bold); pdf.addFont("b.ttf", "I", "bold");
    // the thin space some locales use between thousands is not in every font
    const eur = x => new Intl.NumberFormat("nl-BE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x).replace(/\s/g, " ") + " €";
    const num = x => new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 3 }).format(x), day = d => d ? new Date(d + "T12:00:00").toLocaleDateString(loc) : "";
    const vat = v => v === "AE" ? "0 % *" : v === "E" ? "–" : v + " %", L = 18, R = 192, INK = [20, 30, 45], MUT = [95, 107, 122], NAVY = [18, 48, 77];
    let y = 18;
    const f = (s, b, c) => { pdf.setFont("I", b ? "bold" : "normal"); pdf.setFontSize(s); pdf.setTextColor(...(c || INK)); };
    const tx = (s, x, yy, al) => pdf.text(String(s ?? ""), x, yy, al ? { align: al } : undefined);
    const room = h => { if (y + h > 276) { pdf.addPage(); y = 20; return true; } return false; };
    const lg = await logo(o.logo); let lx = L;
    if (lg) { const h = 18, w = Math.min(40, lg.w / lg.h * h); pdf.addImage(lg.d, "PNG", L, y - 4, w, w * lg.h / lg.w); lx = L + w + 5; }
    f(13, 1); tx(o.from.name || "", lx, y + 1); f(8.5, 0, MUT);
    let yy = y + 6; for (const s of [o.from.addr, [o.from.zip, o.from.city].filter(Boolean).join(" "), o.from.vat && `${X.vatno} ${B.beFmt(o.from.vat)}`, [o.from.tel, o.from.mail].filter(Boolean).join("  ·  "), o.from.iban && "IBAN " + o.from.iban].filter(Boolean)) { tx(s, lx, yy); yy += 4.2; }
    f(20, 1, NAVY); tx(X[o.kind], R, y + 2, "right"); f(9.5, 0, MUT);
    let y2 = y + 9; for (const [k, v] of [[X.no, o.no || "—"], [X.date, day(o.date)], [o.kind === "quote" ? X.valid : X.due, o.kind === "cn" ? "" : day(o.due)]]) if (v) { f(9.5, 0, MUT); tx(k, 160, y2, "right"); f(9.5, 1); tx(v, R, y2, "right"); y2 += 5; }
    y = Math.max(yy, y2) + 7;
    pdf.setFillColor(243, 245, 248); const c = [o.to.addr, [o.to.zip, o.to.city].filter(Boolean).join(" "), o.to.vat && `${X.vatno} ${B.beFmt(o.to.vat)}`].filter(Boolean);
    f(9, 0); const sl = o.siteAddr ? pdf.splitTextToSize(o.siteAddr, 78) : []; const bh = 13 + Math.max(c.length, sl.length) * 4.5 + 3;
    pdf.roundedRect(L, y, R - L, bh, 2, 2, "F"); f(8, 0, MUT); tx(X.to, L + 5, y + 6); if (sl.length) tx(X.site, 110, y + 6);
    f(10.5, 1); tx(o.to.name || "", L + 5, y + 11.5); f(9, 0); c.forEach((s, i) => tx(s, L + 5, y + 16.5 + i * 4.5)); sl.forEach((s, i) => tx(s, 110, y + 11.5 + i * 4.5));
    y += bh + 9;
    if (o.title) { f(11.5, 1); for (const s of pdf.splitTextToSize(o.title, R - L)) { tx(s, L, y); y += 5.5; } y += 1; }
    if (o.cnOf) { f(9.5, 0, MUT); tx(fill(X.cnOf, { n: o.cnOf }), L, y); y += 6; }
    const C = { q: 110, u: 114, p: 147, v: 160, a: R - 2 };
    const head = () => { pdf.setFillColor(...NAVY); pdf.rect(L, y, R - L, 7.5, "F"); f(8, 1, [255, 255, 255]); tx(X.d, L + 2, y + 5); tx(X.q, C.q, y + 5, "right"); tx(X.u, C.u, y + 5); tx(X.p, C.p, y + 5, "right"); tx(X.v, C.v, y + 5, "right"); tx(X.a, C.a, y + 5, "right"); y += 7.5; };
    head();
    for (const l of o.lines) {
      if (l.h != null) { if (room(16)) head(); f(9.5, 1, NAVY); y += 6.5; tx(l.h, L + 2, y); y += 2; continue; }
      f(9, 0); const d = pdf.splitTextToSize(l.d || "", 80), h = d.length * 4.3 + 3.2; if (room(h)) head(); f(9, 0);
      const by = y + 5; d.forEach((s, i) => tx(s, L + 2, by + i * 4.3)); tx(num(B.n(l.q)), C.q, by, "right"); tx(X[l.u] || l.u || "", C.u, by); tx(eur(B.n(l.p)), C.p, by, "right"); tx(vat(l.v), C.v, by, "right"); tx(eur(B.lineNet(l)), C.a, by, "right");
      y += h; pdf.setDrawColor(223, 229, 236); pdf.setLineWidth(.2); pdf.line(L, y, R, y);
    }
    const rows = []; if (T.off) { rows.push([X.sum, eur(T.sum)], [`${X.disc} ${num(B.n(o.disc))} %`, "−" + eur(T.off)]); }
    rows.push([X.net, eur(T.net)]); for (const g of T.rates) if (B.rate(g.v)) rows.push([`${X.vat} ${g.v} % (${eur(g.net)})`, eur(g.vat)]);
    room(rows.length * 5.5 + 22); y += 7;
    for (const [k, v] of rows) { f(9.5, 0, MUT); tx(k, 155, y, "right"); f(9.5, 0); tx(v, C.a, y, "right"); y += 5.5; }
    pdf.setFillColor(...NAVY); pdf.roundedRect(108, y - 1, R - 108, 10, 1.5, 1.5, "F"); f(11.5, 1, [255, 255, 255]); tx(o.kind === "inv" ? X.pay : X.total, 113, y + 5.6); tx(eur(T.total), C.a, y + 5.6, "right"); y += 17;
    const para = (s, size, b, col) => { f(size, b, col); const lh = size * .47; for (const p of pdf.splitTextToSize(s, R - L)) { room(lh); f(size, b, col); tx(p, L, y); y += lh; } y += 3; };
    if (o.kind === "inv" && o.from.iban && T.total > 0) para(fill(X.payTxt, { d: day(o.due), i: o.from.iban, o: o.ogm || o.no }), 9.5, 1);
    if (o.note) para(o.note, 9.5, 0);
    const has = v => T.rates.some(g => g.v === v), q = o.kind === "quote";
    if (has("6")) para(q ? X.q6 : X.m6, 7.6, 0, MUT); if (has("AE")) para("* " + (q ? X.qAE : X.mAE), 7.6, 0, MUT); if (has("E")) para(X.mE, 7.6, 0, MUT);
    if (o.foot) para(o.foot, 7.6, 0, MUT);
    if (q) { room(34); y += 2; pdf.setDrawColor(150, 160, 172); pdf.roundedRect(108, y, R - 108, 28, 1.5, 1.5, "S"); f(8, 0, MUT); tx(X.sign, 111, y + 5); y += 30; }
    const pages = pdf.getNumberOfPages(); for (let i = 1; i <= pages; i++) { pdf.setPage(i); f(7.5, 0, MUT); tx([o.from.name, o.no].filter(Boolean).join("  ·  "), L, 289); tx(`${X.page} ${i}/${pages}`, R, 289, "right"); }
    return pdf.output("blob");
  }
  return { make, fill };
})();
