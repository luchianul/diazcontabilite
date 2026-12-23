// Run with: npm test — checks how PC and phone data are merged
const assert = require("assert");
const S = require("../www/sync.js");
const now = Date.now();

const pc = { set: { myVat: "BE0123", apiKey: "secret-pc", rate: "0.50" }, setU: 100,
  items: [{ id: 1, vendor: "Orange", total: "109.00", inv: "260", u: 10 }, { id: 2, vendor: "Shell", total: "50.00", u: 10 }],
  income: [{ id: 10, client: "A", total: "100", u: 5 }], del: {} };
const phone = { set: { myVat: "BE0123", apiKey: "", rate: "0.45" }, setU: 200,
  items: [{ id: 2, vendor: "Shell", total: "55.00", u: 20 }, { id: 3, vendor: "Bakery", total: "4.20", u: 30 },
          { id: 4, vendor: "Orange", total: "109.00", inv: "260", u: 31 }],
  income: [], del: { 10: now } };

const m = S.merge(pc, phone);
assert.deepStrictEqual(m.items.map(x => x.id).sort(), [1, 2, 3]);          // 4 is the same e-invoice as 1
assert.strictEqual(m.items.find(x => x.id === 2).total, "55.00");          // newer edit wins
assert.strictEqual(m.income.length, 0);                                    // deleted on the phone
assert.strictEqual(m.set.rate, "0.45");                                    // newer settings win
assert.strictEqual(m.set.apiKey, "secret-pc");                             // API key never travels
assert.ok(!("apiKey" in S.outgoing(pc).set));

// merging both ways gives the same result
const m2 = S.merge(phone, pc);
assert.deepStrictEqual(m2.items.map(x => x.id).sort(), [1, 2, 3]);
assert.strictEqual(m2.items.find(x => x.id === 2).total, "55.00");

// an edit made after a deletion brings the item back; an older one does not
const r = S.merge({ items: [{ id: 7, u: now + 5 }], income: [], del: {}, set: {} }, { items: [], income: [], del: { 7: now }, set: {} });
assert.strictEqual(r.items.length, 1);
const pm = S.merge({ items: [], income: [], del: {}, set: {}, plati: { tpl: [], m: { "2026-12": [{ n: "Rent", p: false }] }, u: 1 } },
                   { items: [], income: [], del: {}, set: {}, plati: { tpl: [], m: { "2026-12": [{ n: "Rent", p: true }] }, u: 2 } });
assert.strictEqual(pm.plati.m["2026-12"][0].p, true);                    // newer payments list wins
console.log("ok   sync merge");

// payments are merged payment by payment: an older list on one side never wipes out the other side
{
  const A = { items: [], income: [], del: {}, set: {}, plati: { tpl: [], u: 5, m: { "2026-12": [
    { id: 1, n: "Chirie", s: "1016", p: true, u: 4 }, { id: 2, n: "Internet", s: "78", p: false }, { id: 3, n: "Curent", s: "204", p: true, u: 3 }] } } };
  const B = { items: [], income: [], del: {}, set: {}, plati: { tpl: [], u: 9, rest: { "2026-12": "0" }, m: { "2026-12": [
    { id: 2, n: "Internet", s: "78", p: false }, { id: 4, n: "Factura GSM", s: "108", p: true, u: 8 }] } } };
  const r = S.merge(A, B).plati, L = r.m["2026-12"], by = n => L.find(x => x.n === n);
  assert.strictEqual(L.length, 4);                                    // nothing lost
  assert.strictEqual(by("Chirie").p, true); assert.strictEqual(by("Curent").p, true); assert.strictEqual(by("Factura GSM").p, true);
  assert.strictEqual(r.rest["2026-12"], "0");                          // the newer side's other fields
  // a deletion wins over an older copy
  const C = { ...B, plati: { ...B.plati, u: 10, del: { 1: 20 }, m: { "2026-12": B.plati.m["2026-12"] } } };
  assert.ok(!S.merge(A, C).plati.m["2026-12"].some(x => x.n === "Chirie"));
  // the same payment added on both devices with different ids: kept once, newest change wins
  const D = { ...A, plati: { tpl: [], u: 1, m: { "2026-12": [{ id: 50, n: "Apa", s: "108", p: false, u: 1 }] } } };
  const E2 = { ...A, plati: { tpl: [], u: 2, m: { "2026-12": [{ id: 60, n: "apa ", s: "108", p: true, u: 2 }] } } };
  const M = S.merge(D, E2).plati.m["2026-12"]; assert.strictEqual(M.length, 1); assert.strictEqual(M[0].p, true);
  console.log("ok   payments merged payment by payment");
}
