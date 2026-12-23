/* Quotes, invoices, job sites: all the arithmetic, without any screen code (tested in test/biz.test.js).
   A document line: {d: text, q: quantity, u: unit, p: price excl. VAT, c: own cost, v: VAT code} or {h: heading}.
   VAT codes: "21", "12", "6", "0", "AE" = reverse charge (customer pays the VAT), "E" = small business exemption. */
(function (root) {
  const n = v => { const x = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(x) ? x : 0; };
  // rounds half a cent away from zero, without the binary surprises of 1.005 * 100
  const r2 = x => { const s = x < 0 ? -1 : 1; return s * Math.round((Math.abs(x) + 1e-9) * 100) / 100 || 0; };
  const rate = v => v === "AE" || v === "E" ? 0 : n(v);
  const lineNet = l => l.h != null ? 0 : r2(n(l.q) * n(l.p));

  /* VAT is rounded once per rate on the total, as e-invoices require. Lines marked nd get no discount. */
  function totals(doc) {
    const by = {}, disc = Math.max(0, Math.min(100, n(doc.disc)));
    let sum = 0, cost = 0;
    for (const l of doc.lines || []) {
      if (l.h != null) continue;
      const a = lineNet(l), k = String(l.v || "21"), g = by[k] = by[k] || { v: k, gross: 0, dbase: 0 };
      g.gross = r2(g.gross + a); if (!l.nd) g.dbase = r2(g.dbase + a);
      sum = r2(sum + a); cost = r2(cost + n(l.q) * n(l.c));
    }
    const rates = Object.values(by).sort((a, b) => rate(b.v) - rate(a.v));
    let net = 0, vat = 0, off = 0;
    for (const g of rates) {
      g.off = r2(g.dbase * disc / 100); g.net = r2(g.gross - g.off); g.vat = r2(g.net * rate(g.v) / 100);
      net = r2(net + g.net); vat = r2(vat + g.vat); off = r2(off + g.off);
    }
    return { sum, off, net, vat, total: r2(net + vat), cost, rates };
  }

  const sign = i => i.kind === "cn" ? -1 : 1;
  /* how much of a quote has been invoiced so far, per VAT code (credit notes count as less) */
  function invoiced(invs, qid) {
    const m = {};
    for (const i of invs) if (i.qid === qid && i.no) for (const g of totals(i).rates) m[g.v] = r2((m[g.v] || 0) + sign(i) * g.net);
    return m;
  }
  const sumv = m => r2(Object.values(m).reduce((a, b) => a + b, 0));

  /* invoice lines made from a quote: a percentage of it, or the balance */
  function fromQuote(q, invs, how, pct, txt) {
    const T = totals(q), done = invoiced(invs, q.id);
    if (how === "pct") {
      const lines = [];
      for (const g of T.rates) {
        const left = r2(g.net - (done[g.v] || 0)), want = r2(g.net * n(pct) / 100), a = g.net >= 0 ? Math.min(want, left) : Math.max(want, left);
        if (a) lines.push({ d: txt.part, q: 1, u: "ff", p: a, v: g.v });
      }
      return { lines, disc: 0 };
    }
    const lines = q.lines.map(l => l.h != null ? { h: l.h } : { d: l.d, q: l.q, u: l.u, p: l.p, v: l.v, c: l.c });
    for (const i of invs.filter(i => i.qid === q.id && i.no).sort((a, b) => String(a.no).localeCompare(String(b.no))))
      for (const g of totals(i).rates) if (g.net) lines.push({ d: txt.minus(i), q: -sign(i), u: "ff", p: g.net, v: g.v, nd: 1 });
    return { lines, disc: q.disc || 0 };
  }

  /* next number in a year without gaps: 2026-001, 2026-002… `last` = a number already used outside this app */
  function nextNo(used, year, prefix, last) {
    let mx = 0;
    for (const s of [...used, last]) { const m = String(s || "").trim().match(/(\d{4})\D+(\d+)$/); if (m && m[1] === String(year)) mx = Math.max(mx, +m[2]); }
    return `${prefix}${year}-${String(mx + 1).padStart(3, "0")}`;
  }

  /* what a job site brings in and costs */
  function site(s, D) {
    const qs = D.quotes.filter(q => q.site === s.id && q.st === "ok"), iv = D.invs.filter(i => i.no && i.site === s.id);
    const T = qs.map(totals), sold = r2(T.reduce((a, t) => a + t.net, 0)), planned = r2(T.reduce((a, t) => a + t.cost, 0));
    const inv = r2(iv.reduce((a, i) => a + sign(i) * totals(i).net, 0));
    const mat = r2(D.items.filter(x => x.site === s.id).reduce((a, x) => a + D.costOf(x), 0));
    let hDone = 0, hPlan = 0, lab = 0;
    for (const p of D.plan) if (p.site === s.id) {
      const h = n(p.h);
      if (p.done) { hDone += h; const w = D.team.find(w => w.id === p.who); lab += h * n(p.cost != null ? p.cost : w && w.cost); } else hPlan += h;
    }
    lab = r2(lab);
    const rev = Math.max(sold, inv), cost = r2(mat + lab), margin = r2(rev - cost);
    return { sold, planned, inv, left: Math.max(0, r2(sold - inv)), mat, lab, hDone: r2(hDone), hPlan: r2(hPlan), rev, cost, margin, pct: rev ? margin / rev : null };
  }

  /* ---- Belgian numbers ---- */
  const beDigits = s => { const d = String(s || "").replace(/\D/g, ""); return d.length === 9 ? "0" + d : d; };
  const beOk = s => { const d = beDigits(s); return /^[01]\d{9}$/.test(d) && 97 - (+d.slice(0, 8) % 97) === +d.slice(8); };
  const beFmt = s => { const d = beDigits(s); return d.length === 10 ? `BE ${d.slice(0, 4)}.${d.slice(4, 7)}.${d.slice(7)}` : String(s || ""); };
  const ibanOk = s => {
    const x = String(s || "").replace(/\s/g, "").toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(x)) return false;
    let m = 0; for (const c of (x.slice(4) + x.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55)) m = (m * 10 + +c) % 97; return m === 1;
  };
  // structured payment reference +++123/4567/89012+++ made from the invoice number
  const ogm = no => { const d = String(no).replace(/\D/g, "").slice(-10).padStart(10, "0"), c = String(+d % 97 || 97).padStart(2, "0"), x = d + c; return `+++${x.slice(0, 3)}/${x.slice(3, 7)}/${x.slice(7)}+++`; };

  /* ---- e-invoice: Peppol BIS Billing 3.0 (UBL 2.1). inv = issued invoice with its own copy of seller (from) and customer (to) ---- */
  const UNIT = { pce: "C62", h: "HUR", m: "MTR", m2: "MTK", ff: "LS", j: "DAY", km: "KMT" };
  function ubl(inv, txt) {
    const x = s => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const cn = inv.kind === "cn", T = totals(inv), m = v => r2(v).toFixed(2), eur = (t, v) => `<cbc:${t} currencyID="EUR">${m(v)}</cbc:${t}>`;
    const cat = v => v === "AE" ? "AE" : v === "E" ? "E" : rate(v) === 0 ? "Z" : "S";
    const tc = (tag, v, why) => `<cac:${tag}><cbc:ID>${cat(v)}</cbc:ID><cbc:Percent>${rate(v)}</cbc:Percent>${why && cat(v) === "AE" ? `<cbc:TaxExemptionReasonCode>VATEX-EU-AE</cbc:TaxExemptionReasonCode><cbc:TaxExemptionReason>${x(txt.ae)}</cbc:TaxExemptionReason>` : why && cat(v) === "E" ? `<cbc:TaxExemptionReason>${x(txt.e)}</cbc:TaxExemptionReason>` : ""}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:${tag}>`;
    const party = p => {
      const be = beDigits(p.vat);
      return `<cac:Party><cbc:EndpointID schemeID="0208">${be}</cbc:EndpointID><cac:PartyName><cbc:Name>${x(p.name)}</cbc:Name></cac:PartyName><cac:PostalAddress><cbc:StreetName>${x(p.addr)}</cbc:StreetName><cbc:CityName>${x(p.city)}</cbc:CityName><cbc:PostalZone>${x(p.zip)}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>BE</cbc:IdentificationCode></cac:Country></cac:PostalAddress><cac:PartyTaxScheme><cbc:CompanyID>BE${be}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity><cbc:RegistrationName>${x(p.name)}</cbc:RegistrationName><cbc:CompanyID schemeID="0208">${be}</cbc:CompanyID></cac:PartyLegalEntity></cac:Party>`;
    };
    const R = cn ? "CreditNote" : "Invoice", notes = [inv.title, ...(inv.mentions || [])].filter(Boolean).join(" — ");
    let k = 0;
    const lines = inv.lines.filter(l => l.h == null).map(l => {
      const q = n(l.q), p = n(l.p), neg = p < 0;   // a price may not be negative: the quantity carries the minus
      return `<cac:${R}Line><cbc:ID>${++k}</cbc:ID><cbc:${cn ? "Credited" : "Invoiced"}Quantity unitCode="${UNIT[l.u] || "C62"}">${neg ? -q : q}</cbc:${cn ? "Credited" : "Invoiced"}Quantity>${eur("LineExtensionAmount", lineNet(l))}<cac:Item><cbc:Name>${x(String(l.d || "-").slice(0, 200))}</cbc:Name>${tc("ClassifiedTaxCategory", l.v)}</cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">${Math.abs(p)}</cbc:PriceAmount></cac:Price></cac:${R}Line>`;
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8"?>
<${R} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${R}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID><cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID><cbc:ID>${x(inv.no)}</cbc:ID><cbc:IssueDate>${x(inv.date)}</cbc:IssueDate>${cn ? "" : `<cbc:DueDate>${x(inv.due)}</cbc:DueDate>`}<cbc:${R}TypeCode>${cn ? 381 : 380}</cbc:${R}TypeCode>${notes ? `<cbc:Note>${x(notes)}</cbc:Note>` : ""}<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode><cbc:BuyerReference>${x(inv.ref || inv.no)}</cbc:BuyerReference>${inv.cnOf ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${x(inv.cnOf)}</cbc:ID></cac:InvoiceDocumentReference></cac:BillingReference>` : ""}<cac:AccountingSupplierParty>${party(inv.from)}</cac:AccountingSupplierParty><cac:AccountingCustomerParty>${party(inv.to)}</cac:AccountingCustomerParty>${inv.from.iban ? `<cac:PaymentMeans><cbc:PaymentMeansCode>30</cbc:PaymentMeansCode><cbc:PaymentID>${x(inv.ogm || inv.no)}</cbc:PaymentID><cac:PayeeFinancialAccount><cbc:ID>${x(inv.from.iban.replace(/\s/g, ""))}</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans>` : ""}${T.rates.filter(g => g.off).map(g => `<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode><cbc:AllowanceChargeReason>${x(txt.disc)}</cbc:AllowanceChargeReason>${eur("Amount", g.off)}${tc("TaxCategory", g.v)}</cac:AllowanceCharge>`).join("")}<cac:TaxTotal>${eur("TaxAmount", T.vat)}${T.rates.map(g => `<cac:TaxSubtotal>${eur("TaxableAmount", g.net)}${eur("TaxAmount", g.vat)}${tc("TaxCategory", g.v, 1)}</cac:TaxSubtotal>`).join("")}</cac:TaxTotal><cac:LegalMonetaryTotal>${eur("LineExtensionAmount", T.sum)}${eur("TaxExclusiveAmount", T.net)}${eur("TaxInclusiveAmount", T.total)}${T.off ? eur("AllowanceTotalAmount", T.off) : ""}${eur("PayableAmount", T.total)}</cac:LegalMonetaryTotal>${lines}</${R}>`;
  }

  const LISTS = ["clients", "prices", "quotes", "invs", "sites", "team", "plan"];
  const api = { n, r2, rate, lineNet, totals, invoiced, sumv, fromQuote, nextNo, site, sign, beDigits, beOk, beFmt, ibanOk, ogm, ubl, LISTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AcBiz = api;
})(typeof window !== "undefined" ? window : globalThis);
