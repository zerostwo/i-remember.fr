import assert from "node:assert/strict";
import { mergeV1Dashboard, yearChart, chartQuery } from "./v1-dashboard.js";

const merged = mergeV1Dashboard(
  { counts: { pendingMemory: 1, menuItems: 2 } },
  {
    totalMemories: 12,
    pendingMemories: 3,
    publishedMemories: 4,
    archivedMemories: 5,
    rejectedMemories: 6,
    totalUsers: 7,
    archive: { total: 7, media: { total: 9 } },
  },
);

assert.equal(merged.counts.totalMemory, 12);
assert.equal(merged.counts.pendingMemory, 3);
assert.equal(merged.counts.publishedMemory, 4);
assert.equal(merged.counts.menuItems, 2);
assert.equal(merged.counts.users, 7);
assert.equal(merged.archive.total, 7);
assert.equal(merged.counts.attachments, 9);

assert.deepEqual(yearChart([]).years, []);
const series = yearChart([
  { year: 2019, published: 2, drafts: 1 },
  { year: 2021, published: 19, drafts: 8 },
]);
assert.deepEqual(series.ticks, [30, 20, 10, 0]);
assert.deepEqual(series.years[1], { year: 2020, published: 0, drafts: 0 });
assert.equal(
  yearChart([
    { year: 1, published: 1, drafts: 0 },
    { year: 2026, published: 1, drafts: 0 },
  ]).years.length,
  2,
);
assert.equal(chartQuery(19, false, "published"), "?active=1&status=published&memoryYear=0019");
assert.equal(chartQuery(2025, true), "?active=1&addedYear=2025");
console.log("admin dashboard summary and year filters ok");
