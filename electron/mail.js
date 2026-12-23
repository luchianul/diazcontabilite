// Gmail import for the Windows app: looks for e-invoice emails (efact / Peppol) over IMAP
// and hands their XML attachments to the window, which adds them to Income or Expenses.
// The app password is encrypted with the operating system (safeStorage) and stays on this PC.
const { app, safeStorage } = require("electron");
const fs = require("fs");
const path = require("path");

const FILE = () => path.join(app.getPath("userData"), "mail.json");
const DEFAULTS = { user: "", passEnc: "", from: "efact.be", since: `${new Date().getFullYear()}-01-01`, auto: true, lastUid: 0, uidValidity: "", box: "", lastRun: "", lastNew: 0, lastError: "" };

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(FILE(), "utf8")) }; } catch (e) { return { ...DEFAULTS }; }
}
function store(c) { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(c, null, 1)); }
const pub = c => ({ user: c.user, hasPass: !!c.passEnc, from: c.from, since: c.since, auto: c.auto, lastRun: c.lastRun, lastNew: c.lastNew, lastError: c.lastError });

/* "efact.be, vivaqua.be; totalenergies.be" -> ["efact.be","vivaqua.be","totalenergies.be"] */
const senders = s => String(s || "").split(/[\s,;]+/).map(x => x.trim().replace(/^@/, "")).filter(Boolean);

function setConfig(v) {
  const c = load();
  const userChanged = v.user !== undefined && v.user.trim() !== c.user;
  if (v.user !== undefined) c.user = v.user.trim();
  if (v.from !== undefined) {
    const f = senders(v.from).join(", ") || "efact.be";
    if (f !== c.from) { c.from = f; c.lastUid = 0; } // a new sender: look again from the start date (duplicates are skipped)
  }
  if (v.auto !== undefined) c.auto = !!v.auto;
  if (v.since !== undefined && v.since !== c.since) { c.since = v.since; c.lastUid = 0; }
  if (v.pass) {
    const p = String(v.pass).replace(/\s+/g, "");
    c.passEnc = safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(p).toString("base64") : "plain:" + Buffer.from(p).toString("base64");
  }
  if (userChanged) { c.lastUid = 0; c.uidValidity = ""; }
  store(c);
  return pub(c);
}
function password(c) {
  if (!c.passEnc) return "";
  if (c.passEnc.startsWith("plain:")) return Buffer.from(c.passEnc.slice(6), "base64").toString();
  return safeStorage.decryptString(Buffer.from(c.passEnc, "base64"));
}

/* Returns { items:[{uid, subject, date, name, xml}], maxUid } for new emails since the last check. */
async function fetchNew() {
  const c = load();
  if (!c.user || !c.passEnc) throw Object.assign(new Error("not configured"), { code: "config" });
  const { ImapFlow } = require("imapflow");
  const { simpleParser } = require("mailparser");
  const client = new ImapFlow({ host: process.env.DIAZ_IMAP_HOST || "imap.gmail.com", port: +(process.env.DIAZ_IMAP_PORT || 993), secure: !process.env.DIAZ_IMAP_PORT, auth: { user: c.user, pass: password(c) }, logger: false, socketTimeout: 60000 });
  try { await client.connect(); }
  catch (e) { throw Object.assign(new Error(e.responseText || e.message), { code: e.authenticationFailed ? "auth" : "net" }); }
  const items = [];
  let maxUid = 0, box = "INBOX", validity = "";
  try {
    // "All Mail" also holds archived and labelled emails; its name depends on the Gmail language
    try { const all = (await client.list()).find(b => b.specialUse === "\\All"); if (all) box = all.path; } catch (e) {}
    const lock = await client.getMailboxLock(box);
    try {
      validity = String(client.mailbox.uidValidity || "");
      const last = validity && validity === c.uidValidity && box === c.box ? c.lastUid : 0;
      const list = senders(c.from).length ? senders(c.from) : ["efact.be"];
      const crit = list.length === 1 ? { from: list[0] } : { or: list.map(f => ({ from: f })) };
      if (c.since) crit.since = new Date(c.since + "T00:00:00");
      const uids = ((await client.search(crit, { uid: true })) || []).filter(u => u > last).sort((a, b) => a - b);
      maxUid = last;
      for (const uid of uids.slice(0, 300)) {
        const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
        if (!msg || !msg.source) continue;
        const mail = await simpleParser(msg.source);
        const fromV = mail.from && mail.from.value && mail.from.value[0] || {};
        const head = { uid, subject: mail.subject || "", date: mail.date ? mail.date.toISOString() : "", text: String(mail.text || "").slice(0, 1500), fromName: fromV.name || "", fromAddr: fromV.address || "" };
        const atts = (mail.attachments || []).filter(a => a.content);
        const xmls = atts.filter(a => /\.xml$/i.test(a.filename || "") || /\/xml$/i.test(a.contentType || ""));
        const pdfs = atts.filter(a => /\.pdf$/i.test(a.filename || "") || /\/pdf$/i.test(a.contentType || ""));
        if (xmls.length) for (const a of xmls) items.push({ ...head, name: a.filename || "invoice.xml", xml: a.content.toString("utf8") });
        else if (pdfs.length) items.push({ ...head, name: pdfs[0].filename || "invoice.pdf", pdf: pdfs[0].content.toString("base64") });
        else items.push({ ...head, none: true, text: String(mail.text || "").slice(0, 20000), html: String(mail.html || "").slice(0, 200000) });
        maxUid = Math.max(maxUid, uid);
      }
    } finally { lock.release(); }
  } finally { try { await client.logout(); } catch (e) {} }
  return { items, maxUid, box, validity };
}

/* Called after the window has saved the invoices, so nothing is skipped if something fails. */
function ack({ maxUid, box, validity, added }) {
  const c = load();
  if (maxUid) { c.lastUid = maxUid; c.box = box; c.uidValidity = validity; }
  c.lastRun = new Date().toISOString(); c.lastNew = added || 0; c.lastError = "";
  store(c);
  return pub(c);
}
function fail(code, message) {
  const c = load(); c.lastRun = new Date().toISOString(); c.lastError = code === "auth" ? "auth" : message; store(c); return pub(c);
}

function reset() { const c = load(); c.lastUid = 0; store(c); return pub(c); }

module.exports = { senders, reset, getConfig: () => pub(load()), setConfig, fetchNew, ack, fail, isAuto: () => { const c = load(); return c.auto && c.user && c.passEnc; } };
