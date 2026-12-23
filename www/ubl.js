/* Reads Peppol BIS 3.0 / UBL 2.1 e-invoices (Invoice and CreditNote).
   Returns exact figures from the XML — no OCR involved. */
(function (root) {
  const one = (el, path) => {
    // path like "cac:AccountingSupplierParty/cac:Party/cbc:EndpointID" (prefixes ignored)
    let cur = [el];
    for (const step of path.split("/")) {
      const name = step.split(":").pop(), next = [];
      for (const c of cur) for (const k of Array.from(c.children || c.childNodes || [])) if ((k.localName || k.nodeName) === name) next.push(k);
      if (!next.length) return null;
      cur = next;
    }
    return cur[0];
  };
  const all = (el, name) => Array.from(el.getElementsByTagNameNS("*", name));
  const txt = (el, path) => { const n = el && one(el, path); return n ? String(n.textContent || "").trim() : ""; };
  const num = s => { const v = parseFloat(String(s || "").replace(",", ".")); return isFinite(v) ? v : 0; };
  const digits = s => String(s || "").replace(/\D/g, "").replace(/^0+/, "");

  function party(p) {
    if (!p) return { name: "", vat: "", id: "" };
    const name = txt(p, "cac:Party/cac:PartyLegalEntity/cbc:RegistrationName") || txt(p, "cac:Party/cac:PartyName/cbc:Name");
    const vat = txt(p, "cac:Party/cac:PartyTaxScheme/cbc:CompanyID");
    const ep = txt(p, "cac:Party/cbc:EndpointID");
    const legal = txt(p, "cac:Party/cac:PartyLegalEntity/cbc:CompanyID");
    return { name, vat: vat || "", id: digits(vat) || digits(legal) || digits(ep) };
  }

  function parse(xml) {
    const doc = (typeof xml === "string") ? new DOMParser().parseFromString(xml, "application/xml") : xml;
    const r = doc.documentElement;
    if (!r || doc.getElementsByTagName("parsererror").length) throw new Error("not xml");
    const kind = r.localName;
    if (kind !== "Invoice" && kind !== "CreditNote") throw new Error("not a UBL invoice");
    const sign = kind === "CreditNote" ? -1 : 1;
    const cur = txt(r, "cbc:DocumentCurrencyCode") || "EUR";
    const mt = one(r, "cac:LegalMonetaryTotal");
    // The invoice total is TaxInclusiveAmount (+ rounding). PayableAmount is only what is still OPEN: an invoice
    // already paid at the till (PrepaidAmount) can have PayableAmount 0.02 — never use that as the total.
    const incl = num(txt(mt, "cbc:TaxInclusiveAmount")), round = num(txt(mt, "cbc:PayableRoundingAmount"));
    const prepaid = num(txt(mt, "cbc:PrepaidAmount")), payable = num(txt(mt, "cbc:PayableAmount"));
    let total = incl ? incl + round : payable + prepaid;
    const paidAlready = prepaid > 0 && payable <= 0.05;
    if (paidAlready && Math.abs(prepaid - total) <= 0.05) total = prepaid;   // what was really paid (cash rounding)
    const net = num(txt(mt, "cbc:TaxExclusiveAmount"));
    // VAT in document currency (there can be a second TaxTotal in the accounting currency)
    let vat = 0;
    for (const tt of all(r, "TaxTotal")) {
      if (tt.parentNode !== r) continue;
      const ta = one(tt, "cbc:TaxAmount");
      if (ta && (!ta.getAttribute("currencyID") || ta.getAttribute("currencyID") === cur)) { vat = num(ta.textContent); break; }
    }
    if (!vat && net && num(txt(mt, "cbc:TaxInclusiveAmount"))) vat = num(txt(mt, "cbc:TaxInclusiveAmount")) - net;
    const lineTag = kind === "CreditNote" ? "CreditNoteLine" : "InvoiceLine";
    const items = all(r, lineTag).map(l => txt(l, "cac:Item/cbc:Name") || txt(l, "cac:Item/cbc:Description")).filter(Boolean);
    const rates = [...new Set(all(r, "TaxSubtotal").map(s => txt(s, "cac:TaxCategory/cbc:Percent")).filter(Boolean))];
    return {
      kind, currency: cur,
      inv: txt(r, "cbc:ID"),
      date: txt(r, "cbc:IssueDate"),
      due: txt(r, "cbc:DueDate"),
      total: Math.round(sign * total * 100) / 100,
      vat: Math.round(sign * vat * 100) / 100,
      net: Math.round(sign * (net || total - vat) * 100) / 100,
      supplier: party(one(r, "cac:AccountingSupplierParty")),
      customer: party(one(r, "cac:AccountingCustomerParty")),
      items, rates,
      payCode: txt(r, "cac:PaymentMeans/cbc:PaymentMeansCode"),
      paidAlready,
      note: txt(r, "cbc:Note")
    };
  }

  /* Which party is "me"? The id that appears in the most documents. */
  function guessMyId(docs) {
    const count = {};
    for (const d of docs) for (const id of new Set([d.supplier.id, d.customer.id].filter(Boolean))) count[id] = (count[id] || 0) + 1;
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 2 && best[1] === docs.length ? best[0] : "";
  }

  const api = { parse, guessMyId, digits };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AcUBL = api;
})(typeof window !== "undefined" ? window : globalThis);
