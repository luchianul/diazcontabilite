/* Offline receipt parser: turns raw text (PDF text layer or OCR) into
   { vendor, date, total, vat, description, category, confidence }.
   Heuristics for Belgian bills in French, Dutch, German and English. */
(function (root) {
  const AMT = /(?<![\d.,])(\d{1,3}(?:[ . ]\d{3})+|\d+)([.,])(\d{2})(?![\d])/g;

  function num(intPart, dec) {
    return parseFloat(intPart.replace(/[ . ]/g, "") + "." + dec);
  }
  function amounts(line) {
    const out = [];
    let m;
    AMT.lastIndex = 0;
    while ((m = AMT.exec(line))) {
      // skip things that look like dates (12.05.2026) or percentages (21,00 %)
      const after = line.slice(m.index + m[0].length, m.index + m[0].length + 3);
      if (/^[.\/-]\d/.test(after) || /^\s?%/.test(after)) continue;
      out.push(num(m[1], m[3]));
    }
    return out;
  }

  const TOTAL = /(montant total|total (?:à|a) payer|net (?:à|a) payer|(?:à|a) payer|totaal te betalen|te betalen|totaal|\btotal\b|totale|gesamtbetrag|\bsumme\b|amount due|balance due|\bttc\b)/i;
  const NOT_TOTAL = /(excl|htva|hors tva|hors taxe|exclusief|zonder btw|sous[- ]?total|subtota|tussentotaal|netto|\bht\b|nombre|aantal)/i;
  const EXCL = /(excl|htva|hors tva|hors taxe|exclusief|zonder btw|maatstaf|base imposable|\bht\b|nettobetrag)/i;
  const VATW = /\b(tva|btw|vat|mwst|ust)\b/i;
  const VAT_SKIP = /(incl|excl|htva|num(é|e)ro|n°|nr\.?|nummer|be ?0\d{3}|exempt|vrijgesteld|cedex)/i;

  const MONTHS = { janv: 1, jan: 1, janvier: 1, januari: 1, févr: 2, fevr: 2, feb: 2, février: 2, fevrier: 2, februari: 2,
    mars: 3, maa: 3, maart: 3, mar: 3, avr: 4, apr: 4, avril: 4, april: 4, mai: 5, mei: 5, may: 5, juin: 6, jun: 6, juni: 6,
    juil: 7, jul: 7, juillet: 7, juli: 7, août: 8, aout: 8, aug: 8, augustus: 8, sept: 9, sep: 9, septembre: 9, september: 9,
    oct: 10, okt: 10, octobre: 10, oktober: 10, nov: 11, novembre: 11, november: 11, déc: 12, dec: 12, décembre: 12, decembre: 12, december: 12 };
  const DATE_KW = /(date|datum|facturation|factuur|facture|invoice|ticket|émis|emis)/i;
  const DATE_BAD = /(p(é|e)riode|period|(é|e)ch(é|e)ance|vervaldag|vervaldatum|due|d(é|e)bit|domiciliation|validit|geldig|naissance|valable|avant le|voor)/i;

  function pad(n) { return String(n).padStart(2, "0"); }
  function mkDate(d, m, y) {
    y = +y; if (y < 100) y += 2000;
    d = +d; m = +m;
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return "";
    return `${y}-${pad(m)}-${pad(d)}`;
  }
  function datesIn(line) {
    const out = [];
    let m;
    const r1 = /(\d{4})-(\d{2})-(\d{2})/g;
    while ((m = r1.exec(line))) { const x = mkDate(m[3], m[2], m[1]); if (x) out.push(x); }
    const r2 = /(?<!\d)(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})(?!\d)/g;
    while ((m = r2.exec(line))) { const x = mkDate(m[1], m[2], m[3]); if (x) out.push(x); }
    const r3 = /(?<!\d)(\d{1,2})\s+([a-zéû]{3,9})\.?\s+(\d{4})/gi;
    while ((m = r3.exec(line))) {
      const k = m[2].toLowerCase();
      const mo = MONTHS[k] || MONTHS[k.slice(0, 4)] || MONTHS[k.slice(0, 3)];
      if (mo) { const x = mkDate(m[1], mo, m[3]); if (x) out.push(x); }
    }
    return out;
  }

  const BRANDS = [
    ["Orange Belgium", /orange belgium|\borange\b/i], ["Proximus", /proximus/i], ["Telenet", /telenet/i], ["Base", /\bbase\b.*(telenet|mobile)/i],
    ["Scarlet", /scarlet/i], ["VOO", /\bvoo\b/i], ["Mobile Vikings", /mobile vikings/i],
    ["Colruyt", /colruyt/i], ["Delhaize", /delhaize/i], ["Carrefour", /carrefour/i], ["Aldi", /\baldi\b/i], ["Lidl", /\blidl\b/i],
    ["Albert Heijn", /albert heijn/i], ["Shell", /\bshell\b/i], ["Esso", /\besso\b/i], ["Q8", /\bq8\b/i], ["TotalEnergies", /totalenergies/i],
    ["DATS 24", /dats ?24/i], ["Lukoil", /lukoil/i], ["Texaco", /texaco/i], ["Allego", /allego/i], ["Ionity", /ionity/i], ["Fastned", /fastned/i],
    ["SNCB / NMBS", /\bsncb\b|\bnmbs\b/i], ["STIB / MIVB", /\bstib\b|\bmivb\b/i], ["De Lijn", /de lijn/i], ["Uber", /\buber\b/i],
    ["MediaMarkt", /media ?markt/i], ["Coolblue", /coolblue/i], ["Vanden Borre", /vanden borre/i], ["Krëfel", /kr(ë|e)fel/i],
    ["IKEA", /\bikea\b/i], ["Brico", /\bbrico\b/i], ["Gamma", /\bgamma\b/i], ["Action", /\baction\b/i], ["Bol.com", /bol\.com/i],
    ["Amazon", /amazon/i], ["Apple", /\bapple\b/i], ["Microsoft", /microsoft/i], ["Google", /\bgoogle\b/i], ["Adobe", /\badobe\b/i],
    ["Engie", /\bengie\b/i], ["Luminus", /luminus/i], ["TotalEnergies", /total energies/i], ["Xerius", /xerius/i], ["Liantis", /liantis/i],
    ["Acerta", /acerta/i], ["Securex", /securex/i], ["Partena", /partena/i], ["UCM", /\bucm\b/i]
  ];

  const CATS = [
    ["telecom", /orange|proximus|telenet|scarlet|\bvoo\b|mobile vikings|edpnet|abonnement mobile|gsm|forfait mobile|internet fixe/i],
    ["travel", /\bsncb\b|\bnmbs\b|\bstib\b|\bmivb\b|de lijn|\btec\b|\btaxi\b|uber(?! ?eats)|ryanair|brussels airlines|eurostar|flixbus|billet de train|treinticket/i],
    ["hotel", /h(ô|o)tel|booking\.com|airbnb|nuit(é|e)e|overnachting|\bibis\b|novotel|mercure/i],
    ["car", /shell|\besso\b|\bq8\b|totalenergies|texaco|lukoil|dats ?24|gabriels|octa\+|carburant|diesel|essence|benzine|super 95|euro 95|tankstation|station[- ]service|parking|interparking|indigo|allego|ionity|fastned|kwh|recharge|laadsessie|garage|pneu|banden|carglass|car wash|carwash/i],
    ["resto", /restaurant|brasserie|bistro|pizzeria|eetcaf(é|e)|taverne|friterie|frituur|kebab|grill\b|steakhouse|\btafel ?\d|\btable ?\d|\bcouvert|\bpils\b|jupiler|\bbi(è|e)re\b|\bbier\b|\bfrites\b|\bfriet\b|menu du jour|dessert|espresso|cappuccino|trattoria|ristorante|traiteur|couverts?|plat du jour|dagschotel|horeca|sushi|burger|deliveroo|uber ?eats|takeaway|lunch|d(î|i)ner|caf(é|e)\b/i],
    ["social", /xerius|liantis|acerta|securex|partena|\bucm\b|group s\b|cotisations? sociales?|sociale bijdragen?|caisse d.assurances sociales|sociaal verzekeringsfonds/i],
    ["fees", /comptab|boekhoud|accountant|fiduciaire|assurance|verzekering|frais bancaires|bankkosten|xerius|liantis|acerta|securex|partena|\bucm\b|cotisation|bijdrage|cotisations sociales/i],
    ["train", /formation|opleiding|cursus|training|s(é|e)minaire|seminar|webinar|livre|\bboek\b|boekhandel|librairie|udemy|coursera/i],
    ["it", /media ?markt|coolblue|vanden borre|kr(ë|e)fel|\bapple\b|laptop|ordinateur|computer|smartphone|tablet|(é|e)cran|monitor|imprimante|printer/i],
    ["office", /bureau|papeterie|kantoor|office|software|logiciel|adobe|microsoft|google workspace|dropbox|combell|one\.com|ovh|hosting|domaine|domain|toner|cartouche|staples|\bava\b|bol\.com|amazon/i],
    ["private", /colruyt|delhaize|carrefour|\baldi\b|\blidl\b|albert heijn|\bspar\b|okay|intermarch(é|e)|kruidvat|\bzara\b|h&m|primark|\baction\b/i]
  ];
  const DESC = { telecom: "Phone / internet subscription", travel: "Transport ticket", hotel: "Hotel stay", car: "Fuel / car costs",
    resto: "Restaurant meal", fees: "Fees / insurance", train: "Training / books", it: "IT equipment", office: "Office supplies / software", private: "Shopping" };

  function parse(text) {
    const lines = String(text || "").split(/\r?\n/).map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
    let score = 0;

    // total: biggest amount on a "total" line (or the line right after it)
    let total = 0;
    lines.forEach((l, i) => {
      if (!TOTAL.test(l) || NOT_TOTAL.test(l)) return;
      let a = amounts(l);
      if (!a.length && lines[i + 1]) a = amounts(lines[i + 1]);
      for (const x of a) if (x > total && x < 1e6) total = x;
    });
    if (total) score += 2;
    else {
      const all = lines.flatMap(amounts).filter(x => x < 1e5);
      total = all.length ? Math.max(...all) : 0;
    }

    // VAT: total minus "excl." amount if there is one, otherwise VAT lines
    let vat = 0, excl = 0;
    // best case: a summary line "excl. + VAT = total" (three amounts that add up), e.g. "Tot 112,23 € 23,57 € 135,80 €"
    for (const l of lines) {
      const a = amounts(l);
      for (let k = 0; k + 2 < a.length; k++) {
        const [x, y, z] = a.slice(k, k + 3);
        if (y > 0 && y < z * 0.25 && Math.abs(x + y - z) <= 0.03 && Math.abs(z - total) <= 0.05) { excl = x; vat = y; }
      }
    }
    // Belgian VAT table rows: "21% 112,25 € 23,57 €" (rate, base, VAT that matches base × rate)
    if (!vat) {
      let sum = 0;
      for (const l of lines) {
        const m = l.match(/^(6|12|21)\s?%\s/); if (!m) continue;
        const a = amounts(l.slice(m[0].length));
        if (a.length >= 2 && a[1] > 0 && Math.abs(a[0] * m[1] / 100 - a[1]) <= Math.max(0.03, a[1] * 0.01)) sum += a[1];
      }
      if (sum > 0 && sum < total * 0.25) vat = Math.round(sum * 100) / 100;
    }
    if (vat) score += 1;
    else {
    lines.forEach((l, i) => {
      if (!EXCL.test(l)) return;
      // a column header like "Euros TVA excl." has its amounts on the next lines
      let a = amounts(l);
      if (!a.length) a = amounts((lines[i + 1] || "") + " " + (lines[i + 2] || ""));
      for (const x of a) if (x < total && x > excl && x >= total * 0.7) excl = x;
    });
    if (excl) { vat = Math.round((total - excl) * 100) / 100; score += 1; }
    else {
      const totVat = lines.find(l => VATW.test(l) && /total|totaal/i.test(l) && !VAT_SKIP.test(l));
      if (totVat) {
        const a = amounts(totVat).filter(x => x < total * 0.25);
        if (a.length) vat = Math.max(...a);
      }
      if (!vat) {
        let sum = 0;
        for (const l of lines) {
          if (!VATW.test(l) || VAT_SKIP.test(l) || /total|totaal/i.test(l)) continue;
          const a = amounts(l).filter(x => x > 0 && x < total * 0.25);
          if (a.length) sum += Math.min(...a);
        }
        if (sum > 0 && sum <= total * 0.22) vat = Math.round(sum * 100) / 100;
      }
      if (vat) score += 1;
    }
    }

    // date: prefer a date on/after a "date de facturation" type label
    let date = "";
    for (let i = 0; i < lines.length && !date; i++) {
      const l = lines[i], prev = lines[i - 1] || "";
      if (DATE_BAD.test(l)) continue;
      const d = datesIn(l);
      if (d.length && (DATE_KW.test(l) || (DATE_KW.test(prev) && !DATE_BAD.test(prev)))) date = d[0];
    }
    if (!date) for (const l of lines) { if (DATE_BAD.test(l)) continue; const d = datesIn(l); if (d.length) { date = d[0]; break; } }
    if (date) score += 1;

    const whole = lines.join("\n");
    let vendor = "";
    for (const [name, re] of BRANDS) if (re.test(whole)) { vendor = name; break; }
    if (!vendor) {
      // a company name with its legal form, also inside a long footer line ("S.A. CIPAC N.V. - RPM BRUXELLES - ...")
      const segs = lines.flatMap(l => l.split(/\s[-|•·]\s/)).map(x => x.trim());
      const co = segs.find(l => /(^|\s)(nv|sa|s\.a\.|n\.v\.|bv|srl|sprl|bvba|gmbh|ltd)(\s|$|[.,])/i.test(l) && l.length < 60 && !/\b(rpm|rpr|iban|bic|tva|btw|vat)\b/i.test(l));
      // never the customer ("MR BRATU GABRIEL", "Madame …")
      const notPerson = l => !/^-+\s*page\s*\d+/i.test(l) && !/^(mr|mme|m\.|mrs|ms|monsieur|madame|mevrouw|dhr|mevr|de heer|herr|frau)\b/i.test(l);
      vendor = co ? co.replace(/(^|\s)(s\.?a\.?|n\.?v\.?|srl|sprl|bvba|bv)(?=\s|$)/gi, " ").replace(/\s+/g, " ").trim() || co
        : lines.find(l => notPerson(l) && (l.match(/[a-zà-ÿ]/gi) || []).length >= 3 && l.length < 40) || "";
    }
    if (vendor) score += 1;

    // invoice / ticket number: after its label, on the same line or the next one
    let invoice = "";
    const INV = /(num(é|e)ro de (la )?facture|facture n(°|o|r)\.?|n(°|o)\.? (de )?facture|factuurnummer|factuur ?(nr|nummer)\.?|invoice (no|number|nr|#)\.?|rechnungs?(nummer|[- ]nr\.?)|(ticket|bon|kassabon|document|doc) ?(nr|n°|no)\.?)\s*[:#.]?\s*(.*)$/i;
    const TOKEN = /^([A-Z0-9][A-Z0-9\-\/.]{2,30})/i;
    for (let i = 0; i < lines.length && !invoice; i++) {
      const m = lines[i].match(INV);
      if (!m) continue;
      for (const cand of [m[m.length - 1], lines[i + 1] || ""]) {
        const t = (cand.trim().match(TOKEN) || [])[1];
        if (t && /\d/.test(t) && !datesIn(t).length) { invoice = t.replace(/[.\-\/]+$/, ""); break; }
      }
    }

    // a column table: "Facture  n° de Client  Date" with the values on the next line ("5042775  444145  25/02/2026")
    if (!invoice) for (let i = 0; i + 1 < lines.length && !invoice; i++) {
      if (!/^(facture|factuur|invoice|rechnung)\b/i.test(lines[i])) continue;
      for (const nx of [lines[i + 1], lines[i + 2] || ""]) { const t = (nx.match(/^([A-Z]{0,4}\d[\dA-Z\-\/]{2,20})\b/i) || [])[1]; if (t && !datesIn(t).length) { invoice = t; break; } }
    }

    let category = "office", catHit = false;
    for (const [id, re] of CATS) if (re.test(vendor + "\n" + whole)) { category = id; catHit = true; break; }
    if (catHit) score += 1;

    return {
      vendor, date, total: Math.round(total * 100) / 100, vat, invoice_number: invoice,
      description: DESC[category] || "", category,
      confidence: score >= 5 ? "medium" : "low"
    };
  }

  function classify(text) {
    text = text || "";
    for (const [id, re] of CATS) if (re.test(text)) return id;
    // a till ticket with both 12% (food) and 21% (drinks) VAT is almost always a restaurant in Belgium
    if (/\b12(?:[.,]0+)? ?%/.test(text) && /\b21(?:[.,]0+)? ?%/.test(text)) return "resto";
    return "";
  }
  const api = { parse, amounts, datesIn, classify };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AcParse = api;
})(typeof window !== "undefined" ? window : globalThis);
