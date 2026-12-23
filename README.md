# Diaz Comptabilité

Scan a bill (photo or PDF) and see what you can deduct as a self-employed person (indépendant / zelfstandige) in Belgium: deductible cost, VAT you get back and an estimate of the tax saving. Keeps a list of your expenses with CSV export.

## Download

Go to **Releases** and take:

- **Windows:** `DiazComptabilite-Setup-x.y.z.exe` (installer) or `DiazComptabilite-Portable-x.y.z.exe` (no install). Windows may warn that the app is unknown because it is not signed: choose *More info → Run anyway*.
- **Android:** `DiazComptabilite-x.y.z.apk`. Open it on the phone and allow installing apps from this source once.

## Automatic updates

- **Windows (installed with Setup):** the app checks GitHub every 30 minutes, downloads a new version by itself and asks to restart (or installs it when you close the app).
- **Android:** the app part updates itself from the release (`diazcomptabilite-web-*.zip`), used the next time the app opens. Only when the Android shell changes (`nativeLevel` in package.json) the app shows a button to download the new APK.
- **Portable exe:** shows a banner with a link to the new installer.

## Quotes, invoices, job sites, planning

Clients, quotes (French or Dutch PDF), deposit / progress / final invoices, credit notes, a price list, purchases and hours per job site with its profit, and a week planning. An issued invoice goes into Income by itself. For business clients the app also saves the e-invoice (Peppol BIS Billing 3.0 XML); it does not send it: use a Peppol service for that. Code: `www/bizcalc.js` (sums, e-invoice), `www/bizpdf.js` (PDF), `www/biz.js` (screens).

## Reading bills

- **With an Anthropic API key** (Settings → *Bill reading settings*): the bill is read by Claude. Best quality, also for photos of crumpled receipts. Costs usually less than €0.01 per bill, billed by Anthropic to your key. The key stays on the device.
- **Without a key / offline:** the app reads PDF text directly, or uses on-device OCR (French, Dutch, English) for photos. Free, but check the amounts and category.

PDFs with advertising pages before the bill are handled: the app looks for the page with the totals.

## Rules applied (income year 2026)

| Category | Income tax | VAT back |
|---|---|---|
| Office, software, IT, training, fees, transport, hotel | 100% | 100% |
| Phone & internet | 100% × professional use | × professional use |
| Restaurant (business meal) | 69% | 0% |
| Reception, client events | 50% | 0% |
| Business gifts | 50% | only if ≤ €50 excl. VAT |
| Car costs | depends on the car (100% EV ordered ≤ 2026, 50% fossil ordered Jul 2023–2025, 0% fossil ordered from 2026) | max 50% |
| Private | 0% | 0% |

This is a helper, not tax advice.

## Building

Every push to `main` builds the Windows exe and Android apk in GitHub Actions and publishes them as the Release for the version in `package.json` (raise `version` there for a new release). The workflow file is `.github/workflows/build.yml`.

Local: `npm ci`, then `npm start` (desktop), `npm run build:win`, or `npm run build:android` followed by an Android Studio / Gradle build. Tests: `npm test`.
