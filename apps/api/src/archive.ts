import { getPrismaClient, Prisma } from "@i-remember/database";
import type { ArchiveSummary, MediaKind } from "@i-remember/types";
import type { AssetRecord } from "./domain.js";
import type { AssetListQuery } from "./repositories.js";
import { adminMediaMetadata, mediaStorageKey } from "./media.js";

type Database = ReturnType<typeof getPrismaClient>;

// Prisma stores UTC in timestamp(3) without a timezone. Use the same site zone
// for chart buckets and the half-open UTC ranges behind each drilldown.
// PostgreSQL interprets a numeric zone name as POSIX (opposite ISO sign).
function siteZone(timezone: string) {
  const zone = new Intl.DateTimeFormat("en", { timeZone: timezone }).resolvedOptions().timeZone;
  return zone.replace(/^[+-]/, (sign) => (sign === "+" ? "-" : "+"));
}

export async function addedYearRange(db: Database, year: string, timezone: string) {
  const zone = siteZone(timezone);
  const [range] = await db.$queryRaw<{ gte: Date; lt: Date }[]>`
    SELECT make_timestamptz(${year}::int, 1, 1, 0, 0, 0, ${zone}) AT TIME ZONE 'UTC' AS gte,
           make_timestamptz(${year}::int + 1, 1, 1, 0, 0, 0, ${zone}) AT TIME ZONE 'UTC' AS lt
  `;
  return range;
}

type SummaryRow = {
  bucket: "all" | "memory" | "added";
  year: number | null;
  published: number;
  drafts: number;
  visitors: number;
  opens: bigint;
  publicCount: number;
  unlisted: number;
  privateCount: number;
};

export async function memoryArchive(
  db: Database,
  timezone: string,
): Promise<Omit<ArchiveSummary, "media">> {
  // Only aggregated year buckets leave the database. GROUPING distinguishes
  // undated memories from the summary row, including for an empty collection.
  const rows = await db.$queryRaw<SummaryRow[]>`
    WITH active AS (
      SELECT status, visibility, view_count, metadata->>'source' AS source,
        substring(metadata->>'memoryDate' FROM '^([0-9]{4})-')::int AS memory_year,
        EXTRACT(YEAR FROM timezone(${siteZone(timezone)}, created_at AT TIME ZONE 'UTC'))::int AS added_year
      FROM memories
      WHERE status IN ('NORMAL', 'PENDING') AND metadata->>'source' IS DISTINCT FROM 'page'
    )
    SELECT CASE WHEN GROUPING(memory_year) = 0 THEN 'memory'
                WHEN GROUPING(added_year) = 0 THEN 'added' ELSE 'all' END AS bucket,
      COALESCE(memory_year, added_year) AS year,
      COUNT(*) FILTER (WHERE status = 'NORMAL')::int AS published,
      COUNT(*) FILTER (WHERE status = 'PENDING')::int AS drafts,
      COUNT(*) FILTER (WHERE source = 'public-submission')::int AS visitors,
      COALESCE(SUM(view_count), 0) AS opens,
      COUNT(*) FILTER (WHERE status = 'NORMAL' AND visibility = 'PUBLIC')::int AS "publicCount",
      COUNT(*) FILTER (WHERE status = 'NORMAL' AND visibility = 'UNLISTED')::int AS unlisted,
      COUNT(*) FILTER (WHERE status = 'NORMAL' AND visibility = 'PRIVATE')::int AS "privateCount"
    FROM active
    GROUP BY GROUPING SETS ((), (memory_year), (added_year))
    ORDER BY year
  `;
  const totals = rows.find((row) => row.bucket === "all")!;
  const undated = rows.find((row) => row.bucket === "memory" && row.year === null);
  const annual = (key: "memory" | "added") =>
    rows.flatMap(({ bucket, year, published, drafts }) =>
      bucket === key && year !== null ? [{ year, published, drafts }] : [],
    );
  return {
    total: totals.published + totals.drafts,
    published: totals.published,
    drafts: totals.drafts,
    visitors: totals.visitors,
    opens: Number(totals.opens),
    missing: undated ? undated.published + undated.drafts : 0,
    visibility: {
      PUBLIC: totals.publicCount,
      UNLISTED: totals.unlisted,
      PRIVATE: totals.privateCount,
    },
    memoryYears: annual("memory"),
    addedYears: annual("added"),
  };
}

// Use one exclusive classification in the chart, totals and paginated lists.
// Live Photos have an image MIME type but represent a single paired asset.
const kind = Prisma.sql`CASE
  WHEN a.metadata->'livePhoto' = 'true'::jsonb THEN 'live'
  WHEN a.type LIKE 'image/%' THEN 'image'
  WHEN a.type LIKE 'audio/%' THEN 'audio'
  WHEN a.type LIKE 'video/%' THEN 'video'
  ELSE 'file' END`;
const inUse = Prisma.sql`EXISTS (SELECT 1 FROM media_references r WHERE r.asset_id = a.id)`;
const fileName = Prisma.sql`LOWER(COALESCE(
  NULLIF(a.metadata->>'filename', ''), NULLIF(a.metadata->>'originalName', ''),
  regexp_replace(a.url, '^.*/', '')
))`;

function mediaWhere(query: AssetListQuery) {
  const conditions = [Prisma.sql`a.deleted_at IS NULL`];
  if (query.kind && query.kind !== "all") conditions.push(Prisma.sql`${kind} = ${query.kind}`);
  if (query.used) conditions.push(inUse);
  if (query.unused) conditions.push(Prisma.sql`NOT ${inUse}`);
  if (query.q) {
    const q = query.q;
    conditions.push(Prisma.sql`(
      strpos(lower(a.url), lower(${q})) > 0 OR strpos(${fileName}, lower(${q})) > 0 OR EXISTS (
        SELECT 1 FROM media_references r
        LEFT JOIN memories m ON m.id = r.memory_id
        LEFT JOIN pages p ON p.id = r.page_id
        WHERE r.asset_id = a.id AND strpos(lower(COALESCE(m.title, p.title)), lower(${q})) > 0
      )
    )`);
  }
  return Prisma.join(conditions, " AND ");
}

const assetColumns = Prisma.sql`a.id, a.identity, a.url, a.type, a.metadata, a.created_at AS "createdAt",
  (SELECT count(*)::int FROM media_references r WHERE r.asset_id = a.id) AS "usageCount",
  (SELECT COALESCE(m.title, p.title)
   FROM media_references r
   LEFT JOIN memories m ON m.id = r.memory_id
   LEFT JOIN pages p ON p.id = r.page_id
   WHERE r.asset_id = a.id
   ORDER BY COALESCE(m.updated_at, p.updated_at) DESC, r.id LIMIT 1) AS "usageTitle"`;

export function adminAsset(asset: AssetRecord) {
  return {
    ...asset,
    metadata: adminMediaMetadata(asset),
    canDelete: Boolean(asset.identity && mediaStorageKey(asset.identity)),
  };
}

export async function listMedia(
  db: Database,
  limit: number,
  cursor?: string,
  query: AssetListQuery = {},
) {
  const key = query.sort === "name_asc" ? fileName : Prisma.sql`a.created_at`;
  const ascending = query.sort === "created_asc" || query.sort === "name_asc";
  const direction = ascending ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  const after = ascending ? Prisma.sql`>` : Prisma.sql`<`;
  const next = cursor
    ? Prisma.sql`AND (${key}, a.id) ${after} (SELECT ${key}, a.id FROM media_assets a WHERE a.id = ${cursor})`
    : Prisma.empty;
  const rows = await db.$queryRaw<AssetRecord[]>`
    SELECT ${assetColumns}
    FROM media_assets a WHERE ${mediaWhere(query)} ${next}
    ORDER BY ${key} ${direction}, a.id ${direction}
    LIMIT ${Math.min(limit, 201)}
  `;
  return rows.map(adminAsset);
}

export async function countMedia(db: Database, query: AssetListQuery = {}) {
  const [row] = await db.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS count FROM media_assets a WHERE ${mediaWhere(query)}
  `;
  return row.count;
}

export async function mediaArchive(db: Database): Promise<ArchiveSummary["media"]> {
  // Pick exactly one latest asset per type before resolving owner titles.
  const rows = await db.$queryRaw<
    (AssetRecord & { kind: MediaKind; count: number; unused: number })[]
  >`
    WITH inventory AS (
      SELECT ${kind} AS kind, a.id, a.created_at, ${inUse} AS used
      FROM media_assets a WHERE a.deleted_at IS NULL
    ), samples AS (
      SELECT DISTINCT ON (kind) id, kind, (COUNT(*) OVER (PARTITION BY kind))::int AS count,
        (COUNT(*) FILTER (WHERE NOT used) OVER (PARTITION BY kind))::int AS unused
      FROM inventory ORDER BY kind, created_at DESC, id DESC
    )
    SELECT s.kind, s.count, s.unused, ${assetColumns}
    FROM samples s JOIN media_assets a ON a.id = s.id
  `;
  const empty = () => ({ count: 0, sample: null });
  const media: ArchiveSummary["media"] = {
    total: 0,
    unused: 0,
    kinds: { image: empty(), live: empty(), video: empty(), audio: empty(), file: empty() },
  };
  for (const { kind, count, unused, ...asset } of rows) {
    media.total += count;
    media.unused += unused;
    media.kinds[kind] = {
      count,
      sample: { ...adminAsset(asset), createdAt: asset.createdAt.toISOString() },
    };
  }
  return media;
}
