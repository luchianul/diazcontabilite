// Network drive (NAS) folder, PC side: one shared data file that every device merges with,
// plus a dated backup once a day (the last 30 are kept).
const fs = require("fs");
const path = require("path");

const DATA = "diazcomptabilite-data.json";

function read(dir) {
  const f = path.join(dir, DATA);
  if (!fs.existsSync(dir)) throw new Error("folder not found: " + dir);
  if (!fs.existsSync(f)) return null;
  return fs.readFileSync(f, "utf8");
}

function write(dir, text) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, DATA), tmp = f + ".tmp";
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, f);          // replace in one step, so a half-written file is never read
  return true;
}

function backup(dir, text) {
  const b = path.join(dir, "backups");
  fs.mkdirSync(b, { recursive: true });
  const day = new Date().toLocaleDateString("sv-SE");
  const f = path.join(b, `diazcomptabilite-backup-${day}.json`);
  if (!fs.existsSync(f)) fs.writeFileSync(f, text);
  const old = fs.readdirSync(b).filter(n => /^diazcomptabilite-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
  for (const n of old.slice(0, Math.max(0, old.length - 30))) fs.unlinkSync(path.join(b, n));
  return f;
}

module.exports = { read, write, backup };
