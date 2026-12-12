import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createPrismaClient } from "../packages/database/dist/index.js";
import {
  PrismaAssetRepository,
  PrismaMemoryRepository,
} from "../apps/api/dist/prisma-repositories.js";
import { MemoryService } from "../apps/api/dist/services.js";
import { memoryListQuery } from "../apps/api/dist/validation.js";

const databaseUrl = process.env.I_REMEMBER_TEST_DATABASE_URL;
if (!databaseUrl || !/(?:test|review)/i.test(new URL(databaseUrl).pathname))
  throw new Error("Use a disposable test/review database");
process.env.DATABASE_URL = databaseUrl;
const db = createPrismaClient();
const memories = new PrismaMemoryRepository(db);
const media = new PrismaAssetRepository(db);
const timezone = "America/Los_Angeles";
const service = new MemoryService(memories, { current: async () => ({ timezone }) });
const prefix = "archive" + randomBytes(5).toString("hex");
const before = new Date("2026-01-01T07:59:59.999Z");
const after = new Date("2026-01-01T08:00:00.000Z");
const annual = (rows, year, status) => rows.find((r) => r.year === year)?.[status] || 0;
const query = (params) =>
  memoryListQuery(new URLSearchParams({ q: prefix, active: "true", ...params }));
const count = async (params) =>
  (await service.page({ role: "ADMIN" }, query(params))).pagination.total;

try {
  const baseline = await memories.dashboard(timezone);
  const inventory = await media.summary();
  if (!baseline.totalMemories) {
    assert.deepEqual(baseline.archive.memoryYears, []);
    assert.deepEqual(baseline.archive.addedYears, []);
    assert.equal(baseline.archive.opens, 0);
  }
  if (!inventory.total) assert.equal(inventory.kinds.image.sample, null);

  const dated = { memoryDate: "2001-12-31" };
  const rows = [
    {
      metadata: { ...dated, source: "public-submission" },
      viewCount: 7,
      authorName: prefix + "Visitor",
    },
    { metadata: dated, status: "PENDING", visibility: "PRIVATE" },
    { metadata: { memoryDate: null }, status: "PENDING" },
    { metadata: { memoryDate: "2017-02-11" }, visibility: "UNLISTED", viewCount: 9 },
    { visibility: "PRIVATE", viewCount: 12 },
    { metadata: { source: "page" }, viewCount: 999 },
    { status: "ARCHIVED", viewCount: 999 },
    { status: "REJECTED", viewCount: 999 },
  ];
  await db.memory.createMany({
    data: rows.map((row, i) => ({
      id: prefix + i,
      publicId: prefix + i,
      mapKey: prefix + i,
      title: prefix + " story " + i,
      content: "A story",
      createdAt: i < 2 ? before : after,
      updatedAt: before,
      ...row,
    })),
  });
  const dashboard = await memories.dashboard(timezone);
  const { archive } = dashboard;
  assert.equal(dashboard.totalMemories - baseline.totalMemories, rows.length);
  assert.equal(dashboard.recentActivity.length, 5);
  for (const [key, expected] of Object.entries({
    total: 5,
    published: 3,
    drafts: 2,
    missing: 2,
    visitors: 1,
    opens: 28,
  }))
    assert.equal(archive[key] - baseline.archive[key], expected, key);
  for (const visibility of ["PUBLIC", "UNLISTED", "PRIVATE"]) {
    assert.equal(archive.visibility[visibility] - baseline.archive.visibility[visibility], 1);
    assert.equal(await count({ status: "NORMAL", visibility }), 1);
  }
  for (const [key, year, published, drafts] of [
    ["memoryYear", 2001, 1, 1],
    ["memoryYear", 2017, 1, 0],
    ["addedYear", 2025, 1, 1],
    ["addedYear", 2026, 2, 1],
  ]) {
    const change = (status) =>
      annual(archive[key + "s"], year, status) - annual(baseline.archive[key + "s"], year, status);
    assert.equal(change("published"), published);
    assert.equal(change("drafts"), drafts);
    assert.equal(await count({ [key]: year }), published + drafts);
    assert.equal(await count({ [key]: year, status: "PENDING" }), drafts);
  }
  assert.equal(await count({ memoryYear: "missing" }), 2);
  assert.equal(await count({ submissions: "true", q: prefix + "Visitor" }), 1);
  assert.equal(await count({ submissions: "exclude" }), 4);
  const [first] = await memories.list(query({ sort: "views_desc", limit: "1" }));
  assert.equal(first.publicId, prefix + 4);
  assert.equal(first.updatedAt.toISOString(), before.toISOString());
  const [next] = await memories.list(
    query({ sort: "views_desc", limit: "1", cursor: first.publicId }),
  );
  assert.equal(next.memoryDate, "2017-02-11");

  const files = [
    ["image/jpeg", "z.jpg"],
    ["image/jpeg", "a.jpg"],
    ["image/jpeg", "A.jpg", { livePhoto: true }],
    ["audio/mpeg", "b.mp3"],
    ["video/mp4", "d.mp4"],
    ["application/pdf", "c.pdf"],
    ["image/jpeg", "deleted.jpg"],
  ];
  await db.mediaAsset.createMany({
    data: files.map(([type, filename, metadata], i) => {
      const url = "/uploads/admin/" + prefix + i + "-" + filename;
      return {
        id: prefix + i,
        identity: url,
        url,
        type,
        metadata: { filename, ...metadata },
        createdAt: new Date(i ? "2130-01-01" : "2129-01-01"),
        deletedAt: i === 6 ? after : null,
      };
    }),
  });
  await db.page.create({
    data: { id: prefix, slug: prefix, title: prefix + " Page", updatedAt: after },
  });
  await db.mediaReference.createMany({
    data: [
      { assetId: prefix + 1, memoryId: prefix + 1 },
      { assetId: prefix + 1, pageId: prefix },
    ],
  });
  const summary = await media.summary();
  assert.equal(summary.total - inventory.total, 6);
  assert.equal(summary.unused - inventory.unused, 5);
  for (const kind of ["image", "live", "audio", "video", "file"]) {
    const delta = summary.kinds[kind].count - inventory.kinds[kind].count;
    assert.equal(delta, kind === "image" ? 2 : 1);
    assert.equal(await media.count({ kind, q: prefix }), delta);
  }
  const sample = summary.kinds.image.sample;
  assert.equal(sample.id, prefix + 1);
  assert.equal(sample.metadata.thumbnailUrl, sample.url + "?thumbnail=1");
  assert.equal((await media.get(sample.id)).metadata.thumbnailUrl, sample.metadata.thumbnailUrl);
  assert.equal(sample.usageCount, 2);
  assert.equal(sample.usageTitle, prefix + " Page");
  assert.equal(await media.count({ q: prefix + " STORY 1", used: true }), 1);
  assert.equal(await media.count({ q: prefix + " Page", unused: true }), 0);
  for (const [sort, order] of [
    ["name_asc", [1, 2, 3, 5, 4, 0]],
    ["created_desc", [5, 4, 3, 2, 1, 0]],
    ["created_asc", [0, 1, 2, 3, 4, 5]],
  ]) {
    const ids = [];
    for (let i = 0; i < files.length; i++) {
      const [file] = await media.list(1, ids.at(-1), { sort, q: prefix });
      if (!file) break;
      ids.push(file.id);
    }
    assert.deepEqual(
      ids,
      order.map((i) => prefix + i),
    );
  }
  console.log("Archive aggregates, drilldowns, site timezone and paginated media inventory ok");
} finally {
  await db.memory.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.page.deleteMany({ where: { id: prefix } });
  await db.mediaAsset.deleteMany({ where: { id: { startsWith: prefix } } });
  await db.$disconnect();
}
