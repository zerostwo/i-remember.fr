import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const source = await readFile(new URL("../public/js/traffic-visit.js", import.meta.url), "utf8");
const listeners = {};
const addEventListener = (event, callback) => {
  listeners[event] = callback;
};
const storage = new Map(),
  reports = new Map();
let now = 100;
const location = { pathname: "/" };
const crypto = { randomUUID };
const window = { crypto, addEventListener };
const document = {
  addEventListener,
  currentScript: { dataset: { document: randomUUID() } },
  hidden: false,
};
runInNewContext(source, {
  window,
  document,
  location,
  crypto,
  performance: { now: () => now, getEntriesByType: () => [] },
  Date: { now: () => now },
  sessionStorage: {
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  },
  setTimeout() {},
  setInterval() {},
  async fetch(url, { body }) {
    assert.equal(url, "/api/v1/traffic/visit");
    const report = JSON.parse(body);
    reports.set(report.id, report);
  },
});
const tracker = window.SongqiVisits;
const hide = (hidden) => {
  document.hidden = hidden;
  listeners.visibilitychange();
};
now += 1800;
const id = tracker.memory("OceanStory");
now += 1100;
hide(true);
now += 90000;
hide(false);
assert.equal(tracker.memory("OceanStory"), id);
now += 2200;
tracker.home();
now += 1200;
tracker.search(true);
tracker.memory("HillStory");
now += 1700;
location.pathname = "/";
listeners.popstate();
tracker.home();
now += 300;
hide(true);
const steps = [...reports.values()];
assert.deepEqual(
  steps.map((r) => [r.path, r.action, r.visibleMs]),
  [
    ["/", "entry", 1800],
    ["/memory/OceanStory", "galaxy", 3300],
    ["/", "close", 1200],
    ["/memory/HillStory", "search", 1700],
    ["/", "history", 300],
  ],
);
assert.equal(new Set(steps.map((r) => r.sessionId)).size, 1);
now += 30 * 60 * 1000;
hide(false);
now += 500;
listeners.pagehide();
const last = [...reports.values()].at(-1);
assert.notEqual(last.sessionId, steps[0].sessionId);
assert.equal(last.action, "resume");
assert.equal(last.visibleMs, 500);
listeners.pageshow({ persisted: true });
now += 600;
listeners.pagehide();
const restored = [...reports.values()].at(-1);
assert.equal(restored.action, "history");
assert.equal(restored.sessionId, last.sessionId);
assert.equal(restored.visibleMs, 600);
console.log("Visible time, navigation, background pauses and session expiry passed.");
