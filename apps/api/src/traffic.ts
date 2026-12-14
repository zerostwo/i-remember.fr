import { sessions } from "./traffic-sessions.js";
import { isIP } from "node:net";
import { getPrismaClient, Prisma } from "@i-remember/database";
import { authenticate, requireRole } from "./auth.js";
import { ApiError } from "./errors.js";
import type { RequestContext } from "./http.js";

const pageSize = 30;
const day = 86400000;

export async function trafficReport({ req, url }: RequestContext) {
  requireRole(authenticate(req), ["ADMIN"]);
  const params = url.searchParams;
  const range = params.get("days") || "7";
  const days = range === "all" ? null : Number(range);
  const page = Number(params.get("page") || 1);
  const category = params.get("category");
  const kind = params.get("kind");
  const ip = params.get("ip");
  const dimension = params.get("dimension");
  const value = params.get("value");
  const q = params.get("q")?.trim();
  if (
    (days !== null && ![1, 7, 30].includes(days)) ||
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(page * pageSize) ||
    (category && !["browser", "ai", "crawler", "tool", "unknown"].includes(category)) ||
    (kind && !["page", "open", "api", "discovery", "asset", "other"].includes(kind)) ||
    (dimension &&
      (!["countries", "agents", "sources"].includes(dimension) || !value || value.length > 253)) ||
    (ip && (!isIP(ip) || ip.includes("%"))) ||
    (q && q.length > 100)
  )
    throw new ApiError(400, "Invalid traffic filters", "invalid_filter");

  if (params.get("view") === "sessions") return sessions(params, days, page, pageSize);

  const until = new Date();
  const filters = [Prisma.sql`at < ${until}`];
  if (days) filters.push(Prisma.sql`at >= ${new Date(until.getTime() - days * day)}`);
  if (category) filters.push(Prisma.sql`category = ${category}`);
  if (kind) filters.push(Prisma.sql`kind = ${kind}`);
  if (ip) filters.push(Prisma.sql`ip = ${ip}::inet`);
  if (dimension === "countries") filters.push(Prisma.sql`country = ${value}`);
  if (dimension === "agents") filters.push(Prisma.sql`agent = ${value}`);
  if (dimension === "sources")
    filters.push(Prisma.sql`COALESCE(NULLIF(source,''),referrer) = ${value}`);
  if (q)
    filters.push(
      Prisma.sql`strpos(lower(concat_ws(' ',host(ip),path,source,medium,campaign,referrer,country,region,city,agent,device,browser,os,status)),lower(${q})) > 0`,
    );
  const where = Prisma.join(filters, " AND ");
  const db = getPrismaClient();
  const [summary, rows, top] = await Promise.all([
    db.$queryRaw<{ events: number; ips: number; pages: number; opens: number; ai: number }[]>`
      SELECT count(*)::int AS events, count(distinct ip)::int AS ips,
        count(*) FILTER (WHERE kind = 'page' AND method = 'GET' AND status BETWEEN 200 AND 299)::int AS pages,
        count(*) FILTER (WHERE kind = 'open')::int AS opens,
        count(*) FILTER (WHERE category = 'ai')::int AS ai
      FROM traffic_events WHERE ${where}
    `,
    db.$queryRaw`
      SELECT e.id::text AS id, e.at, e.kind, e.method, e.path, e.status, host(e.ip) AS ip,
        e.country, e.region, e.city, e.referrer, e.source, e.medium, e.campaign,
        e.category, e.agent, e.device, e.browser, e.os, e.user_agent AS "userAgent",
        left(m.title, 160) AS title
      FROM (
        SELECT * FROM traffic_events WHERE ${where}
        ORDER BY at DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
      ) e
      LEFT JOIN memory_links l ON l.public_id = substring(e.path FROM '^/memory/([^/]+)/?$')
      LEFT JOIN memories m ON m.id = l.memory_id AND m.status = 'NORMAL' AND m.visibility <> 'PRIVATE'
      ORDER BY e.at DESC, e.id DESC
    `,
    db.$queryRaw`
      WITH totals AS (
        SELECT dimension, label, count(*)::int AS total
        FROM traffic_events CROSS JOIN LATERAL (VALUES
          ('sources', COALESCE(NULLIF(source,''), NULLIF(referrer,''))),
          ('agents', NULLIF(agent,'')),
          ('countries', NULLIF(country,''))
        ) AS dims(dimension,label)
        WHERE ${where} AND label IS NOT NULL
        GROUP BY dimension, label
      )
      SELECT dimension, label, total FROM (
        SELECT *, row_number() OVER (PARTITION BY dimension ORDER BY total DESC, label) AS rank
        FROM totals
      ) ranked WHERE rank <= 4 ORDER BY dimension, rank
    `,
  ]);
  return {
    success: true,
    data: {
      ...summary[0],
      page,
      pageSize,
      rows,
      top,
      until,
      enabled: process.env.I_REMEMBER_TRAFFIC !== "false",
    },
  };
}
