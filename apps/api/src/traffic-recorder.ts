import { getPrismaClient } from "@i-remember/database";
import type { IncomingMessage } from "node:http";
import { validTrafficId } from "./traffic-visit.js";
import { isIP } from "node:net";

const ai = [
  "ChatGPT-User",
  "OAI-SearchBot",
  "GPTBot",
  "Claude-User",
  "Claude-SearchBot",
  "ClaudeBot",
  "anthropic-ai",
  "Perplexity-User",
  "PerplexityBot",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "Bytespider",
  "Amazonbot",
  "CCBot",
  "cohere-ai",
  "YouBot",
  "DuckAssistBot",
  "Applebot-Extended",
  "Google-CloudVertexBot",
  "GoogleAgent",
  "MistralAI-User",
  "DeepSeekBot",
  "AI2Bot",
];
const crawlers = [
  "Googlebot",
  "GoogleOther",
  "Google-InspectionTool",
  "bingbot",
  "Baiduspider",
  "Applebot",
  "PetalBot",
  "YandexBot",
  "DuckDuckBot",
  "facebookexternalhit",
  "Twitterbot",
  "Slackbot",
  "LinkedInBot",
];

export function classifyClient(ua: string) {
  const lower = ua.toLowerCase();
  const match = (name: string) => lower.includes(name.toLowerCase());
  const model = ai.find(match);
  const crawler = crawlers.find(match);
  const tool = ua.match(
    /HeadlessChrome|Playwright|Puppeteer|curl|Wget|python-requests|python-httpx|Go-http-client|undici|\bnode\b|PostmanRuntime|axios/i,
  )?.[0];
  const bot = crawler || ua.match(/[\w-]*(?:bot\b|crawler|spider|scrapy|preview)/i)?.[0];
  const version =
    ua.match(/(Edg(?:A|iOS)?|OPR|SamsungBrowser|Firefox|FxiOS)\/(\d+)/i) ||
    ua.match(/(Chrome|CriOS)\/(\d+)/i) ||
    ua.match(/(Version)\/(\d+).*Safari/i);
  const aliases: Record<string, string> = {
    edg: "Edge",
    edga: "Edge",
    edgios: "Edge",
    opr: "Opera",
    fxios: "Firefox",
    crios: "Chrome",
    samsungbrowser: "Samsung Internet",
    version: "Safari",
  };
  const browser = version
    ? (aliases[version[1].toLowerCase()] || version[1]) + " " + version[2]
    : "";
  const category = model ? "ai" : bot ? "crawler" : tool ? "tool" : browser ? "browser" : "unknown";
  const agent = (model || bot || tool || "").slice(0, 100);
  if (agent) return { category, agent, device: "", os: "", browser: "" };
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /Macintosh/.test(ua)
          ? "macOS"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "";
  const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)
    ? "Tablet"
    : /Mobi|iPhone|iPod/i.test(ua)
      ? "Mobile"
      : os
        ? "Desktop"
        : "";
  return { category, agent, browser, device, os };
}

function clean(value: unknown, limit = 100) {
  return typeof value === "string"
    ? value
        .replace(/\p{Cc}/gu, "")
        .trim()
        .slice(0, limit)
    : "";
}

function referrer(value?: string) {
  try {
    const url = new URL(value || "");
    if (/^https?:$/.test(url.protocol)) return url;
  } catch {
    /* No usable referrer. */
  }
  return null;
}

type Request = Pick<IncomingMessage, "method" | "headers" | "url">;
export function trafficEvent(req: Request, status: number, ip: string, trustLocation: boolean) {
  const method = req.method || "GET";
  if (!isIP(ip) || req.headers.authorization) return;
  const url = new URL(req.url || "/", "http://localhost");
  let path = url.pathname;
  const from = referrer(req.headers.referer);
  const internal = from && from.host === req.headers.host;
  if (internal && /^\/(?:admin(?:\/|$|\.html)|assets\/)/i.test(from.pathname)) return;
  const opened = path.match(/^\/api\/v1\/memories\/([a-zA-Z][\w-]{3,31})\/view$/);
  const userAgent = clean(req.headers["user-agent"], 512);
  const client = classifyClient(userAgent);
  let kind = "page";
  if (method === "POST" && opened && status >= 200 && status < 300) {
    path = "/memory/" + opened[1];
    kind = "open";
  } else if (method === "GET" || method === "HEAD") {
    if (/^\/(?:admin(?:\/|$|\.html)|version$|readyz$|healthz$)/i.test(path)) return;
    if (path === "/api" || path.startsWith("/api/")) {
      if (
        path !== "/api" &&
        !/^\/api\/(?:random-memory$|v1\/(?:public\/|memories(?:\/|$)|search$)|public\/|search-posts|related-post-count|auto-complete-tags)/.test(
          path,
        )
      )
        return;
      if (!client.agent) return;
      path = path.replace(/^(\/api\/(?:search-posts|auto-complete-tags))\/.*$/, "$1");
      kind = "api";
    } else if (/^\/(?:robots\.txt|sitemap.*\.xml)$/.test(path)) {
      kind = "discovery";
    } else if (
      /^\/(?:uploads|assets|js|img|css|fonts|sounds?)\/|\.(?:ico|png|jpe?g|webp|gif|svg|mp[34]|woff2?|js|css)$/i.test(
        path,
      )
    ) {
      if (!client.agent) return;
      kind = "asset";
    } else if (
      !/^\/(?:(?:en|zh|fr)(?:\/legal|\/)?|legal|memory\/[^/]+\/?|(?:fr|index|legal)\.html)?$/.test(
        path,
      )
    ) {
      kind = "other";
    }
  } else if (method === "POST" && path === "/api/v1/agent") {
    kind = "api";
  } else return;

  const entryHeader = req.headers["x-memory-entry"];
  const entry =
    kind === "open" && typeof entryHeader === "string" && entryHeader
      ? new URLSearchParams(entryHeader.slice(0, 4096))
      : null;
  const origin = entry ? referrer(entry.get("from") || "") : from;
  const tags = entry || url.searchParams;
  const location = (name: string) => (trustLocation ? clean(req.headers[name]) : "");
  const code = location("cf-ipcountry").toUpperCase();
  return {
    at: new Date(),
    kind,
    method,
    path: path.slice(0, 400),
    status,
    ip,
    country: /^[A-Z]{2}$/.test(code) && code !== "XX" ? code : "",
    region: location("cf-region") || location("cf-region-code"),
    city: location("cf-ipcity"),
    referrer: origin?.hostname.slice(0, 253) || "",
    source: clean(tags.get("utm_source")),
    medium: clean(tags.get("utm_medium")),
    campaign: clean(tags.get("utm_campaign")),
    ...client,
    userAgent,
  };
}

export function startTrafficRecorder() {
  const db = getPrismaClient();
  const queue: (NonNullable<ReturnType<typeof trafficEvent>> & {
    documentId?: string;
    visitId?: string;
  })[] = [];
  let writing = false;
  let lastWarning = 0;
  function warn() {
    if (Date.now() - lastWarning > 60000) {
      console.warn("Traffic storage unavailable or overloaded. Some records may be missing.");
      lastWarning = Date.now();
    }
  }
  async function flush() {
    if (writing || !queue.length) return;
    writing = true;
    try {
      await db.trafficEvent.createMany({ data: queue.splice(0, 100) });
    } catch {
      warn();
    } finally {
      writing = false;
    }
  }
  setInterval(flush, 250).unref();
  return (
    req: Request,
    status: number,
    ip: string,
    trustLocation: boolean,
    documentId?: string,
  ) => {
    try {
      const event = trafficEvent(req, status, ip, trustLocation);
      if (!event) return;
      const visit = req.headers["x-memory-visit"];
      if (queue.length < 1000)
        queue.push({
          ...event,
          documentId: event.kind === "page" && status === 200 ? documentId : undefined,
          visitId: event.kind === "open" && validTrafficId(visit) ? visit : undefined,
        });
      else warn();
    } catch {
      warn();
    }
  };
}
