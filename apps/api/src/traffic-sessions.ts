import { getPrismaClient, Prisma } from "@i-remember/database";
import { validTrafficId } from "./traffic-visit.js";
import { ApiError } from "./errors.js";

// A timed document replaces its initial GET and matching view reports only in
// the timeline. The request log remains unchanged, including bots and errors.
// With no script, group by exact client for a rolling 30-minute gap, never
// assigning a duration to an interval between unrelated server requests.
const measured = Prisma.sql`
    SELECT v.session_id::text AS sid, e.id AS event_id, v.id::text AS step_id, v.at,
      v.path, v.action, v.visible_ms, v.updated_at AS last_at,
      COALESCE(v.ip,o.ip) AS ip, COALESCE(v.country,o.country) AS country,
      COALESCE(v.region,o.region) AS region, COALESCE(v.city,o.city) AS city,
      CASE WHEN v.ip IS NOT NULL THEN 'visit' WHEN o.ip IS NOT NULL THEN 'open' END AS evidence
    FROM traffic_visits v JOIN traffic_events e ON e.document_id=v.document_id
    LEFT JOIN LATERAL (
      SELECT ip,country,region,city FROM traffic_events
      WHERE v.ip IS NULL AND visit_id=v.id AND kind='open' AND path=v.path
      ORDER BY at,id LIMIT 1
    ) o ON true`;
const activity = Prisma.sql`
  WITH unmeasured AS (
    SELECT e.id, e.at, e.ip, e.user_agent,
      lag(e.at) OVER (PARTITION BY e.ip,e.user_agent ORDER BY e.at,e.id) AS previous
    FROM traffic_events e
    WHERE e.kind <> 'asset' AND e.path <> '/manifest.webmanifest'
      AND NOT EXISTS (SELECT 1 FROM traffic_visits v WHERE v.document_id=e.document_id)
      AND NOT EXISTS (SELECT 1 FROM traffic_visits v WHERE v.id=e.visit_id)
  ), numbered AS (
    SELECT id, at, ip, user_agent, count(*) FILTER (WHERE previous IS NULL OR at-previous >= interval '30 minutes')
      OVER (PARTITION BY ip,user_agent ORDER BY at,id) AS group_number
    FROM unmeasured
  ), inferred AS (
    SELECT id, first_value(id) OVER (PARTITION BY ip,user_agent,group_number ORDER BY at,id) AS first_id
    FROM numbered
  ), steps AS (
    ${measured}
    UNION ALL
    SELECT 'r'||i.first_id, e.id, e.id::text, e.at, e.path, e.kind, NULL, e.at,
      NULL::inet, NULL, NULL, NULL, NULL
    FROM inferred i JOIN traffic_events e ON e.id=i.id
  )`;

const fields = Prisma.sql`
  host(COALESCE(s.ip,e.ip)) AS ip, COALESCE(s.country,e.country) AS country,
  COALESCE(s.region,e.region) AS region, COALESCE(s.city,e.city) AS city,
  COALESCE(s.evidence,'request') AS "ipSource",
  host(e.ip) AS "requestIp", e.country AS "requestCountry", e.region AS "requestRegion",
  e.city AS "requestCity", e.referrer,e.source,e.medium,e.campaign,
  e.category,e.agent,e.device,e.browser,e.os,e.user_agent AS "userAgent"`;

export async function sessions(
  params: URLSearchParams,
  days: number | null,
  page: number,
  pageSize: number,
) {
  const db = getPrismaClient();
  const offset = (page - 1) * pageSize;
  const sid = params.get("session");
  if (sid) {
    if (!validTrafficId(sid) && !/^r[0-9]{1,20}$/.test(sid))
      throw new ApiError(400, "Invalid session");
    // A measured session can be looked up by index without grouping the archive.
    const detail = validTrafficId(sid)
      ? Prisma.sql`WITH steps AS (${measured} WHERE v.session_id=${sid}::uuid)`
      : activity;
    const rows = await db.$queryRaw<unknown[]>`${detail}
      SELECT s.step_id AS id, s.at, s.path, s.action, s.visible_ms AS "visibleMs",
        s.last_at AS "lastAt", left(m.title,160) AS title, e.status, e.method, ${fields}
      FROM steps s JOIN traffic_events e ON e.id=s.event_id
      LEFT JOIN memory_links l ON l.public_id=substring(s.path FROM '^/memory/([^/]+)/?$')
      LEFT JOIN memories m ON m.id=l.memory_id AND m.status='NORMAL' AND m.visibility<>'PRIVATE'
      WHERE s.sid=${sid}
      ORDER BY s.at,s.event_id,s.step_id LIMIT ${pageSize + 1} OFFSET ${offset}
    `;
    return { success: true, data: { rows: rows.slice(0, pageSize), more: rows.length > pageSize } };
  }
  const filters = [Prisma.sql`TRUE`];
  const q = params.get("q")?.trim(),
    category = params.get("category"),
    ip = params.get("ip");
  if (category) filters.push(Prisma.sql`e.category=${category}`);
  if (ip) filters.push(Prisma.sql`(s.ip=${ip}::inet OR e.ip=${ip}::inet)`);
  if (params.get("dimension") === "sources")
    filters.push(Prisma.sql`COALESCE(NULLIF(e.source,''),e.referrer)=${params.get("value")}`);
  if (q)
    filters.push(
      Prisma.sql`strpos(lower(concat_ws(' ',host(e.ip),host(s.ip),s.path,e.source,e.medium,e.campaign,e.referrer,
        e.country,e.region,e.city,s.country,s.region,s.city,e.agent,e.device,e.browser,e.os,m.title)),lower(${q}))>0`,
    );
  const since = days ? new Date(Date.now() - days * 86400000) : new Date(0);
  // Apply filters to whole sessions. A matching second page must not hide
  // the entry page or the intervening navigation from the drilldown.
  const rows = await db.$queryRaw<Record<string, unknown>[]>`${activity},
    grouped AS (
      SELECT s.sid, min(s.at) AS started, max(s.last_at) AS ended,
        (array_agg(s.event_id ORDER BY s.at,s.event_id,s.step_id))[1] AS first_event,
        (array_agg(s.path ORDER BY s.at,s.event_id,s.step_id))[1] AS entry,
        -- Prefer the earliest browser observation over a potentially prefetched GET.
        (array_agg(s.step_id ORDER BY s.ip IS NULL,s.at,s.event_id,s.step_id))[1] AS network_step,
        count(*)::int AS steps, sum(s.visible_ms)::float8 AS visible,
        count(*) FILTER (WHERE s.path LIKE '/memory/%' AND e.status BETWEEN 200 AND 299)::int AS memories
      FROM steps s JOIN traffic_events e ON e.id=s.event_id
      ${
        q
          ? Prisma.sql`LEFT JOIN memory_links l ON l.public_id=substring(s.path FROM '^/memory/([^/]+)/?$')
        LEFT JOIN memories m ON m.id=l.memory_id AND m.status='NORMAL' AND m.visibility<>'PRIVATE'`
          : Prisma.empty
      }
      GROUP BY s.sid HAVING max(s.last_at)>=${since} AND bool_or(${Prisma.join(filters, " AND ")})
    )
    SELECT g.sid AS id, g.started AS at, g.ended AS "lastAt",g.entry,g.steps,g.memories,
      g.visible AS "visibleMs",${fields},count(*) OVER ()::int AS total
    FROM grouped g JOIN traffic_events e ON e.id=g.first_event
    JOIN steps s ON s.step_id=g.network_step
    ORDER BY g.ended DESC,g.sid LIMIT ${pageSize} OFFSET ${offset}
  `;
  return {
    success: true,
    data: {
      rows,
      events: rows[0]?.total ?? 0,
      page,
      pageSize,
      enabled: process.env.I_REMEMBER_TRAFFIC !== "false",
    },
  };
}
