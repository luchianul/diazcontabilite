// Wi-Fi sync, PC side: a small web server on the home network that the phone app talks to.
// A phone must first pair with the 6-digit code shown on the PC; after that it uses a secret token.
const { app } = require("electron");
const http = require("http");
const os = require("os");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = 48124;
const FILE = () => path.join(app.getPath("userData"), "sync.json");
const newCode = () => String(crypto.randomInt(0, 1e6)).padStart(6, "0");

function load() {
  let c = {};
  try { c = JSON.parse(fs.readFileSync(FILE(), "utf8")); } catch (e) {}
  if (!c.id) c.id = crypto.randomBytes(8).toString("hex");
  if (!c.code) c.code = newCode();
  if (!Array.isArray(c.devices)) c.devices = [];
  return c;
}
function store(c) { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(c, null, 1)); }

function addresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
    if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")) out.push(a.address);
  }
  // home networks first
  return out.sort((a, b) => (/^192\.168\./.test(b) ? 1 : 0) - (/^192\.168\./.test(a) ? 1 : 0));
}

let server = null, askWindow = null, onChange = () => {};
const fails = { n: 0, until: 0 };

function readBody(req, max = 20e6) {
  return new Promise((res, rej) => {
    let size = 0; const parts = [];
    req.on("data", d => { size += d.length; if (size > max) { rej(new Error("too big")); req.destroy(); } else parts.push(d); });
    req.on("end", () => { try { res(parts.length ? JSON.parse(Buffer.concat(parts).toString("utf8")) : {}); } catch (e) { rej(e); } });
    req.on("error", rej);
  });
}
function send(res, code, obj) {
  res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(obj));
}

function start(opts) {
  askWindow = opts.merge; onChange = opts.onChange || onChange;
  if (server) return;
  server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://x");
      const c = load();
      if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization,content-type" }); return res.end(); }
      if (url.pathname === "/diazcomptabilite/hello") return send(res, 200, { app: "diazcomptabilite", id: c.id, host: os.hostname() });
      if (url.pathname === "/diazcomptabilite/pair" && req.method === "POST") {
        if (Date.now() < fails.until) return send(res, 429, { error: "wait" });
        const b = await readBody(req, 1e4);
        if (String(b.code || "") !== c.code) {
          if (++fails.n >= 5) { fails.until = Date.now() + 10 * 60e3; fails.n = 0; }
          return send(res, 403, { error: "code" });
        }
        fails.n = 0;
        const token = crypto.randomBytes(24).toString("hex");
        c.devices.push({ token, name: String(b.name || "Phone").slice(0, 40), added: new Date().toISOString(), last: "" });
        c.code = newCode(); store(c); onChange();
        return send(res, 200, { token, id: c.id, host: os.hostname() });
      }
      // invoice files (PDF, photo, e-invoice): the phone fetches the PC's and sends its own
      if ((url.pathname === "/diazcomptabilite/doc/get" || url.pathname === "/diazcomptabilite/doc/put") && req.method === "POST") {
        const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
        if (!c.devices.find(d => token && d.token === token)) return send(res, 401, { error: "pair" });
        const body = await readBody(req, 40e6);
        const op = url.pathname.endsWith("get") ? "docGet" : "docPut";
        const r = await askWindow({ __op: op, id: body.id, doc: body.doc });
        return send(res, 200, { doc: r || null });
      }
      if (url.pathname === "/diazcomptabilite/sync" && req.method === "POST") {
        const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
        const dev = c.devices.find(d => token && d.token === token);
        if (!dev) return send(res, 401, { error: "pair" });
        const body = await readBody(req);
        const merged = await askWindow(body.state || {});
        dev.last = new Date().toISOString(); store(c); onChange();
        return send(res, 200, { state: merged, id: c.id, host: os.hostname() });
      }
      send(res, 404, { error: "not found" });
    } catch (e) { send(res, 500, { error: String(e.message || e) }); }
  });
  server.on("error", () => { server = null; });
  server.listen(PORT, "0.0.0.0");
}

function info() {
  const c = load(); store(c);
  return { code: c.code, port: PORT, ips: addresses(), host: os.hostname(), devices: c.devices.map(d => ({ name: d.name, last: d.last })) , running: !!server };
}
function forget() { const c = load(); c.devices = []; c.code = newCode(); store(c); return info(); }

module.exports = { start, info, forget, PORT };
