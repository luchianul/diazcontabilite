// Windows / desktop shell: shows www/ in a window, served from app:// so that
// workers, fetch and the clipboard behave like on a normal secure web page.
// Installed copies update themselves from the GitHub releases (electron-updater).
const { app, BrowserWindow, protocol, net, shell, ipcMain } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

const WWW = path.join(__dirname, "..", "www");
const portable = !!process.env.PORTABLE_EXECUTABLE_DIR;
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 380,
    title: "Diaz Comptabilité",
    autoHideMenuBar: true,
    show: false,
    backgroundColor: "#e6eaf2",
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, "preload.js") }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  // opens filling the whole screen (maximized); F11 switches to true full screen and back
  win.once("ready-to-show", () => { win.maximize(); win.show(); });
  win.webContents.on("before-input-event", (e, input) => {
    if (input.type === "keyDown" && input.key === "F11") { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.loadURL("app://local/index.html");
}

/* ---------- updates ---------- */
const send = s => { if (win && !win.isDestroyed()) win.webContents.send("upd:status", s); };
let updater = null;
function setupUpdates() {
  if (portable || !app.isPackaged) return;
  const { autoUpdater } = require("electron-updater");
  updater = autoUpdater;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;   // also installs when you simply close the app
  autoUpdater.on("update-available", i => send({ state: "available", version: i.version }));
  autoUpdater.on("update-not-available", () => send({ state: "none" }));
  autoUpdater.on("download-progress", p => send({ state: "progress", percent: Math.round(p.percent) }));
  autoUpdater.on("update-downloaded", i => send({ state: "downloaded", version: i.version }));
  autoUpdater.on("error", e => send({ state: "error", message: String(e && e.message || e) }));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 5000);
  setInterval(check, 30 * 60 * 1000);
}
/* ---------- invoices from Gmail ---------- */
const mail = require("./mail");
let mailBusy = false;
async function mailSync(manual) {
  if (mailBusy || !win || win.isDestroyed()) return;
  if (!manual && !mail.isAuto()) return;
  mailBusy = true;
  win.webContents.send("mail:status", { state: "busy" });
  try {
    const r = await mail.fetchNew();
    win.webContents.send("mail:items", r);   // the window saves them, then calls mail:ack
  } catch (e) {
    const cfg = mail.fail(e.code, e.message);
    win.webContents.send("mail:status", { state: "error", code: e.code || "net", message: String(e.message || e), cfg });
  } finally { mailBusy = false; }
}
ipcMain.handle("mail:get", () => mail.getConfig());
ipcMain.handle("mail:set", (_e, v) => mail.setConfig(v || {}));
ipcMain.handle("mail:ack", (_e, v) => mail.ack(v || {}));
ipcMain.on("mail:sync", () => mailSync(true));
ipcMain.on("mail:rescan", () => { mail.reset(); mailSync(true); });

/* ---------- Wi-Fi sync with the phone ---------- */
const sync = require("./sync");
const pending = new Map();
let seq = 0;
function mergeInWindow(remote) {
  return new Promise((resolve, reject) => {
    if (!win || win.isDestroyed()) return reject(new Error("window closed"));
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error("timeout")); }, 20000);
    pending.set(id, v => { clearTimeout(timer); resolve(v); });
    win.webContents.send("sync:merge", { id, remote });
  });
}
ipcMain.on("sync:merged", (_e, { id, state }) => { const f = pending.get(id); if (f) { pending.delete(id); f(state); } });
ipcMain.handle("sync:info", () => sync.info());
ipcMain.handle("sync:forget", () => sync.forget());

/* ---------- network drive (NAS) folder ---------- */
const nas = require("./nas");
const { dialog } = require("electron");
const wrap = f => async (_e, v) => { try { return { ok: true, v: await f(v || {}) }; } catch (e) { return { ok: false, error: String(e.message || e) }; } };
ipcMain.handle("nas:read", wrap(v => nas.read(v.dir)));
ipcMain.handle("nas:write", wrap(v => nas.write(v.dir, v.text)));
ipcMain.handle("nas:backup", wrap(v => nas.backup(v.dir, v.text)));
// the step-by-step guide for email invoices, in the app's language: saved to Downloads and opened
ipcMain.handle("guide:open", async (e, lang, name) => {
  const fs = require("fs"), path = require("path");
  const l = ["ro", "en", "fr", "nl"].includes(lang) ? lang : "en";
  const src = path.join(__dirname, "..", "www", "guides", `mail-${l}.pdf`);
  const safe = String(name || "Diaz Comptabilité - email").replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "Diaz Comptabilité - email";
  const dst = path.join(app.getPath("downloads"), `${safe}.pdf`);
  fs.writeFileSync(dst, fs.readFileSync(src));
  const err = await shell.openPath(dst);
  if (err) shell.showItemInFolder(dst);
  return dst;
});
ipcMain.handle("nas:pick", async () => { const r = await dialog.showOpenDialog(win, { properties: ["openDirectory", "createDirectory"] }); return r.canceled ? "" : r.filePaths[0]; });

ipcMain.on("upd:check", () => { if (updater) updater.checkForUpdates().catch(() => {}); else send({ state: "none" }); });
ipcMain.on("upd:install", () => { if (updater) updater.quitAndInstall(false, true); });

app.whenReady().then(() => {
  protocol.handle("app", req => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(WWW, decodeURIComponent(pathname)));
    if (!file.startsWith(WWW)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  setupUpdates();
  sync.start({ merge: mergeInWindow, onChange: () => { if (win && !win.isDestroyed()) win.webContents.send("sync:changed"); } });
  setTimeout(() => mailSync(false), 15000);
  setInterval(() => mailSync(false), 10 * 60 * 1000);
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
