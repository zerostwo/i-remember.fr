import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { lookup } from "node:dns/promises";
import { createServer } from "node:http";
import { isIP } from "node:net";
import { extname, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { serveAsset } from "./src/server/static-assets.js";
import { storageProxyPath, isApiProxyPath } from "./src/server/api-proxy-paths.js";
import { createRevivalMiddleware } from "./src/server/revival.js";

const rootDir = resolve(fileURLToPath(new URL(".", import.meta.url)));
const distDir = resolve(rootDir, "dist");
const host = process.env.HOST || "127.0.0.1";
const port = Number.parseInt(process.env.PORT || "7890", 10);
const apiBaseUrl = process.env.API_BASE_URL || "http://127.0.0.1:7892";
const adminOnly = process.env.I_REMEMBER_ADMIN_ONLY === "true";
const trustOuterProxy = enabled(process.env.I_REMEMBER_TRUST_PROXY);
const trustTrafficCloudflare = enabled(process.env.I_REMEMBER_TRAFFIC_CLOUDFLARE);
const trustedOuterProxyPeers = trustOuterProxy || trustTrafficCloudflare
  ? await resolveTrustedProxyPeers(process.env.I_REMEMBER_TRUSTED_PROXY_PEERS)
  : new Set();
const storagePublicBaseUrl = storageProxyPath(process.env.STORAGE_PUBLIC_BASE_URL || "/uploads");
const packageJson = JSON.parse(readFileSync(resolve(rootDir, "package.json"), "utf8"));
const hopByHopHeaders = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".eot": "application/vnd.ms-fontobject",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
}

function safeStaticPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (error) {
    return null;
  }

  const candidate = resolve(distDir, `.${decoded}`);
  if (candidate !== distDir && !candidate.startsWith(`${distDir}${sep}`)) {
    return null;
  }

  return candidate;
}

function enabled(value) {
  return ["1", "true", "yes", "on"].includes(
    String(value || "")
      .trim()
      .toLowerCase(),
  );
}

function firstHeaderValue(value) {
  return (Array.isArray(value) ? value[0] : value || "").split(",")[0]?.trim() || "";
}

function normalizedAddress(address) {
  const normalized = String(address || "")
    .trim()
    .toLowerCase();
  const mapped = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? mapped[1] : normalized;
}

function isLoopback(address) {
  const normalized = normalizedAddress(address);
  return normalized === "::1" || normalized === "127.0.0.1" || normalized.startsWith("127.");
}

async function resolveTrustedProxyPeers(value) {
  const resolved = new Set();
  for (const peer of String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)) {
    if (isIP(peer)) {
      resolved.add(normalizedAddress(peer));
      continue;
    }
    try {
      for (const address of await lookup(peer, { all: true, verbatim: true })) {
        resolved.add(normalizedAddress(address.address));
      }
    } catch (error) {
      console.warn(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: "warn",
          component: "web",
          event: "trusted_proxy_resolution_failed",
          peer,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
  return resolved;
}

function trustedProxyPeer(req) {
  const address = normalizedAddress(req.socket.remoteAddress);
  return isLoopback(address) || trustedOuterProxyPeers.has(address);
}

function trustedForwardedAddress(req) {
  if (!trustOuterProxy || !trustedProxyPeer(req)) return "";
  const raw = firstHeaderValue(req.headers["x-forwarded-for"]);
  if (!raw || raw.length > 64) return "";
  const candidate = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw;
  return isIP(candidate) ? candidate : "";
}

function sendStatus(res, statusCode, message) {
  res.statusCode = statusCode;
  setSecurityHeaders(res);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(message);
}

function apiProxyTarget(req) {
  if (!apiBaseUrl) return null;
  const url = new URL(req.url || "/", "http://i-remember.local");
  if (!isApiProxyPath(url.pathname, storagePublicBaseUrl)) return null;
  return new URL(`${url.pathname}${url.search}`, apiBaseUrl);
}

function adminOnlyPath(pathname) {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/v1/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith(`${storagePublicBaseUrl}/`)
  );
}

function cloudflareTrafficIp(req) {
  if (!trustTrafficCloudflare || !trustedProxyPeer(req)) return "";
  const ip = normalizedAddress(req.headers["cf-connecting-ip"]);
  return isIP(ip) ? ip : "";
}

async function proxyApi(req, res, target, trafficIp) {
  const startedAt = Date.now();
  const url = new URL(req.url || "/", "http://i-remember.local");
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    const normalizedName = name.toLowerCase();
    if (
      value === undefined ||
      hopByHopHeaders.has(normalizedName) ||
      normalizedName === "forwarded" ||
      normalizedName.startsWith("x-forwarded-")
    ) {
      continue;
    }
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  const clientAddress = trustedForwardedAddress(req) || req.socket.remoteAddress || "unknown";
  const originalHost = String(req.headers.host || "").trim();
  headers.set("X-Forwarded-For", clientAddress);
  // Forward analytics provenance separately from the API rate-limit identity.
  // All incoming x-forwarded-* values were stripped above.
  if (trafficIp && url.pathname === "/api/v1/traffic/visit") {
    headers.set("X-Forwarded-Traffic-IP", trafficIp);
  }
  if (originalHost) headers.set("X-Forwarded-Host", originalHost);
  headers.set("X-Forwarded-Proto", req.socket.encrypted ? "https" : "http");

  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : req,
      duplex: req.method === "GET" || req.method === "HEAD" ? undefined : "half",
      redirect: "manual",
    });
    res.statusCode = upstream.status;
    upstream.headers.forEach((value, name) => {
      if (!hopByHopHeaders.has(name.toLowerCase())) res.setHeader(name, value);
    });
    // Also enforce this at the public edge when storage is served upstream.
    if (url.pathname.startsWith(`${storagePublicBaseUrl}/`)) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noimageindex");
    }
    if (req.method === "HEAD" || !upstream.body) {
      res.end();
      logProxyRequest(req, url.pathname, upstream.status, Date.now() - startedAt);
      return;
    }
    Readable.fromWeb(upstream.body).pipe(res);
    res.once("finish", () => logProxyRequest(req, url.pathname, upstream.status, Date.now() - startedAt));
  } catch (error) {
    console.error(JSON.stringify({
      ts: new Date().toISOString(),
      level: "error",
      component: "web",
      event: "api_proxy_error",
      method: req.method || "GET",
      path: url.pathname,
      message: error instanceof Error ? error.message : String(error),
    }));
    sendStatus(res, 502, "API upstream unavailable");
    logProxyRequest(req, url.pathname, 502, Date.now() - startedAt);
  }
}

function logProxyRequest(req, path, status, durationMs) {
  console.log(JSON.stringify({
    ts: new Date().toISOString(),
    level: "info",
    component: "web",
    event: "api_proxy",
    method: req.method || "GET",
    path,
    status,
    durationMs,
    contentLength: req.headers["content-length"] || "",
  }));
}

function serveFile(req, res, filePath, stat) {
  setSecurityHeaders(res);
  const contentType = contentTypes[extname(filePath).toLowerCase()] || "application/octet-stream";
  serveAsset(req, res, filePath, stat, contentType);
}

function serveStatic(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendStatus(res, 405, "Method not allowed");
    return;
  }

  if (!existsSync(distDir)) {
    sendStatus(res, 500, "Production build not found. Run npm run build first.");
    return;
  }

  const url = new URL(req.url || "/", "http://i-remember.local");
  let filePath = url.pathname === "/admin" || url.pathname.startsWith("/admin/")
    ? resolve(distDir, "admin.html")
    : safeStaticPath(url.pathname);
  if (!filePath) {
    sendStatus(res, 403, "Forbidden");
    return;
  }

  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = resolve(filePath, "index.html");
  }

  if (!existsSync(filePath)) {
    sendStatus(res, 404, "Not found");
    return;
  }

  const stat = statSync(filePath);
  if (!stat.isFile()) {
    sendStatus(res, 404, "Not found");
    return;
  }

  serveFile(req, res, filePath, stat);
}

const revivalMiddleware = createRevivalMiddleware({
  production: true,
  apiBaseUrl,
  clientAddress: (req) => trustedForwardedAddress(req) || req.socket.remoteAddress,
});
const recordTraffic = !adminOnly && process.env.DATABASE_URL && process.env.I_REMEMBER_TRAFFIC !== "false"
  ? (await import("./apps/api/dist/traffic-recorder.js")).startTrafficRecorder()
  : null;
const server = createServer((req, res) => {
  const cf = recordTraffic ? cloudflareTrafficIp(req) : "";
  if (recordTraffic) {
    const trusted = Boolean(cf);
    const ip = cf || normalizedAddress(trustedForwardedAddress(req) || req.socket.remoteAddress);
    if (req.method === "GET" && !req.headers.authorization) res.trafficDocument = randomUUID();
    res.once("finish", () => recordTraffic(req, res.statusCode, ip, trusted, res.trafficDocument));
  }
  const target = apiProxyTarget(req);
  if (target) {
    proxyApi(req, res, target, cf);
    return;
  }

  if (req.method === "GET" && req.url === "/version") {
    setSecurityHeaders(res);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ name: packageJson.name, version: packageJson.version }));
    return;
  }

  if (adminOnly) {
    const url = new URL(req.url || "/", "http://i-remember.local");
    if (!adminOnlyPath(url.pathname)) {
      sendStatus(res, 404, "Not found");
      return;
    }
  }

  revivalMiddleware(req, res, () => serveStatic(req, res));
});
// Allow bounded camera-video uploads over mobile connections.
server.requestTimeout = 900_000;
server.headersTimeout = 35_000;
server.keepAliveTimeout = 5_000;
server.on("clientError", (_error, socket) => {
  if (socket.writable) {
    socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
  }
});
server.on("error", (error) => {
  console.error("Server failed", error);
});

server.listen(port, host, () => {
  console.log(`I Remember revival server listening at http://${host}:${port}/`);
});
