// Run with: npm test
const assert = require("assert");
const { parse } = require("../www/parse.js");

const cases = [
  {
    name: "telecom invoice (FR, totals block)",
    text: `Telecom Example SA
Facture
Numéro de client :
1.6838240
Numéro de facture :
2602452835
Date de facturation:
25 novembre 2026
Période de facturation: 15 oct 2026 - 14 nov 2026
Montant total de la facture : 109,00 € TVA incl.
94,25 € (Montant TVA excl.)
14,75 € (70,25 x 21%)
Le montant dû sera débité de votre compte le 05/12/2026
Proximus`,
    want: { total: 109, vat: 14.75, date: "2026-11-25", category: "telecom", invoice_number: "2602452835" }
  },
  {
    name: "telecom invoice read by OCR (columns merged)",
    text: `Montant total de la facture : 109,00 € TVA incl.
La référence de votre domiciliation est 0.00 € (24 00 x 0%)
Aperçu Euros TVA excl.
Frais d'abonnement 94,25 €
Total 94,25 €
Date de facturation: 25 novembre 2026
TVA-BTW BE0456.810.810 Proximus`,
    want: { total: 109, vat: 14.75, date: "2026-11-25", category: "telecom" }
  },
  {
    name: "fuel receipt (NL)",
    text: `SHELL ANTWERPEN
Datum 03/12/2026 14:22
Ticket nr: 4471-0932
Euro 95  42,10 L
Totaal te betalen   78,32
BTW 21%   13,59
Bankkaart 78,32`,
    want: { total: 78.32, vat: 13.59, date: "2026-12-03", category: "car", invoice_number: "4471-0932" }
  },
  {
    name: "restaurant bill (FR)",
    text: `Brasserie du Parc
Ticket 12.11.2026
2 couverts
Plat du jour 2 x 18,50
Total TTC 52,40
TVA 12% 5,61`,
    want: { total: 52.4, vat: 5.61, date: "2026-11-12", category: "resto" }
  },
  {
    name: "supermarket = private",
    text: `COLRUYT LAAGSTE PRIJZEN
01-12-2026
Brood 2,49
Melk 1,15
TOTAAL 3,64`,
    want: { total: 3.64, date: "2026-12-01", category: "private", invoice_number: "" }
  },
  {
    name: "shop invoice: VAT table, summary line, company in the footer, number in a column",
    text: `1/1
MR JEAN EXEMPLE
Rue de l'Exemple 1
Facture n° de Client Date Vendeur
5042775 444145 25/02/2026
Description Qty Prix Brut Prix Net Tot net htva
4932430877 EMBOUTS DE VISSAGE TX20 50 MM 1,00 12,90 € 12,00% 11,35 € 11,35 €
62410404048 PANTALON STRETCH NOIR 48 1,00 108,49 € 7,00% 100,90 € 100,90 €
ARRONDI -0,02 €
Bancontact 135,80 €
Taux Base Tva / Btw A payer/Betalen
6% 0,00 € 0,00 €
21% 112,25 € 23,57 €
Tot 112,23 € 23,57 € 135,80 €
S.A. CIPAC N.V. - RPM BRUXELLES - T.V.A./B.T.W. : BE 0445 795 568`,
    want: { vendor: "CIPAC", total: 135.8, vat: 23.57, invoice_number: "5042775", date: "2026-02-25" }
  }
];

let fail = 0;
for (const c of cases) {
  const got = parse(c.text);
  try {
    for (const k of Object.keys(c.want)) assert.strictEqual(got[k], c.want[k], `${k}: got ${got[k]}, want ${c.want[k]}`);
    console.log("ok  ", c.name);
  } catch (e) { fail++; console.log("FAIL", c.name, "-", e.message); }
}
process.exit(fail ? 1 : 0);
