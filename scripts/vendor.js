// Copies the PDF reader and the offline OCR engine + language data into www/vendor,
// so the app works without internet. Run automatically by the build scripts.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const nm = p => path.join(root, "node_modules", p);
const out = p => path.join(root, "www", "vendor", p);

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

copy(nm("pdfjs-dist/build/pdf.min.js"), out("pdf.min.js"));
copy(nm("pdfjs-dist/build/pdf.worker.min.js"), out("pdf.worker.min.js"));

// makes the quote and invoice PDFs, with a font that has every accent
copy(nm("jspdf/dist/jspdf.umd.min.js"), out("jspdf.umd.min.js"));
copy(nm("@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf"), out("inter-400.ttf"));
copy(nm("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"), out("inter-700.ttf"));

copy(nm("tesseract.js/dist/tesseract.min.js"), out("tesseract/tesseract.min.js"));
copy(nm("tesseract.js/dist/worker.min.js"), out("tesseract/worker.min.js"));

const core = nm("tesseract.js-core");
for (const f of fs.readdirSync(core)) {
  if (/^tesseract-core(-simd|-relaxedsimd)?-lstm\.(js|wasm|wasm\.js)$/.test(f)) copy(path.join(core, f), out("tesseract-core/" + f));
}

// small "best_int" models: French, Dutch, English. Stored unzipped, because the
// Android build silently unzips and renames .gz files inside the app.
const zlib = require("zlib");
for (const lang of ["fra", "nld", "eng"]) {
  const gz = fs.readFileSync(nm(`@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`));
  fs.mkdirSync(out("tessdata"), { recursive: true });
  fs.writeFileSync(out(`tessdata/${lang}.traineddata`), zlib.gunzipSync(gz));
}
// version.js: lets the app know its own version (used by the updater)
const pkg = require(path.join(root, "package.json"));
fs.writeFileSync(path.join(root, "www", "version.js"),
  `window.APP_VERSION=${JSON.stringify(pkg.version)};window.NATIVE_LEVEL=${Number(pkg.nativeLevel) || 1};\n`);
console.log("vendor files copied to www/vendor, version " + pkg.version);
