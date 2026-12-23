/* Automatic updates.
   Windows (installed): electron-updater downloads the new version; one click restarts into it.
   Windows portable: a banner links to the new installer.
   Android: the app part (screens, rules) updates itself from the GitHub release ("live update");
   only when the Android shell itself changed (n-level) a banner offers the new APK. */
/* full-screen notice while the new version installs, so the app does not just vanish */
function installing(v, pc) {
  if (document.getElementById("instOv")) return;
  const o = document.createElement("div"); o.id = "instOv";
  o.innerHTML = `<div class="instBox"><div class="instSpin"></div><b>${t("uInstT", { v })}</b><p>${t(pc ? "uInstPc" : "uInstPh")}</p><div class="instBar"><i></i></div></div>`;
  document.body.appendChild(o);
}

(async () => {
  const UI = window.AcUI, REPO = "luchianul/diazcontabilite", V = window.APP_VERSION || "0.0.0";
  const newer = (a, b) => {
    a = String(a).split(".").map(Number); b = String(b).split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
    return false;
  };
  const openLink = url => { const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); };
  async function latest() {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: "no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const rel = await r.json();
    return { ver: String(rel.tag_name || "").replace(/^v/, ""), assets: rel.assets || [] };
  }
  const find = (assets, re) => assets.find(a => re.test(a.name));

  /* ----- Windows / desktop ----- */
  const D = window.acDesktop;
  if (D && !D.portable) {
    D.onStatus(s => {
      if (s.state === "downloaded") UI.banner(t("uReady", { v: s.version }), t("uRestartUpd"), () => { installing(s.version, true); setTimeout(() => D.install(), 1800); });
      else if (s.state === "available") UI.info(t("uDl", { v: s.version }));
      else if (s.state === "progress") UI.info(t("uProg", { p: s.percent }));
      else if (s.state === "none") UI.info(t("uLatest", { v: V }));
      else if (s.state === "error") UI.info(t("uErr"));
    });
    UI.onCheck(() => { UI.info(t("uChecking")); D.check(); });
    return;
  }

  /* ----- Android ----- */
  const cap = window.Capacitor;
  const U = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.CapacitorUpdater;
  if (U) { try { await U.notifyAppReady(); } catch (e) {} }
  let busy = false;

  async function check(manual) {
    if (busy) return; busy = true;
    try {
      if (manual) UI.info(t("uChecking"));
      const { ver, assets } = await latest();
      if (!newer(ver, V)) { if (manual) UI.info(t("uLatest", { v: V })); return; }

      if (D && D.portable) {           // portable exe: point to the installer
        const exe = find(assets, /Setup.*\.exe$/);
        if (exe) UI.banner(t("uAvail", { v: ver }), t("uDownload"), () => openLink(exe.browser_download_url));
        return;
      }
      if (!U) { if (manual) UI.info(t("uAvailGh", { v: ver })); return; }

      const web = find(assets, /^diazcomptabilite-web-.*-n\d+\.zip$/);
      const need = web ? +web.name.match(/-n(\d+)\.zip$/)[1] : Infinity;
      let have = 1;
      try { const b = await U.getBuiltinVersion(); const m = String(b.version || "").match(/-n(\d+)$/); if (m) have = +m[1]; } catch (e) {}
      if (need > have) {
        const apk = find(assets, /\.apk$/);
        if (apk) UI.banner(t("uNeedApk", { v: ver }), t("uDlUpd"), () => openLink(apk.browser_download_url));
        return;
      }
      UI.info(t("uDl", { v: ver }));
      // reuse a copy already downloaded; a broken one is deleted first (otherwise the same version can't be downloaded again)
      // the updater only accepts a download whose SHA-256 it can check; GitHub lists it with each release file
      const sum = String(web.digest || "").replace(/^sha256:/, "");
      if (!sum) throw new Error("no checksum for " + web.name);
      let bundle = null;
      try {
        const { bundles } = await U.list();
        for (const b of bundles || []) {
          if (b.version !== ver) continue;
          if (b.status === "success" || b.status === "pending") bundle = b;
          else { try { await U.delete({ id: b.id }); } catch (e) {} }
        }
        // tidy up: old versions that are neither in use nor queued
        const cur = (await U.current()).bundle || {};
        for (const b of bundles || []) if (b.version !== ver && b.id !== cur.id && b.id !== "builtin" && newer(V, b.version)) { try { await U.delete({ id: b.id }); } catch (e) {} }
      } catch (e) {}
      if (!bundle) {
        try { bundle = await U.download({ url: web.browser_download_url, version: ver, checksum: sum }); }
        catch (e) {                         // one more try, after removing any half-finished copy
          try { const { bundles } = await U.list(); for (const b of bundles || []) if (b.version === ver) await U.delete({ id: b.id }); } catch (x) {}
          bundle = await U.download({ url: web.browser_download_url, version: ver, checksum: sum });
        }
      }
      await U.next({ id: bundle.id });     // used automatically at the next start
      UI.info(t("uNext", { v: ver }));
      UI.banner(t("uReady", { v: ver }), t("uRestart"), () => { installing(ver, false); setTimeout(() => U.set({ id: bundle.id }), 900); });
    } catch (e) {
      const m = String(e && e.message || e || "");
      if (manual || U) UI.info(navigator.onLine === false ? t("uOffline") : t("uFail", { e: m.slice(0, 140) }));
    } finally { busy = false; }
  }
  UI.onCheck(() => check(true));
  if (U || (D && D.portable)) { check(false); setInterval(() => check(false), 30 * 60 * 1000); }
  else UI.info(t("uWeb"));
})();
