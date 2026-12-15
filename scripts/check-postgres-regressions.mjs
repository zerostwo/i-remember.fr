import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createPrismaClient } from "../packages/database/dist/index.js";
import {
  PrismaMemoryRepository,
  PrismaAssetRepository,
  tagSlug,
} from "../apps/api/dist/prisma-repositories.js";
import { MemoryService } from "../apps/api/dist/services.js";
import { publicationDate } from "../apps/api/dist/publication-date.js";
import { memoryInput, memoryPatchInput } from "../apps/api/dist/validation.js";
import { syncV1Memory, v1MemoryPayload } from "../apps/admin/src/v1-memory.js";
// Explicit opt-in: this suite writes disposable records and must use a test database.
const databaseUrl = process.env.I_REMEMBER_TEST_DATABASE_URL;
if (!databaseUrl || !/(?:test|review)/i.test(new URL(databaseUrl).pathname))
  throw new Error("Set I_REMEMBER_TEST_DATABASE_URL to a migrated disposable test database");
process.env.DATABASE_URL = databaseUrl;
const db = createPrismaClient(),
  repository = new PrismaMemoryRepository(db),
  assets = new PrismaAssetRepository(db);
const prefix = `regression-${randomBytes(6).toString("hex")}`;
const admin = { role: "ADMIN" },
  anonymous = { role: "ANONYMOUS" };
const service = new MemoryService(repository, {
  current: async () => ({ anonymousSubmissions: true, timezone: "America/Los_Angeles" }),
});
const attachments = [
  { url: `/${prefix}/photo.png`, type: "image/png", metadata: { caption: "Original" } },
  { url: `/${prefix}/note.pdf`, type: "application/pdf" },
];
try {
  const midnight = new Date("2026-01-01T07:59:59Z");
  assert.equal(publicationDate("America/Los_Angeles", midnight), "2025-12-31");
  assert.equal(publicationDate("Asia/Shanghai", midnight), "2026-01-01");
  const localDay = (record) => publicationDate("America/Los_Angeles", record.updatedAt);
  const instant = await service.create(admin, memoryInput({ title: prefix + "-date", content: "Immediate" }));
  assert.equal(instant.memoryDate, localDay(instant));
  const visitor = await service.create(anonymous, memoryInput({ title: prefix + "-date", content: "Guest" }));
  assert.equal(visitor.memoryDate, localDay(visitor));
  const dated = await service.create(admin, memoryInput({
    title: prefix + "-date", content: "Backdated", memoryDate: "2012-02-29", status: "PENDING",
  }));
  assert.equal((await service.update(admin, dated.publicId, { status: "NORMAL" })).memoryDate, "2012-02-29");
  const clearedDate = await service.update(admin, dated.publicId, { status: "NORMAL", memoryDate: null });
  assert.equal(clearedDate.memoryDate, null);
  await service.update(admin, dated.publicId, { status: "PENDING" });
  assert.equal((await service.update(admin, dated.publicId, { status: "NORMAL" })).memoryDate, null);
  const old = await repository.create({ title: prefix + "-date", content: "Undated legacy entry" });
  assert.equal((await service.update(admin, old.publicId, { content: "Revised", status: "NORMAL" })).memoryDate, null);
  const editor = {
    draftKey: randomUUID(), title: prefix, bodyMarkdown: "First text", status: "pending",
    visibility: "UNLISTED", defaultLanguage: "en", attachments: [],
  };
  let loseReply = true;
  const draftApi = async (path, options = {}) => {
    const input = options.body && JSON.parse(options.body);
    const id = path.split("/").pop();
    let saved;
    if (options.method === "POST") {
      saved = await service.create(admin, memoryInput(input));
      if (loseReply) { loseReply = false; throw new Error("Response lost"); }
    } else if (options.method === "PATCH") {
      saved = await service.update(admin, id, memoryPatchInput(input));
    } else {
      saved = await service.get(admin, id);
    }
    return { ...saved, id: saved.publicId, createdAt: saved.createdAt.toISOString(), updatedAt: saved.updatedAt.toISOString() };
  };
  await assert.rejects(syncV1Memory(draftApi, editor), /Response lost/);
  const beforeRetry = await service.get(admin, `draft_${editor.draftKey}`);
  assert.match(beforeRetry.publicId, /^[A-Za-z][A-Za-z0-9]{7}$/);
  const chosen = `t${randomBytes(6).toString("hex")}`;
  const resumed = await syncV1Memory(draftApi, { ...editor, linkId: chosen, bodyMarkdown: "Edited while offline" });
  assert.equal(resumed.id, chosen);
  assert.equal(resumed.mapId, beforeRetry.mapId);
  assert.equal(resumed.content, "Edited while offline");
  assert.equal(await service.get(anonymous, chosen), null);
  assert.equal((await service.get(admin, beforeRetry.publicId)).publicId, chosen);
  assert.equal(await db.memory.count({ where: { title: prefix } }), 1);
  await assert.rejects(syncV1Memory(draftApi, { ...editor, draftKey: randomUUID(), linkId: chosen }), error => error.code === "public_id_taken");
  await service.update(admin, chosen, { content: "Saved in another session" });
  await assert.rejects(syncV1Memory(draftApi, editor), error => error.code === "memory_changed" && error.recordId === chosen);
  assert.equal((await service.get(admin, chosen)).content, "Saved in another session");
  loseReply = true;
  const firstPublish = { ...editor, draftKey: randomUUID(), status: "published" };
  await assert.rejects(syncV1Memory(draftApi, firstPublish), /Response lost/);
  await assert.rejects(syncV1Memory(draftApi, { ...firstPublish, status: "pending" }), error => error.code === "memory_changed");
  assert.equal((await service.get(admin, `draft_${firstPublish.draftKey}`)).status, "NORMAL");

  const draft = await service.create(admin, memoryInput({
    title: prefix, content: "", status: "PENDING", visibility: "UNLISTED",
  }));
  assert.equal(draft.memoryDate, null);
  assert.equal(await service.get(anonymous, draft.publicId), null);
  await assert.rejects(
    service.update(admin, draft.publicId, { status: "NORMAL" }),
    error => error.code === "missing_content",
  );
  const competing = await Promise.allSettled(["One", "Two"].map(content =>
    service.update(admin, draft.publicId, memoryPatchInput({
      content, status: "NORMAL", expectedUpdatedAt: draft.updatedAt.toISOString(),
    })),
  ));
  assert.equal(competing.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(competing.find(result => result.status === "rejected").reason.code, "memory_changed");
  const published = await service.get(anonymous, draft.publicId);
  assert.equal(published.memoryDate, localDay(published));
  const viewed = await service.view(draft.publicId);
  assert.equal(viewed.updatedAt.toISOString(), published.updatedAt.toISOString());
  const cleared = await service.update(admin, draft.publicId, memoryPatchInput({
    status: "PENDING", content: "", expectedUpdatedAt: published.updatedAt.toISOString(),
  }));
  assert.equal(cleared.excerpt, "");
  assert.equal(cleared.viewCount, 1);
  assert.equal(await service.get(anonymous, draft.publicId), null);

  const legacyId = `m${randomBytes(10).toString("hex")}`;
  const linkMemory = await repository.create({ publicId: legacyId, title: prefix, content: "Link identity", attachments });
  const firstSlug = `s${randomBytes(6).toString("hex")}`;
  const secondSlug = `s${randomBytes(6).toString("hex")}`;
  await repository.incrementView(legacyId);
  const renamed = await repository.update(legacyId, { publicId: firstSlug });
  assert.equal(renamed.mapId, linkMemory.mapId);
  assert.equal(renamed.viewCount, 1);
  assert.deepEqual(renamed.attachments, linkMemory.attachments);
  assert.equal((await repository.get(legacyId)).publicId, firstSlug);
  await repository.update(firstSlug, { publicId: secondSlug });
  assert.equal((await repository.get(legacyId)).publicId, secondSlug);
  assert.equal((await repository.get(firstSlug)).id, linkMemory.id);
  const collision = await repository.create({ title: prefix, content: "Collision check" });
  assert.match(collision.publicId, /^[A-Za-z][A-Za-z0-9]{7}$/);
  for (const reservedId of [legacyId, firstSlug, secondSlug]) {
    await assert.rejects(repository.create({ publicId: reservedId, title: prefix, content: "Do not steal" }), error => error.code === "public_id_taken");
    await assert.rejects(repository.update(collision.publicId, { publicId: reservedId }), error => error.code === "public_id_taken");
  }
  const rolledBackId = `r${randomBytes(6).toString("hex")}`;
  await assert.rejects(repository.update(secondSlug, { publicId: rolledBackId, attachments: [{ id: "not-owned", url: "/bad.jpg" }] }), error => error.code === "invalid_attachment_id");
  assert.equal(await db.memoryLink.findUnique({ where: { publicId: rolledBackId } }), null, "A failed edit must not reserve an unused link");
  const racedId = `r${randomBytes(6).toString("hex")}`;
  const raced = await Promise.allSettled([
    repository.update(secondSlug, { publicId: racedId }),
    repository.update(collision.publicId, { publicId: racedId }),
  ]);
  assert.equal(raced.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(raced.find(r => r.status === "rejected").reason.code, "public_id_taken");
  await repository.update(legacyId, { publicId: legacyId });
  for (const visibility of ["PRIVATE", "UNLISTED"]) {
    await repository.update(legacyId, { visibility });
    const direct = await service.get(anonymous, firstSlug);
    assert.equal(direct?.publicId || null, visibility === "UNLISTED" ? legacyId : null);
    assert.ok(!(await service.list(anonymous, { q: prefix })).some(item => item.id === linkMemory.id), "Unlisted/private memories must not enter discovery");
    if (visibility === "UNLISTED") await service.view(firstSlug);
  }
  await repository.update(legacyId, { visibility: "PUBLIC", status: "ARCHIVED" });
  assert.equal(await service.get(anonymous, firstSlug), null);
  await repository.update(legacyId, { status: "NORMAL", publicId: firstSlug });
  if (process.env.I_REMEMBER_TEST_PUBLIC_URL) {
    const base = new URL(process.env.I_REMEMBER_TEST_PUBLIC_URL);
    assert.ok(["127.0.0.1", "localhost"].includes(base.hostname));
    const redirect = await fetch(new URL(`/memory/${legacyId}?ln=fr`, base), { redirect: "manual" });
    assert.equal(redirect.status, 301);
    assert.equal(redirect.headers.get("location"), `/memory/${firstSlug}?ln=fr`);
    const canonical = await fetch(new URL(`/memory/${firstSlug}`, base));
    assert.equal(canonical.status, 200);
    const canonicalUrl = (await canonical.text()).match(/<link rel="canonical" href="([^"]+)"/)[1];
    assert.equal(new URL(canonicalUrl).pathname, `/memory/${firstSlug}`);
    assert.equal((await fetch(new URL("/memory/12345", base))).status, 404);
    await repository.update(firstSlug, { visibility: "PRIVATE" });
    assert.equal((await fetch(new URL(`/memory/${legacyId}`, base), { redirect: "manual" })).status, 404);
  }
  await db.memory.deleteMany({ where: { id: { in: [linkMemory.id, collision.id] } } });
  const memory = await repository.create({
    title: prefix,
    content: "Original body",
    visibility: "PRIVATE",
    status: "NORMAL",
    attachments,
    tags: [`${prefix}旅行`, `${prefix}家人`],
  });
  const originalIds = memory.attachments.map((a) => a.id);
  const payload = v1MemoryPayload({
    publicId: memory.publicId,
    title: prefix,
    bodyMarkdown: "Edited body",
    visibility: memory.visibility,
    attachments: memory.attachments,
  });
  delete payload.publicId;
  const edited = await repository.update(memory.publicId, payload);
  assert.equal(edited.visibility, "PRIVATE");
  assert.deepEqual(
    edited.attachments.map((a) => a.id),
    originalIds,
  );
  assert.deepEqual(
    edited.attachments.map((a) => a.type),
    ["image/png", "application/pdf"],
  );
  assert.deepEqual(edited.attachments[0].metadata, { caption: "Original" });
  assert.equal(await service.get(anonymous, memory.publicId), null);
  for (const visibility of ["PRIVATE", "UNLISTED"]) {
    await repository.update(memory.publicId, { visibility, status: "PENDING" });
    const pendingPayload = v1MemoryPayload({
      publicId: memory.publicId,
      title: prefix,
      bodyMarkdown: "Edited without publishing",
      visibility,
      dbStatus: "PENDING",
    });
    delete pendingPayload.publicId;
    const saved = await service.update(admin, memory.publicId, memoryPatchInput(pendingPayload));
    assert.equal(saved.visibility, visibility);
    assert.equal(saved.status, "PENDING");
    assert.equal(await service.get(anonymous, memory.publicId), null);
  }
  await repository.archive(memory.publicId);
  assert.equal((await service.get(admin, memory.publicId)).status, "ARCHIVED");
  assert.equal(await service.get(anonymous, memory.publicId), null);
  await service.update(admin, memory.publicId, { status: "NORMAL" });
  assert.equal((await service.get(admin, memory.publicId)).visibility, "UNLISTED");
  assert.equal((await service.get(anonymous, memory.publicId)).visibility, "UNLISTED");
  await service.update(admin, memory.publicId, { status: "NORMAL", visibility: "PUBLIC" });
  assert.equal((await service.get(anonymous, memory.publicId)).status, "NORMAL");
  const attachmentPayload = v1MemoryPayload({
    publicId: memory.publicId,
    title: prefix,
    bodyMarkdown: "Edited attachments",
    visibility: "PUBLIC",
    attachmentsDirty: true,
    attachments: [
      { ...edited.attachments[0], metadata: { caption: "Updated" } },
      edited.attachments[1],
      { url: `/${prefix}/extra.txt`, type: "text/plain" },
    ],
  });
  delete attachmentPayload.publicId;
  const withExtra = await service.update(
    admin,
    memory.publicId,
    memoryPatchInput(attachmentPayload),
  );
  assert.equal(withExtra.attachments.length, 3);
  for (const original of edited.attachments) {
    const retained = withExtra.attachments.find((attachment) => attachment.id === original.id);
    assert.ok(retained, "Adding an attachment must retain the existing attachment identities");
    assert.equal(retained.createdAt.toISOString(), original.createdAt.toISOString());
    assert.equal(retained.type, original.type);
  }
  assert.deepEqual(withExtra.attachments.find((a) => a.id === originalIds[0]).metadata, {
    caption: "Updated",
  });
  const afterRemove = await service.update(
    admin,
    memory.publicId,
    memoryPatchInput({
      attachments: withExtra.attachments.filter((a) => originalIds.includes(a.id)),
    }),
  );
  assert.deepEqual(
    afterRemove.attachments.map((a) => a.id),
    originalIds,
  );
  assert.equal(await db.attachment.count({ where: { url: `/${prefix}/extra.txt` } }), 0);
  const beforeInvalid = await repository.get(memory.publicId);
  await assert.rejects(
    service.update(
      admin,
      memory.publicId,
      memoryPatchInput({
        content: "Must not be persisted",
        attachments: [{ ...afterRemove.attachments[0], id: "missing-attachment" }],
      }),
    ),
    (error) => error.code === "invalid_attachment_id",
  );
  assert.deepEqual(await repository.get(memory.publicId), beforeInvalid);
  await assert.rejects(
    service.update(
      admin,
      memory.publicId,
      memoryPatchInput({
        attachments: [afterRemove.attachments[0], afterRemove.attachments[0]],
      }),
    ),
    (error) => error.code === "invalid_attachment_id",
  );
  assert.throws(
    () => memoryPatchInput({ attachments: Array.from({ length: 25 }, () => attachments[0]) }),
    (error) => error.code === "too_many_attachments",
    "Oversized attachment arrays must fail instead of silently dropping the tail",
  );
  const tags = await repository.create({
    title: prefix,
    content: "Different Chinese tags",
    tags: [`${prefix}朋友`, `${prefix}旅行`],
  });
  assert.equal(tags.tags.length, 2);
  assert.equal(memory.tags.length, 2);
  assert.equal(new Set([...tags.tags, ...memory.tags].map((t) => t.id)).size, 3);
  await assert.rejects(
    service.update(
      admin,
      tags.publicId,
      memoryPatchInput({
        attachments: [afterRemove.attachments[0]],
      }),
    ),
    (error) => error.code === "invalid_attachment_id",
    "An attachment cannot be moved between memories by submitting another memory's ID",
  );
  assert.notEqual(tagSlug("旅行"), tagSlug("家人"));
  assert.notEqual(tagSlug("a+b"), tagSlug("a-b"));
  assert.equal(tagSlug("é"), tagSlug("e\u0301"));
  await db.tag.create({ data: { name: `${prefix}旧标签`, slug: `${prefix}-old-slug` } });
  await repository.update(memory.publicId, { tags: [`${prefix}旧标签`] });
  assert.equal(
    (await repository.get(memory.publicId)).tags[0].slug,
    `${prefix}-old-slug`,
    "Existing unique tag names must not fail after the slug fix",
  );
  const accentMemory = await repository.create({ title: `${prefix} café`, content: "A café-au-lait story. 中文旅行。", authorName: "Renée" });
  assert.ok((await service.page(anonymous, { q: `${prefix} cafe`, limit: 10 })).data.some(item => item.id === accentMemory.id));
  assert.ok((await service.page(anonymous, { q: "cafe au lait", limit: 10 })).data.some(item => item.id === accentMemory.id));
  assert.ok((await service.page(anonymous, { q: "中文旅行", limit: 10 })).data.some(item => item.id === accentMemory.id));
  await repository.update(accentMemory.publicId, { content: "The revised ending", title: `${prefix} revised` });
  assert.ok(!(await service.page(anonymous, { q: "cafe au lait", limit: 10 })).data.some(item => item.id === accentMemory.id));
  await db.memory.delete({ where: { id: accentMemory.id } });
  const previousArchive = (await repository.dashboard("UTC")).archive;
  const createdAt = new Date("2026-01-01T00:00:00Z");
  await db.memory.createMany({
    data: Array.from({ length: 405 }, (_, i) => ({
      publicId: `m${randomBytes(10).toString("hex")}`,
      mapKey: `test-map-${prefix}-${i}`,
      title: `${prefix}-${i}`,
      content: `${prefix} cursor page ${i}`,
      status: "NORMAL",
      visibility: "PUBLIC",
      createdAt,
    })),
  });
  let cursor,
    ids = [];
  do {
    const page = await service.page(anonymous, { q: `${prefix} cursor page`, limit: 200, cursor });
    assert.equal(page.pagination.total, 405);
    ids.push(...page.data.map((m) => m.publicId));
    cursor = page.pagination.nextCursor;
  } while (cursor);
  assert.equal(ids.length, 405);
  assert.equal(new Set(ids).size, 405, "Equal timestamps must neither skip nor duplicate records");
  const archive = (await repository.dashboard("UTC")).archive;
  assert.equal(archive.total - previousArchive.total, 405);
  assert.equal(archive.missing - previousArchive.missing, 405);
  if (process.env.I_REMEMBER_TEST_PUBLIC_URL) {
    const base = new URL(process.env.I_REMEMBER_TEST_PUBLIC_URL);
    assert.ok(
      ["127.0.0.1", "localhost"].includes(base.hostname),
      "Public regression endpoint must be local",
    );
    const path = `/api/search-posts/${prefix}`;
    let lastId = "",
      publicIds = [];
    do {
      const response = await fetch(new URL(`${path}${lastId ? `?lastId=${lastId}` : ""}`, base));
      assert.equal(response.status, 200);
      const posts = (await response.json()).data.posts;
      publicIds.push(...posts.map((p) => p.public_id));
      lastId = posts.length === 200 ? posts.at(-1).public_id : "";
    } while (lastId);
    assert.equal(publicIds.length, 407);
    assert.equal(new Set(publicIds).size, 407);
  }
  const search = await service.page(anonymous, { q: `${prefix} cursor page 0`, limit: 10 });
  assert.equal(search.data.length, 1);
  const previousInventory = await assets.summary();
  for (let i = 0; i < 205; i++) await assets.create({ memoryId: memory.id, url: `/${prefix}/${i}.png`, type: "image/png" });
  const inventory = await assets.summary();
  assert.equal(inventory.kinds.image.count - previousInventory.kinds.image.count, 205);
  assert.equal(inventory.unused, previousInventory.unused);
  let assetCursor,
    assetIds = [];
  do {
    const page = await assets.list(200, assetCursor);
    assetIds.push(...page);
    assetCursor = page.length === 200 ? page.at(-1).id : undefined;
  } while (assetCursor);
  const owned = assetIds.filter((a) => a.url.includes(prefix));
  assert.equal(owned.length, 208, "Detached extra files remain in the independent library");
  assert.equal(new Set(owned.map((a) => a.id)).size, 208);
  const usage = await assets.usage(owned.find(a => a.url.endsWith("/204.png")).id);
  assert.equal(usage[0].id, memory.publicId);
  console.log(
    "PostgreSQL regressions passed: short/custom IDs, alias redirects, concurrent conflicts, stable map/views/attachments, private alias protection, private/unlisted draft preservation, unchanged and edited attachment IDs/types/timestamps, attachment ownership and count validation, archive restore, Unicode/existing tags, 405 records and 208 independent media records across page boundaries",
  );
} finally {
  await db.memory.deleteMany({ where: { title: { startsWith: prefix } } });
  await db.mediaAsset.deleteMany({ where: { url: { contains: prefix } } });
  await db.tag.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.$disconnect();
}
