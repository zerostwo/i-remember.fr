(function () {
  "use strict";
  const documentId = document.currentScript?.dataset.document;
  if (!documentId || !window.crypto?.randomUUID) return;
  const storageKey = "songqi:traffic-session";
  const idle = 30 * 60 * 1000;
  const navigation = performance.getEntriesByType("navigation")[0];
  const start = navigation?.responseStart || performance.now();
  let visit, visibleSince, session, pending, searching = false;
  function loadSession() {
    try { session = JSON.parse(sessionStorage.getItem(storageKey)); }
    catch { /* A storage restriction limits tracking to this document. */ }
  }
  loadSession();

  function touch() {
    session.last = Date.now();
    try { sessionStorage.setItem(storageKey, JSON.stringify(session)); } catch {}
  }
  function expired() {
    return !session || typeof session.id !== "string" || !(Date.now() - session.last < idle);
  }
  function flush() {
    if (!visit) return;
    const now = performance.now();
    if (visibleSince != null) {
      visit.visibleMs += Math.max(0, now - visibleSince);
      visibleSince = now;
      touch();
    }
    const body = JSON.stringify({ ...visit, visibleMs: Math.round(visit.visibleMs) });
    fetch("/api/v1/traffic/visit", {
      method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body,
    }).catch(() => {});
  }
  function begin(path, action) {
    if (visit) flush();
    if (expired()) session = { id: crypto.randomUUID() };
    touch();
    const now = performance.now();
    visit = {
      id: crypto.randomUUID(), sessionId: session.id, documentId, path, action,
      offset: Math.max(0, Math.round(now - start)), visibleMs: 0,
    };
    visibleSince = document.hidden ? null : now;
    // The page request is persisted in a short server-side batch.
    const current = visit;
    setTimeout(() => { if (current === visit && visibleSince != null) flush(); }, 450);
  }
  function pause() {
    if (visibleSince == null) return;
    flush();
    visibleSince = null;
  }
  function resume() {
    if (document.hidden || visibleSince != null) return;
    if (expired()) {
      const path = visit.path;
      visit = null;
      begin(path, "resume");
    } else {
      visibleSince = performance.now();
      touch();
    }
  }
  const path = location.pathname.replace(/\/$/, "") || "/";
  const lastLink = (() => {
    try {
      const link = JSON.parse(sessionStorage.getItem("songqi:traffic-link"));
      sessionStorage.removeItem("songqi:traffic-link");
      return link?.path === path && Date.now() - link.at < 30000 ? link.action : null;
    } catch { return null; }
  })();
  begin(path, navigation?.type === "reload" ? "reload" :
    navigation?.type === "back_forward" ? "history" : lastLink || "entry");
  setInterval(() => { if (visibleSince != null) flush(); }, 15000);
  document.addEventListener("visibilitychange", () => document.hidden ? pause() : resume());
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    loadSession();
    const restored = visit.path;
    visit = null;
    begin(restored, "history");
  });
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.origin !== location.origin || link.target === "_blank" || event.metaKey || event.ctrlKey) return;
    const action = link.closest(".revival-search-feedback") ? "search" : "link";
    try {
      sessionStorage.setItem("songqi:traffic-link", JSON.stringify({ path: link.pathname, at: Date.now(), action }));
    } catch {}
  }, true);
  window.addEventListener("popstate", () => {
    const next = location.pathname.replace(/\/$/, "") || "/";
    if (visit.path !== next) begin(next, "history");
  });
  window.SongqiVisits = {
    search(active) { searching = active; },
    next(action) { pending = action; },
    memory(id, action) {
      const next = "/memory/" + id;
      if (visit.path !== next) begin(next, action || pending || (searching ? "search" : "galaxy"));
      pending = null;
      return visit.id;
    },
    home(action) {
      if (visit.path.startsWith("/memory/")) begin("/", action || "close");
    },
  };
})();
