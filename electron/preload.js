// Bridge between the window and the updater in main.js.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("acDesktop", {
  portable: !!process.env.PORTABLE_EXECUTABLE_DIR,
  check: () => ipcRenderer.send("upd:check"),
  install: () => ipcRenderer.send("upd:install"),
  onStatus: cb => ipcRenderer.on("upd:status", (_e, s) => cb(s)),
  nas: {
    read: dir => ipcRenderer.invoke("nas:read", { dir }),
    write: (dir, text) => ipcRenderer.invoke("nas:write", { dir, text }),
    backup: (dir, text) => ipcRenderer.invoke("nas:backup", { dir, text }),
    pick: () => ipcRenderer.invoke("nas:pick")
  },
  guide: {
    open: (lang, name) => ipcRenderer.invoke("guide:open", lang, name)
  },
  sync: {
    info: () => ipcRenderer.invoke("sync:info"),
    forget: () => ipcRenderer.invoke("sync:forget"),
    onMerge: cb => ipcRenderer.on("sync:merge", async (_e, { id, remote }) => { const state = await cb(remote); ipcRenderer.send("sync:merged", { id, state }); }),
    onChanged: cb => ipcRenderer.on("sync:changed", () => cb())
  },
  mail: {
    get: () => ipcRenderer.invoke("mail:get"),
    set: v => ipcRenderer.invoke("mail:set", v),
    ack: v => ipcRenderer.invoke("mail:ack", v),
    sync: () => ipcRenderer.send("mail:sync"),
    rescan: () => ipcRenderer.send("mail:rescan"),
    onItems: cb => ipcRenderer.on("mail:items", (_e, r) => cb(r)),
    onStatus: cb => ipcRenderer.on("mail:status", (_e, s) => cb(s))
  }
});
