// Run with: npm test — quotes, invoices, job sites, e-invoice
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const B = require("../www/bizcalc.js"), S = require("../www/sync.js");
const { DOMParser } = require("@xmldom/xmldom"); global.DOMParser = DOMParser;
const U = require("../www/ubl.js");

const q = { id: 1, disc: 10, site: 5, st: "ok", lines: [{ h: "Tableau" }, { d: "Tableau 24 modules", q: 1, u: "pce", p: 333.33, c: 200, v: "6" }, { d: "Prise double", q: "7", u: "pce", p: "45,55", c: 20, v: "6" }, { d: "Borne", q: 1, u: "ff", p: 999.99, c: 600, v: "21" }] };
const T = B.totals(q);
assert.strictEqual(T.sum, 1652.17);                                  // 333.33 + 318.85 + 999.99
assert.deepStrictEqual(T.rates.map(g => [g.v, g.net, g.vat]), [["21", 899.99, 189], ["6", 586.96, 35.22]]);
assert.strictEqual(T.total, 1711.17); assert.strictEqual(T.cost, 940);
console.log("ok   quote totals: discount and VAT per rate");

// deposit 30 %, progress 45 %, then the balance: together exactly the quote
const invs = [], txt = { part: "Acompte", minus: i => "Déjà facturé " + i.no };
const add = (how, pct) => { const i = { ...B.fromQuote(q, invs, how, pct, txt), qid: 1, site: 5, kind: "inv", no: B.nextNo(invs.map(i => i.no), 2026, "", "2026-011") }; invs.push(i); return i; };
add("pct", 30); add("pct", 45); const last = add("rest");
assert.deepStrictEqual(invs.map(i => i.no), ["2026-012", "2026-013", "2026-014"]);
assert.strictEqual(B.r2(invs.reduce((a, i) => a + B.totals(i).net, 0)), T.net);
assert.ok(Math.abs(invs.reduce((a, i) => a + B.totals(i).vat, 0) - T.vat) < 0.021);
assert.strictEqual(B.fromQuote(q, invs, "pct", 50, txt).lines.length, 0);  // nothing left
const cn = { kind: "cn", no: "2026-015", qid: 1, lines: invs[0].lines, disc: 0 }; invs.push(cn);
assert.strictEqual(B.sumv(B.invoiced(invs, 1)), B.r2(T.net - B.totals(cn).net));
assert.strictEqual(B.nextNo(["2026-015"], 2027, "", "2026-011"), "2027-001");
assert.strictEqual(B.nextNo(["D2026-009"], 2026, "D"), "D2026-010");
console.log("ok   deposit + progress + balance = the quote, credit note, numbering");

const s = B.site({ id: 5 }, { quotes: [q, { ...q, id: 2, st: "no" }], invs, items: [{ site: 5, t: 300 }, { site: 6, t: 99 }], costOf: x => x.t, team: [{ id: 1, cost: 40 }], plan: [{ site: 5, who: 1, h: "7.5", done: 1 }, { site: 5, who: 1, h: 8 }] });
assert.deepStrictEqual([s.sold, s.mat, s.lab, s.hDone, s.hPlan, s.margin], [1486.95, 300, 300, 7.5, 8, 886.95]);
console.log("ok   job site margin");

assert.ok(B.beOk("BE 0403.170.701") && !B.beOk("BE0403170702") && B.ibanOk("BE68 5390 0754 7034") && !B.ibanOk("BE68 5390 0754 7035"));
assert.strictEqual(B.ogm("0000000001"), "+++000/0000/00101+++");
const from = { name: "Diaz & Fils", vat: "BE0403170701", addr: "Rue 1", zip: "1000", city: "Bruxelles", iban: "BE68539007547034" }, to = { name: "Client <SA>", vat: "BE0403170701", addr: "Rue 2", zip: "1050", city: "Ixelles" };
for (const d of [{ ...last, date: "2026-12-23", due: "2027-01-22" }, { ...cn, date: "2026-12-23", cnOf: "2026-012" }, { no: "2026-016", date: "2026-12-23", due: "2027-01-22", lines: [{ d: "Travaux", q: 1, u: "ff", p: 500, v: "AE" }] }]) {
  const xml = B.ubl({ ...d, from, to }, { ae: "Autoliquidation", e: "Franchise", disc: "Remise" }), T = B.totals(d);
  let bad = 0; const doc = new DOMParser({ onError: () => bad++ }).parseFromString(xml, "application/xml"); assert.ok(!bad);
  const all = k => Array.from(doc.getElementsByTagNameNS("*", k)).map(e => +e.textContent);
  const r = U.parse(xml); assert.strictEqual(r.inv, d.no); assert.ok(Math.abs(Math.abs(r.total) - T.total) < .005); assert.strictEqual(r.customer.name, "Client <SA>");
  assert.strictEqual(B.r2(all("TaxableAmount").reduce((a, b) => a + b, 0)), T.net);
  assert.strictEqual(B.r2(all("LineExtensionAmount").slice(1).reduce((a, b) => a + b, 0)), T.sum);
  assert.ok(all("PriceAmount").every(p => p >= 0));
  if (process.env.UBL_OUT) fs.writeFileSync(path.join(process.env.UBL_OUT, d.no + ".xml"), xml);
}
console.log("ok   e-invoice XML reads back with the same amounts");

const a = { items: [], income: [], del: { 3: Date.now() }, set: {}, biz: { quotes: [{ id: 1, u: 1, t: "old" }, { id: 2, u: 5 }], clients: [{ id: 3, u: 1 }] } };
const b = { items: [], income: [], del: {}, set: {}, biz: { quotes: [{ id: 1, u: 9, t: "new" }], clients: [{ id: 3, u: 1 }, { id: 4, u: 1 }] } };
const m = S.merge(a, b);
assert.deepStrictEqual(m.biz.quotes.map(x => x.t || x.id).sort(), [2, "new"]); assert.deepStrictEqual(m.biz.clients.map(x => x.id), [4]);
assert.deepStrictEqual(S.outgoing(m).biz.quotes.length, 2); assert.ok(S.merge({ ...a, biz: undefined }, { ...b, biz: undefined }));
console.log("ok   quotes, clients and sites sync between PC and phone");
