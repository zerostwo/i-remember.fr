import "./check-traffic-visit.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { getPrismaClient } from "../packages/database/dist/index.js";
import { loginUser } from "../apps/api/dist/auth.js";
import { createApiV1Middleware } from "../apps/api/dist/index.js";
import { trafficEvent, startTrafficRecorder } from "../apps/api/dist/traffic-recorder.js";

const url = process.env.I_REMEMBER_TEST_DATABASE_URL;
if (!url || !/(?:test|review)/i.test(new URL(url).pathname)) throw new Error("Use a test database");
process.env.DATABASE_URL = url;
process.env.API_TRUST_PROXY = "false";
process.env.AUTH_SECRET = randomUUID();
const db = getPrismaClient();
const api = createApiV1Middleware();
const server = createServer((req, res) => api(req, res, () => res.end()));
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/api/v1/traffic";
const campaign = randomUUID();
const ip = "2001:db8::12";
const ids = [];
const headers = {
  host: "site.test",
  "user-agent": "Mozilla/5.0 (iPhone) Version/17.1 Mobile Safari/604.1",
  referer: "https://chatgpt.com/secret?token=private",
  "cf-ipcountry": "US",
  "cf-region": "California",
  "cf-ipcity": "Arcadia",
};
const path = "/memory/Example?token=private&utm_campaign=" + campaign;
const sample = (url, method = "GET", status = 200, extra = {}) =>
  trafficEvent({ url, method, headers: { ...headers, ...extra } }, status, ip, true);
async function session(role) {
  const user = await db.user.create({
    data: {
      email: role.toLowerCase() + campaign + "@example.test",
      passwordHash: randomUUID(),
      role,
    },
  });
  ids.push(user.id);
  return { Authorization: "Bearer " + loginUser({}, user).token };
}

try {
  const admin = await session("ADMIN");
  const user = await session("USER");
  assert.equal((await fetch(base)).status, 401);
  assert.equal((await fetch(base, { headers: user })).status, 403);
  assert.equal((await fetch(base + "?days=99", { headers: admin })).status, 400);
  const request = { url: path, headers, method: "GET" };
  const event = trafficEvent(request, 200, ip, false);
  assert.equal(event.country, "");
  assert.equal(event.region, "");
  assert.equal(event.city, "");
  assert.equal(event.referrer, "chatgpt.com");
  assert.equal(event.category, "browser");
  assert.equal(event.browser, "Safari 17");
  assert.equal(event.device, "Mobile");
  assert.equal(JSON.stringify(event).includes("private"), false);
  for (const url of [
    "/admin/traffic",
    "/api/v1/traffic",
    "/api/v1/auth/account",
    "/api/v1/settings",
    "/readyz",
    "/img/logo.png",
  ])
    assert.equal(sample(url), undefined);
  assert.equal(
    sample("/assets/test.js", "GET", 200, {
      "user-agent": "HeadlessChrome/140",
      referer: "https://site.test/admin/traffic",
    }),
    undefined,
  );
  assert.equal(
    sample("/assets/font.woff2", "GET", 200, {
      "user-agent": "HeadlessChrome/140",
      referer: "https://site.test/assets/admin-test.css",
    }),
    undefined,
  );
  assert.equal(sample("/api/v1/memories/Example/view", "POST", 404), undefined);
  assert.equal(
    sample("/robots.txt", "GET", 200, { "user-agent": "Googlebot/2.1" }).category,
    "crawler",
  );
  assert.equal(sample("/img/photo.jpg", "GET", 200, { "user-agent": "gptbot/1.1" }).kind, "asset");
  const agent = sample(path, "GET", 200, {
    "user-agent": "Mozilla/5.0 (compatible; ChatGPT-User/1.0)",
  });
  const open = sample("/api/v1/memories/Example/view?utm_campaign=" + campaign, "POST");
  const viaGalaxy = sample("/api/v1/memories/Example/view", "POST", 200, {
    referer: "https://site.test/",
    "x-memory-entry": "from=https%3A%2F%2Fexample.org%2Fprivate&utm_source=reader",
  });
  assert.equal(viaGalaxy.referrer, "example.org");
  assert.equal(viaGalaxy.source, "reader");
  const expired = { ...agent, at: new Date(Date.now() - 31 * 86400000) };
  await db.trafficEvent.createMany({
    data: [agent, open, expired, ...Array(30).fill(sample(path, "GET", 404))],
  });
  const record = startTrafficRecorder();
  record(request, 200, ip, true);
  for (let n = 0; n < 50 && (await db.trafficEvent.count({ where: { campaign } })) < 34; n++)
    await new Promise((resolve) => setTimeout(resolve, 50));
  async function report(query = "") {
    const res = await fetch(base + "?q=" + campaign + query, { headers: admin });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    return (await res.json()).data;
  }
  const data = await report();
  assert.equal(data.events, 33);
  assert.equal((await report("&days=all")).events, 34);
  assert.equal((await report("&days=all&dimension=sources&value=chatgpt.com")).events, 34);
  assert.equal(data.ips, 1);
  assert.equal(data.pages, 2);
  assert.equal(data.opens, 1);
  assert.equal(data.ai, 1);
  assert.equal(data.rows.length, 30);
  assert.equal(data.rows[0].region, "California");
  assert.equal((await report("&page=2")).rows.length, 3);
  assert.equal((await report("&category=ai")).rows[0].agent, "ChatGPT-User");
  assert.equal((await report("&kind=open&ip=" + ip)).rows[0].path, "/memory/Example");
  assert.equal((await report("&dimension=countries&value=US")).events, 33);
  assert.equal((await report("&dimension=countries&value=CA")).events, 0);
  const bots = await report("&view=sessions&category=ai&days=all");
  assert.equal(bots.events, 2);
  assert.ok(bots.rows.every((row) => row.visibleMs === null && row.steps === 1));
  assert.equal((await report("&view=sessions&session=" + bots.rows[0].id)).rows[0].action, "page");
  const sessionId = randomUUID();
  const documentId = randomUUID();
  await db.trafficEvent.create({
    data: {
      ...sample("/?utm_campaign=" + campaign),
      documentId,
      at: new Date(Date.now() - 60000),
    },
  });
  const visits = [
    ["/", "entry", 0, 5500],
    ["/memory/Example", "galaxy", 6000, 4000],
    ["/", "close", 11000, 3000],
    ["/memory/Second", "search", 14000, 1500],
  ].map(([path, action, offset, visibleMs]) => ({
    id: randomUUID(),
    sessionId,
    documentId,
    path,
    action,
    offset,
    visibleMs,
  }));
  const post = async (visit, origin = new URL(base).origin, extra = {}) =>
    (
      await fetch(base + "/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin, ...extra },
        body: JSON.stringify(visit),
      })
    ).status;
  assert.equal(await post(visits[0], "https://other.example.test"), 403);
  assert.equal(await post({ ...visits[0], path: "/admin/traffic" }), 400);
  assert.equal(await post({ ...visits[0], path: "/?private=yes" }), 400);
  assert.equal(await post({ ...visits[1], documentId: randomUUID() }), 200);
  assert.equal((await report("&view=sessions&session=" + sessionId)).rows.length, 0);
  const browserIp = "192.0.2.50";
  await db.trafficEvent.create({
    data: { ...open, visitId: visits[1].id, ip: browserIp, city: "West Covina", referrer: "" },
  });
  // Web app metadata fetched after a proxied entry must not create a second session.
  await db.trafficEvent.create({
    data: { ...sample("/manifest.webmanifest?utm_campaign=" + campaign), ip: browserIp },
  });
  assert.equal((await report("&kind=other&ip=" + browserIp)).events, 1);
  const network = {
    "x-forwarded-traffic-ip": "192.0.2.51",
    "cf-ipcity": "Duarte",
    "cf-region": "California",
    "cf-ipcountry": "US",
  };
  // An untrusted direct API request cannot provide network metadata.
  assert.equal(await post(visits[0], undefined, network), 200);
  for (const visit of visits) assert.equal(await post(visit), 200);
  assert.equal(await post({ ...visits[1], visibleMs: 3000 }), 200);
  const detail = await report("&view=sessions&session=" + sessionId);
  assert.deepEqual(
    detail.rows.map(({ path, action, visibleMs }) => [path, action, visibleMs]),
    visits.map(({ path, action, visibleMs }) => [path, action, visibleMs]),
  );
  assert.equal(new Date(detail.rows[1].at) - new Date(detail.rows[0].at), 6000);
  assert.equal(detail.rows[0].ip, ip);
  assert.equal(detail.rows[1].ip, browserIp);
  assert.equal(detail.rows[1].ipSource, "open");
  const matching = await report("&view=sessions&days=all");
  assert.equal(matching.events, 4);
  const journey = matching.rows.find((r) => r.id === sessionId);
  assert.equal(journey.visibleMs, 14000);
  assert.equal(journey.ip, browserIp);
  assert.equal(journey.city, "West Covina");
  assert.equal(journey.referrer, "chatgpt.com");
  assert.equal(journey.requestIp, ip);
  assert.equal(journey.requestCity, "Arcadia");
  for (const address of [ip, browserIp]) {
    const filtered = await report("&view=sessions&ip=" + address);
    assert.equal(filtered.rows.find((r) => r.id === sessionId).steps, 4);
  }
  assert.equal(
    matching.rows.find((r) => r.id.startsWith("r") && r.category === "browser").steps,
    32,
  );
  const search = await fetch(base + "?view=sessions&q=memory%2FSecond", { headers: admin });
  assert.equal((await search.json()).data.rows.find((r) => r.id === sessionId).steps, 4);
  const newSession = randomUUID();
  const home = { ...visits[0], action: "resume", id: randomUUID(), sessionId: newSession };
  process.env.API_TRUST_PROXY = "true";
  assert.equal(await post(home, undefined, network), 200);
  assert.equal(await post(home, undefined, { ...network, "x-forwarded-traffic-ip": ip }), 200);
  const timed = (await report("&view=sessions&ip=192.0.2.51")).rows;
  assert.equal(timed.length, 1);
  assert.equal(timed[0].id, newSession);
  assert.equal(timed[0].ipSource, "visit");
  assert.equal(timed[0].city, "Duarte");
  assert.equal(timed[0].requestIp, ip);
  assert.equal((await report("&ip=192.0.2.51")).events, 0);
  assert.equal((await report("&view=sessions&days=all")).events, 5);
  assert.equal((await fetch(base + "?view=sessions&session=" + sessionId)).status, 401);
  console.log("Traffic recording, privacy, admin access and reporting passed.");
} finally {
  server.close();
  await db.trafficEvent.deleteMany({ where: { campaign } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
}
