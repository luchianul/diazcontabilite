// Run with: npm test — checks the Peppol / UBL reader on test/fixtures/*.xml
const assert = require("assert");
const fs = require("fs");
const path = require("path");
global.DOMParser = require("@xmldom/xmldom").DOMParser;
const U = require("../www/ubl.js");

const inv = U.parse(fs.readFileSync(path.join(__dirname, "fixtures/peppol-invoice.xml"), "utf8"));
assert.strictEqual(inv.kind, "Invoice");
assert.strictEqual(inv.inv, "18931");
assert.strictEqual(inv.date, "2026-11-27");
assert.strictEqual(inv.total, 121);
assert.strictEqual(inv.vat, 21);
assert.strictEqual(inv.net, 100);
assert.strictEqual(inv.supplier.name, "Example Supplier SRL");
assert.strictEqual(inv.supplier.id, "712345678");
assert.strictEqual(inv.customer.id, "799999999");
assert.deepStrictEqual(inv.items, ["Abonnement logiciel comptable"]);

const cn = U.parse(fs.readFileSync(path.join(__dirname, "fixtures/peppol-invoice.xml"), "utf8")
  .replace(/<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"/, '<CreditNote xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"')
  .replace("</Invoice>", "</CreditNote>").replace(/InvoiceLine/g, "CreditNoteLine"));
assert.strictEqual(cn.kind, "CreditNote");
assert.strictEqual(cn.total, -121);
assert.strictEqual(cn.vat, -21);

assert.strictEqual(U.guessMyId([inv, { supplier: { id: "799999999" }, customer: { id: "500000001" } }]), "799999999");

// paid at the till: PrepaidAmount = total, PayableAmount = a 0.02 rounding left — the total must NOT be 0.02
const tillPaid = U.parse(fs.readFileSync(path.join(__dirname, "fixtures/peppol-invoice.xml"), "utf8").replace(/<cac:LegalMonetaryTotal>[\s\S]*?<\/cac:LegalMonetaryTotal>/,
  '<cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="EUR">112.25</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="EUR">112.25</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">135.82</cbc:TaxInclusiveAmount><cbc:PrepaidAmount currencyID="EUR">135.80</cbc:PrepaidAmount><cbc:PayableAmount currencyID="EUR">0.02</cbc:PayableAmount></cac:LegalMonetaryTotal>'));
assert.strictEqual(tillPaid.total, 135.8);
assert.strictEqual(tillPaid.paidAlready, true);

// extra real-world files (not in git): test/fixtures/private/*.xml
const priv = path.join(__dirname, "fixtures/private");
if (fs.existsSync(priv)) for (const f of fs.readdirSync(priv).filter(f => f.endsWith(".xml"))) {
  const d = U.parse(fs.readFileSync(path.join(priv, f), "utf8"));
  assert.ok(d.total && d.inv && d.date, f);
  console.log("ok  ", f, d.kind, d.inv, d.date, d.total, d.vat, d.supplier.name, "→", d.customer.name);
}
console.log("ok   UBL reader");
