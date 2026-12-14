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
  console.log("Traffic recording, privacy, admin access and reporting passed.");
} finally {
  server.close();
  await db.trafficEvent.deleteMany({ where: { campaign } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
}
