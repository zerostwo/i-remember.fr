import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type {
  AssetCreateInput,
  AssetRecord,
  CommentInput,
  CommentRecord,
  CommentUpdateInput,
  MenuItemInput,
  MenuItemRecord,
  MenuItemUpdateInput,
  MemoryInput,
  MemoryRecord,
  MemoryUpdateInput,
  PageInput,
  PageRecord,
  PageUpdateInput,
  SettingRecord,
  UserRecord,
} from "./domain.js";
import { createApiV1Middleware } from "./index.js";
import { JSON_BODY_LIMITS } from "./http.js";
import { REQUEST_RATE_LIMITS, resetRequestSecurityState } from "./request-security.js";
import { serveLocalAsset } from "./static-assets.js";
import { AuthService } from "./services.js";
import { totpCode } from "./auth.js";
import type {
  AssetRepository,
  CommentListQuery,
  CommentRepository,
  MenuItemRepository,
  MemoryListQuery,
  MemoryRepository,
  PageRepository,
  ReadinessRepository,
  SettingRepository,
  UserRepository,
} from "./repositories.js";
import { ApiError } from "./errors.js";
import { createPublicMemoryId, PrismaUserRepository } from "./prisma-repositories.js";
import type { StorageAdapter } from "@i-remember/storage";

function tag(name: string) {
  return {
    id: `tag-${name.toLowerCase()}`,
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  };
}

function attachments(input: MemoryInput["attachments"] = [], memoryId = "internal-1") {
  return input.map((attachment, index) => ({
    id: `attachment-${index + 1}`,
    memoryId,
    url: attachment.url,
    type: attachment.type || "application/octet-stream",
    metadata: attachment.metadata || {},
    createdAt: new Date("2026-01-02T00:00:00Z"),
  }));
}

class MemoryRepo implements MemoryRepository {
  memories: MemoryRecord[] = [
    {
      id: "internal-1",
      publicId: "pub_1",
      title: "First memory",
      content: "I remember the first test memory.",
      excerpt: "I remember the first test memory.",
      authorName: "Tester",
      visibility: "PUBLIC",
      status: "NORMAL",
      metadata: { locationName: "Test garden", imageKey: "revival-upload" },
      latitude: 40, longitude: 11,
      viewCount: 0,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-01T00:00:00Z"),
    },
  ];

  async dashboard() {
    const active = this.memories.filter(
      (m) => ["NORMAL", "PENDING"].includes(m.status) && m.metadata?.source !== "page",
    );
    const live = active.filter((m) => m.status === "NORMAL");
    const count = (status: string) => this.memories.filter((m) => m.status === status).length;
    return {
      totalMemories: this.memories.length,
      pendingMemories: count("PENDING"),
      publishedMemories: count("NORMAL"),
      archivedMemories: count("ARCHIVED"),
      rejectedMemories: count("REJECTED"),
      recentActivity: [],
      archive: {
        total: active.length,
        published: live.length,
        drafts: active.length - live.length,
        visitors: active.filter((m) => m.metadata?.source === "public-submission").length,
        opens: active.reduce((sum, m) => sum + m.viewCount, 0),
        missing: active.filter((m) => !m.memoryDate).length,
        visibility: {
          PUBLIC: live.filter((m) => m.visibility === "PUBLIC").length,
          UNLISTED: live.filter((m) => m.visibility === "UNLISTED").length,
          PRIVATE: live.filter((m) => m.visibility === "PRIVATE").length,
        },
        memoryYears: [],
        addedYears: [],
      },
    };
  }

  async list(query: MemoryListQuery) {
    return this.memories.filter((memory) => {
      if (query.status !== "all" && memory.status !== (query.status || "NORMAL")) return false;
      if (query.visibility !== "all" && memory.visibility !== (query.visibility || "PUBLIC"))
        return false;
      const q = query.q?.toLowerCase();
      const haystack = [
        memory.title,
        memory.content,
        memory.excerpt,
        ...(memory.tags || []).flatMap((item) => [item.name, item.slug]),
      ]
        .join(" ")
        .toLowerCase();
      return !q || haystack.includes(q);
    });
  }

  async count(query: MemoryListQuery) {
    return (await this.list(query)).length;
  }

  async random(exclude: string[]) { return this.memories.find(item => item.status === "NORMAL" && item.visibility === "PUBLIC" && !exclude.includes(item.publicId)) || null; }

  async get(id: string) {
    return this.memories.find((memory) => memory.publicId === id || memory.id === id) || null;
  }

  async create(input: MemoryInput) {
    const memory = {
      id: `internal-${this.memories.length + 1}`,
      publicId: input.publicId || `pub_${this.memories.length + 1}`,
      title: input.title,
      content: input.content,
      excerpt: input.content.slice(0, 220),
      authorId: input.authorId,
      authorName: input.authorName,
      visibility: input.visibility || "PUBLIC",
      status: input.status || "NORMAL",
      metadata: input.metadata || {},
      embedding: input.embedding,
      aiSummary: input.aiSummary,
      knowledgeGraph: input.knowledgeGraph,
      viewCount: 0,
      attachments: attachments(input.attachments, `internal-${this.memories.length + 1}`),
      tags: (input.tags || []).map(tag),
      createdAt: new Date("2026-01-02T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z"),
    } satisfies MemoryRecord;
    this.memories.unshift(memory);
    return memory;
  }

  async update(id: string, input: MemoryUpdateInput) {
    const memory = await this.get(id);
    assert.ok(memory);
    Object.assign(memory, input, { updatedAt: new Date("2026-01-03T00:00:00Z") });
    return memory;
  }

  async incrementView(id: string) {
    const memory = await this.get(id);
    assert.ok(memory);
    memory.viewCount += 1;
    return memory;
  }

  async archive(id: string) {
    const memory = await this.get(id);
    assert.ok(memory);
    memory.status = "ARCHIVED";
    return memory;
  }
}

class UserRepo implements UserRepository {
  users: UserRecord[] = [
    {
      id: "u1",
      email: "admin@example.com",
      passwordHash: "pbkdf2$210000$api-check-salt$v8lW0mYRgw8AS0iO9ri4qjK-jhb-r-iI6wk5xx3olII",
      role: "ADMIN",
      twoFactorEnabled: false,
      createdAt: new Date(),
    },
    {
      id: "u2",
      email: "reader@example.com",
      passwordHash: "pbkdf2$210000$api-check-salt$v8lW0mYRgw8AS0iO9ri4qjK-jhb-r-iI6wk5xx3olII",
      role: "USER",
      twoFactorEnabled: false,
      createdAt: new Date(),
    },
  ];

  async list(): Promise<UserRecord[]> {
    return this.users;
  }

  async count() {
    return (await this.list()).length;
  }

  async findByEmail(email: string) {
    return this.users.find((user) => user.email.toLowerCase() === email.toLowerCase()) || null;
  }

  async findById(id: string) {
    return this.users.find((user) => user.id === id) || null;
  }

  async create(input: {
    email: string;
    passwordHash: string;
    role: "ADMIN" | "USER" | "ANONYMOUS";
  }) {
    const user = {
      id: `u${this.users.length + 1}`,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      twoFactorEnabled: false,
      createdAt: new Date(),
    } satisfies UserRecord;
    this.users.unshift(user);
    return user;
  }

  async createFirstAdmin(input: {
    email: string;
    passwordHash: string;
    role: "ADMIN" | "USER" | "ANONYMOUS";
  }) {
    if (this.users.length) {
      throw new ApiError(409, "Admin user already exists", "admin_exists");
    }
    return this.create({ ...input, role: "ADMIN" });
  }

  async update(id: string, input: Partial<UserRecord>) {
    const user = await this.findById(id);
    assert.ok(user);
    Object.assign(user, input);
    return user;
  }
}

class PageRepo implements PageRepository {
  pages: PageRecord[] = [];

  async list(language = "en", options?: { limit: number; cursor?: string; summary?: boolean }) {
    return this.pages.filter((page) => page.language === language && (!options?.cursor || page.id > options.cursor)).sort((a, b) => a.id.localeCompare(b.id)).slice(0, options?.limit).map(page => options?.summary ? { ...page, bodyMarkdown: undefined as any } : page);
  }

  async get(slug: string, language = "en") {
    return this.pages.find((page) => page.slug === slug && page.language === language) || null;
  }

  async create(input: PageInput) {
    const page = {
      id: `page-${this.pages.length + 1}`,
      slug: input.slug,
      language: input.language || "en",
      title: input.title,
      excerpt: input.excerpt,
      bodyMarkdown: input.bodyMarkdown || "",
      status: input.status || "DRAFT",
      linkedMemoryId: input.linkedMemoryId,
      metadata: input.metadata || {},
      createdAt: new Date("2026-01-04T00:00:00Z"),
      updatedAt: new Date("2026-01-04T00:00:00Z"),
    } satisfies PageRecord;
    this.pages.unshift(page);
    return page;
  }

  async update(slug: string, input: PageUpdateInput, language = "en") {
    const page = await this.get(slug, language);
    assert.ok(page);
    Object.assign(page, input, { updatedAt: new Date("2026-01-05T00:00:00Z") });
    return page;
  }

  async archive(slug: string, language = "en") {
    return this.update(slug, { status: "ARCHIVED" }, language);
  }
}

class MenuItemRepo implements MenuItemRepository {
  items: MenuItemRecord[] = [];

  async list(language = "en") {
    return this.items.filter((item) => item.language === language);
  }

  async reorder(language: string, previous: string[], next: string[]) {
    const ids = (await this.list(language)).map(item => item.id);
    assert.deepEqual(previous, ids);
    this.items.forEach(item => { if (item.language === language) item.position = 10 * (next.indexOf(item.id) + 1); });
  }

  async create(input: MenuItemInput) {
    const item = {
      id: `menu-${this.items.length + 1}`,
      uid: input.uid || `menu-${this.items.length + 1}`,
      language: input.language || "en",
      label: input.label,
      type: input.type,
      targetValue: input.targetValue,
      url: input.url,
      position: input.position || 0,
      isVisible: input.isVisible ?? true,
      opensNewTab: input.opensNewTab ?? false,
      metadata: input.metadata || {},
      createdAt: new Date("2026-01-04T00:00:00Z"),
      updatedAt: new Date("2026-01-04T00:00:00Z"),
    } satisfies MenuItemRecord;
    this.items.push(item);
    return item;
  }

  async update(id: string, input: MenuItemUpdateInput) {
    const item = this.items.find((candidate) => candidate.id === id);
    assert.ok(item);
    Object.assign(item, input, { updatedAt: new Date("2026-01-05T00:00:00Z") });
    return item;
  }

  async delete(id: string) {
    this.items = this.items.filter((item) => item.id !== id);
  }
}

class SettingRepo implements SettingRepository {
  settings = new Map<string, SettingRecord>();

  async list() {
    return [...this.settings.values()];
  }

  async upsertMany(values: Record<string, unknown>) {
    for (const [key, value] of Object.entries(values)) {
      this.settings.set(key, {
        key,
        value,
        updatedAt: new Date("2026-01-04T00:00:00Z"),
      });
    }
    return this.list();
  }
}

class ReadinessRepo implements ReadinessRepository {
  available = true;

  async check() {
    if (!this.available) throw new Error("database unavailable");
  }
}

class CommentRepo implements CommentRepository {
  comments: CommentRecord[] = [];

  async list(query: CommentListQuery) {
    return this.comments.filter((comment) => {
      if (query.status !== "all" && comment.status !== (query.status || "PENDING")) return false;
      if (
        query.memoryId &&
        comment.memoryId !== query.memoryId &&
        comment.memoryPublicId !== query.memoryId
      ) {
        return false;
      }
      const q = query.q?.toLowerCase();
      return (
        !q ||
        [comment.authorName, comment.authorEmail, comment.content, comment.memoryTitle]
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    });
  }

  async create(input: CommentInput) {
    const comment = {
      id: `comment-${this.comments.length + 1}`,
      memoryId: "internal-1",
      memoryPublicId: input.memoryId || "pub_1",
      memoryTitle: "First memory",
      authorName: input.authorName || "Anonymous",
      authorEmail: input.authorEmail,
      content: input.content,
      status: input.status || "PENDING",
      metadata: input.metadata || {},
      createdAt: new Date("2026-01-06T00:00:00Z"),
      updatedAt: new Date("2026-01-06T00:00:00Z"),
    } satisfies CommentRecord;
    this.comments.unshift(comment);
    return comment;
  }

  async update(id: string, input: CommentUpdateInput) {
    const comment = this.comments.find((candidate) => candidate.id === id);
    assert.ok(comment);
    Object.assign(comment, input, { updatedAt: new Date("2026-01-07T00:00:00Z") });
    return comment;
  }

  async archive(id: string) {
    return this.update(id, { status: "ARCHIVED" });
  }
}

class AssetRepo implements AssetRepository {
  assets: AssetRecord[] = [
    {
      id: "a1",
      memoryId: "internal-1",
      url: "/uploads/a1.jpg",
      type: "image/jpeg",
      metadata: {},
      createdAt: new Date(),
    },
  ];

  async summary() {
    const empty = { count: 0, sample: null };
    return {
      total: this.assets.length,
      unused: 0,
      kinds: {
        image: { count: this.assets.length, sample: null },
        video: empty, live: empty, audio: empty, file: empty,
      },
    };
  }

  async list(): Promise<AssetRecord[]> {
    return this.assets;
  }
  async count() { return this.assets.length; }
  async get(id: string) { return this.assets.find(asset => asset.id === id) || null; }
  async usage() { return []; }

  async create(input: AssetCreateInput): Promise<AssetRecord> {
    if (input.memoryId === "missing") throw new ApiError(404, "Memory not found", "not_found");
    const asset = {
      id: `asset-${this.assets.length + 1}`,
      memoryId: input.memoryId,
      url: input.url,
      type: input.type,
      metadata: input.metadata || {},
      createdAt: new Date(),
    };
    this.assets.unshift(asset);
    return asset;
  }

  async deleteUnused(id: string, remove: (asset: AssetRecord) => Promise<void>) {
    const asset = await this.get(id);
    if (!asset) throw new ApiError(404, "File not found", "not_found");
    await remove(asset);
    this.assets = this.assets.filter((asset) => asset.id !== id);
  }
}

class Storage implements StorageAdapter {
  keys = new Set<string>();
  bytes = new Map<string, Buffer>();

  async upload(key: string, data: Buffer | Uint8Array | string) {
    this.keys.add(key);
    this.bytes.set(key, Buffer.from(data));
    return `/uploads/${key}`;
  }

  async delete(key: string) {
    this.keys.delete(key);
  }

  getUrl(key: string) {
    return `/uploads/${key}`;
  }
}

process.env.AUTH_SECRET = "test-secret";
delete process.env.I_REMEMBER_ANONYMOUS_SUBMISSIONS;
process.env.I_REMEMBER_DEFAULT_LANGUAGE = "en";
delete process.env.UMAMI_SRC;
delete process.env.UMAMI_WEBSITE_ID;
process.env.ADMIN_EMAIL = "admin@example.com";
process.env.ADMIN_PASSWORD = "password123456";
const storage = new Storage();
const userRepository = new UserRepo();
const settingRepository = new SettingRepo();
const readinessRepository = new ReadinessRepo();
const seedAdminSession = await new AuthService(userRepository).login({
  email: "admin@example.com",
  password: "password123456",
});
if (!("token" in seedAdminSession)) {
  throw new Error("Seed admin unexpectedly requires two-factor authentication");
}
const adminHeaders = { Authorization: `Bearer ${seedAdminSession.token}` };

const middleware = createApiV1Middleware({
  memories: new MemoryRepo(),
  users: userRepository,
  assets: new AssetRepo(),
  comments: new CommentRepo(),
  pages: new PageRepo(),
  menuItems: new MenuItemRepo(),
  settings: settingRepository,
  readiness: readinessRepository,
  storage,
});
const server = createServer((req, res) => {
  middleware(req, res, () => {
    res.statusCode = 404;
    res.end("not found");
  });
});

await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
assert.notEqual(address, null);
assert.equal(typeof address, "object");
const port = (address as AddressInfo).port;
const baseUrl = `http://127.0.0.1:${port}`;

async function json(path: string, options: RequestInit = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json();
  return { response, body };
}

for (const invalidId of ["12345", "abc", "a".repeat(33), "bad/id", "with space", "中文名字", ""]) {
  const invalidLink = await json("/api/v1/memories/pub_1", { method: "PATCH", headers: adminHeaders, body: JSON.stringify({ publicId: invalidId }) });
  assert.equal(invalidLink.response.status, 400);
  assert.equal(invalidLink.body.error.code, "invalid_public_id");
}
const originalMemory = (await json("/api/v1/memories/pub_1", { headers: adminHeaders })).body.data;
for (const invalidDate of ["2019-02-29", "2020-02-30", "0000-01-01", "2020-2-01", 20200101]) {
  const invalid = await json("/api/v1/memories/pub_1", {
    method: "PATCH", headers: adminHeaders, body: JSON.stringify({ memoryDate: invalidDate }),
  });
  assert.equal(invalid.response.status, 400);
  assert.equal(invalid.body.error.code, "invalid_memory_date");
}
const dated = await json("/api/v1/memories/pub_1", {
  method: "PATCH", headers: adminHeaders, body: JSON.stringify({ memoryDate: "2020-02-29" }),
});
assert.equal(dated.body.data.memoryDate, "2020-02-29");
assert.equal(dated.body.data.createdAt, originalMemory.createdAt);
assert.equal((await json("/api/v1/memories/pub_1")).body.data.memoryDate, undefined);
const clearedDate = await json("/api/v1/memories/pub_1", {
  method: "PATCH", headers: adminHeaders, body: JSON.stringify({ memoryDate: null }),
});
assert.equal(clearedDate.body.data.memoryDate, null);

const anonymousRename = await json("/api/v1/memories/pub_1", { method: "PATCH", body: JSON.stringify({ publicId: "first-snow" }) });
assert.equal(anonymousRename.response.status, 401);
const generatedPublicIds = new Set(Array.from({ length: 32 }, createPublicMemoryId));
assert.equal(generatedPublicIds.size, 32);
for (const publicId of generatedPublicIds) {
  assert.match(publicId, /^[A-Za-z][A-Za-z0-9]{7}$/);
}

const firstAdminTransactionSteps: string[] = [];
let firstAdminTransactionIsolation = "";
const transactionalUsers = new PrismaUserRepository({
  $transaction: async (
    task: (transaction: Record<string, unknown>) => Promise<unknown>,
    options: { isolationLevel: string },
  ) => {
    firstAdminTransactionIsolation = options.isolationLevel;
    return task({
      bootstrapClaim: {
        create: async () => {
          firstAdminTransactionSteps.push("claim:create");
        },
        update: async () => {
          firstAdminTransactionSteps.push("claim:update");
        },
      },
      user: {
        count: async () => {
          firstAdminTransactionSteps.push("user:count");
          return 0;
        },
        create: async () => {
          firstAdminTransactionSteps.push("user:create");
          return {
            id: "transaction-admin",
            email: "transaction@example.com",
            passwordHash: "hash",
            role: "ADMIN",
            twoFactorSecret: null,
            twoFactorEnabled: false,
            twoFactorRecoveryCodes: null,
            createdAt: new Date("2026-01-01T00:00:00Z"),
          };
        },
      },
    });
  },
} as never);
const transactionAdmin = await transactionalUsers.createFirstAdmin({
  email: "transaction@example.com",
  passwordHash: "hash",
  role: "ADMIN",
});
assert.equal(transactionAdmin.id, "transaction-admin");
assert.equal(firstAdminTransactionIsolation, "Serializable");
assert.deepEqual(firstAdminTransactionSteps, [
  "claim:create",
  "user:count",
  "user:create",
  "claim:update",
]);
const duplicateClaimUsers = new PrismaUserRepository({
  $transaction: async () => {
    throw Object.assign(new Error("duplicate claim"), { code: "P2002" });
  },
} as never);
await assert.rejects(
  duplicateClaimUsers.createFirstAdmin({
    email: "duplicate@example.com",
    passwordHash: "hash",
    role: "ADMIN",
  }),
  (error: unknown) => error instanceof ApiError && error.code === "admin_exists",
);

const ready = await json("/readyz");
assert.equal(ready.response.status, 200);
assert.deepEqual(ready.body, { ok: true, service: "api", database: "ready" });
readinessRepository.available = false;
const notReady = await json("/readyz");
assert.equal(notReady.response.status, 503);
assert.equal(notReady.body.database, "unavailable");
readinessRepository.available = true;

const publicSettings = await json("/api/v1/public/settings");
assert.equal(publicSettings.response.status, 200);
assert.equal(publicSettings.response.headers.get("x-robots-tag"), "noindex, nofollow");
assert.equal(publicSettings.body.data.siteName, "I remember,");
assert.equal(publicSettings.body.data.siteTitle, "Songqi Duan | 段松岐");
assert.equal(publicSettings.body.data.siteDescription, "A quiet place for the moments we might one day forget.");
assert.equal(publicSettings.body.data.canonicalUrl, "https://songqi.org");
assert.equal(publicSettings.body.data.timezone, "Asia/Shanghai");
assert.equal(publicSettings.body.data.defaultLanguage, "en");
assert.equal(publicSettings.body.data.anonymousSubmissions, false);
assert.equal(publicSettings.body.data.memorySharing, false);
assert.equal(publicSettings.body.data.memoryNavigation, false);
assert.deepEqual(publicSettings.body.data.tracking, {
  enabled: false,
  umamiSrc: "",
  umamiWebsiteId: "",
});

// Search identity is persisted, clearable, and independent of account details.
for (const canonicalUrl of ["javascript:alert(1)", "https://example.org/path", "https://user:pass@example.org", "https://example.org/?q=1"]) {
  const invalidSeo = await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify({ canonicalUrl }) });
  assert.equal(invalidSeo.response.status, 400);
}
const oversizedSeo = await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify({ ownerName: "x".repeat(121) }) });
assert.equal(oversizedSeo.response.status, 400);
const customSeo = await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify({ memoryNavigation: true, memorySharing: true, siteName: "Alex’s archive", canonicalUrl: "https://example.org/", ownerName: "Alex Example", ownerAlternateName: "", siteDescription: "Another personal archive" }) });
assert.equal(customSeo.response.status, 200);
const savedSeo = (await json("/api/v1/public/settings")).body.data;
assert.equal(savedSeo.memorySharing, true);
assert.equal(savedSeo.memoryNavigation, true);
assert.equal(savedSeo.siteName, "Alex’s archive");
assert.equal(savedSeo.siteTitle, publicSettings.body.data.siteTitle);
assert.equal(savedSeo.canonicalUrl, "https://example.org");
assert.equal(savedSeo.ownerName, "Alex Example");
assert.equal(savedSeo.ownerAlternateName, "");
assert.equal(savedSeo.siteDescription, "Another personal archive");
await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify(publicSettings.body.data) });
assert.equal((await json("/api/v1/public/settings")).body.data.memoryNavigation, false);

const defaultDisabledSubmission = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Disabled by default", content: "Must not publish" }),
});
assert.equal(defaultDisabledSubmission.response.status, 403);
assert.equal(defaultDisabledSubmission.body.error.code, "anonymous_submissions_disabled");
await json("/api/v1/settings", {
  method: "PUT",
  headers: adminHeaders,
  body: JSON.stringify({ anonymousSubmissions: true }),
});

const oversizedJson = await json("/api/v1/agent", {
  method: "POST",
  body: JSON.stringify({ query: "x".repeat(JSON_BODY_LIMITS.standardBytes) }),
});
assert.equal(oversizedJson.response.status, 413);
assert.equal(oversizedJson.body.error.code, "request_too_large");

assert.equal((await json("/api/v1/memories")).body.data[0].id, "pub_1");
assert.equal((await json("/api/v1/search?q=first")).body.data.length, 1);
assert.equal((await json("/api/v1/memories/pub_1")).body.data.title, "First memory");

const publicDetail = (await json("/api/v1/memories/pub_1")).body.data;
const cardList = (await json("/api/v1/memories?view=card")).body.data;
for (const dto of [publicDetail, cardList[0], (await json("/api/v1/search?q=first")).body.data[0]]) {
  assert.equal(dto.metadata.imageKey, "revival-upload");
  assert.equal(dto.metadata.locationName, undefined);
  assert.equal(dto.latitude, undefined);
  assert.equal(dto.longitude, undefined);
}
assert.equal(cardList[0].preview.text, publicDetail.content);
assert.equal((await json("/api/v1/memories/pub_1", { headers: adminHeaders })).body.data.metadata.locationName, "Test garden");

const contactSetting = await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify({ publicContact: "editor@example.test" }) });
assert.equal(contactSetting.response.status, 200);
assert.equal((await json("/api/v1/public/settings")).body.data.publicContact, "editor@example.test");

const invalidMemoryLimit = await json("/api/v1/memories?limit=abc");
assert.equal(invalidMemoryLimit.response.status, 400);
assert.equal(invalidMemoryLimit.body.error.code, "invalid_limit");

const agent = await json("/api/v1/agent", {
  method: "POST",
  body: JSON.stringify({ query: "first", limit: 3 }),
});
assert.equal(agent.response.status, 200);
assert.equal(agent.body.data.citations[0].id, "pub_1");
assert.equal(agent.body.data.citations[0].url, "/memory/pub_1");

const invalidAgentLimit = await json("/api/v1/agent", {
  method: "POST",
  body: JSON.stringify({ query: "first", limit: "abc" }),
});
assert.equal(invalidAgentLimit.response.status, 400);
assert.equal(invalidAgentLimit.body.error.code, "invalid_limit");

const emptyAgent = await json("/api/v1/agent", {
  method: "POST",
  body: JSON.stringify({ query: "" }),
});
assert.equal(emptyAgent.response.status, 400);

const invalidLatitude = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Bad coordinate", content: "Invalid", latitude: 91 }),
});
assert.equal(invalidLatitude.response.status, 400);
assert.equal(invalidLatitude.body.error.code, "invalid_latitude");

const memoryMarkdown = "# Created\n\n" + "完整回忆 with emoji 🌌\n\n".repeat(20000) + "END";
const anonymousAuthor = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Spoofed", content: "Nope", authorId: "u1" }),
});
assert.equal(anonymousAuthor.response.status, 401);

const anonymousLegacyId = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Legacy", content: "Nope", legacyId: 9002 }),
});
assert.equal(anonymousLegacyId.response.status, 400);
assert.equal(anonymousLegacyId.body.error.code, "unsupported_legacy_id");

const anonymousAiFields = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "AI", content: "Nope", aiSummary: "private" }),
});
assert.equal(anonymousAiFields.response.status, 401);

const crossSiteSubmission = await json("/api/v1/memories", {
  method: "POST",
  headers: { Origin: "https://attacker.example" },
  body: JSON.stringify({ title: "Cross site", content: "Nope" }),
});
assert.equal(crossSiteSubmission.response.status, 403);
assert.equal(crossSiteSubmission.body.error.code, "cross_site_request");

const anonymousSubmission = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({
    title: "Anonymous",
    content: "Anonymous submission publishes immediately.",
    authorName: "Visitor",
    visibility: "PRIVATE",
  }),
});
assert.equal(anonymousSubmission.response.status, 201);
assert.equal(anonymousSubmission.body.data.status, "NORMAL");
assert.equal(anonymousSubmission.body.data.visibility, "PUBLIC");
assert.equal(anonymousSubmission.body.data.authorName, "Visitor");
assert.equal(anonymousSubmission.body.data.metadata.source, "public-submission");
const publicAfterAnonymous = await json("/api/v1/memories");
assert.equal(
  publicAfterAnonymous.body.data.some(
    (memory: { id: string }) => memory.id === anonymousSubmission.body.data.id,
  ),
  true,
);
const anonymousSearch = await json("/api/v1/search?q=immediately");
assert.equal(anonymousSearch.body.data[0].id, anonymousSubmission.body.data.id);

const anonymousPendingCreate = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Pending", content: "Nope", status: "PENDING" }),
});
assert.equal(anonymousPendingCreate.response.status, 401);

await json("/api/v1/settings", {
  method: "PUT",
  headers: adminHeaders,
  body: JSON.stringify({ anonymousSubmissions: false }),
});
const disabledAnonymousSubmission = await json("/api/v1/memories", {
  method: "POST",
  body: JSON.stringify({ title: "Disabled", content: "No anonymous posts" }),
});
assert.equal(disabledAnonymousSubmission.response.status, 403);
assert.equal(disabledAnonymousSubmission.body.error.code, "anonymous_submissions_disabled");
const disabledPublicSettings = await json("/api/v1/public/settings");
assert.equal(disabledPublicSettings.body.data.anonymousSubmissions, false);
await json("/api/v1/settings", {
  method: "PUT",
  headers: adminHeaders,
  body: JSON.stringify({ anonymousSubmissions: true }),
});

const created = await json("/api/v1/memories", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    title: "New",
    content: memoryMarkdown,
    publicId: "m00000000000000000001",
    authorId: "u1",
    embedding: [0.1, 0.2],
    aiSummary: "API-created memory summary",
    knowledgeGraph: { nodes: ["memory"] },
    tags: ["Paris", "Archive"],
    attachments: [{ url: "/uploads/new.jpg", type: "image/jpeg" }],
  }),
});
assert.equal(created.response.status, 201);
assert.equal(created.body.data.id, "m00000000000000000001");
assert.equal(created.body.data.status, "NORMAL");
assert.equal(created.body.data.legacyId, undefined);
assert.equal(created.body.data.authorId, "u1");
assert.equal(created.body.data.content, memoryMarkdown);
const longUpdate = await json(`/api/v1/memories/${created.body.data.id}`, {
  method: "PATCH", headers: adminHeaders, body: JSON.stringify({ content: memoryMarkdown + " updated" }),
});
assert.equal(longUpdate.response.status, 200);
assert.equal(longUpdate.body.data.content, memoryMarkdown + " updated");
assert.equal((await json(`/api/v1/memories/${created.body.data.id}`)).body.data.content, memoryMarkdown + " updated");

assert.deepEqual(created.body.data.embedding, [0.1, 0.2]);
assert.equal(created.body.data.aiSummary, "API-created memory summary");
assert.equal(created.body.data.knowledgeGraph.nodes[0], "memory");
assert.deepEqual(
  created.body.data.tags.map((item: { name: string }) => item.name),
  ["Paris", "Archive"],
);
assert.equal(created.body.data.attachments[0].url, "/uploads/new.jpg");

const publicPublishedDetail = await json(`/api/v1/memories/${created.body.data.id}`);
assert.equal(publicPublishedDetail.response.status, 200);

const adminPublishedDetail = await json(`/api/v1/memories/${created.body.data.id}`, {
  headers: adminHeaders,
});
assert.equal(adminPublishedDetail.response.status, 200);

const invalidLongitude = await json(`/api/v1/memories/${created.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ longitude: -181 }),
});
assert.equal(invalidLongitude.response.status, 400);
assert.equal(invalidLongitude.body.error.code, "invalid_longitude");

const tooManyAttachments = await json(`/api/v1/memories/${created.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({
    attachments: Array.from({ length: 25 }, (_, index) => ({
      url: `/uploads/attachment-${index}.png`,
      type: "image/png",
    })),
  }),
});
assert.equal(tooManyAttachments.response.status, 400);
assert.equal(tooManyAttachments.body.error.code, "too_many_attachments");

const invalidAttachmentId = await json(`/api/v1/memories/${created.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ attachments: [{ id: "../other", url: "/uploads/new.jpg" }] }),
});
assert.equal(invalidAttachmentId.response.status, 400);
assert.equal(invalidAttachmentId.body.error.code, "invalid_attachment_id");
const afterInvalidAttachments = await json(`/api/v1/memories/${created.body.data.id}`, {
  headers: adminHeaders,
});
assert.deepEqual(afterInvalidAttachments.body.data.attachments, created.body.data.attachments);

const publicAfterCreate = await json("/api/v1/memories");
assert.equal(
  publicAfterCreate.body.data.some((memory: { id: string }) => memory.id === created.body.data.id),
  true,
);

const anonymousPending = await json("/api/v1/memories?status=PENDING");
assert.equal(anonymousPending.response.status, 401);
for (const filter of [
  "sort=updated_desc", "submissions=true", "submissions=exclude", "active=true",
  "memoryYear=missing", "memoryYear=2017", "addedYear=2025",
]) {
  const url = "/api/v1/memories?" + filter;
  assert.equal((await json(url)).response.status, 401);
  assert.equal((await json("/api/v1/search?q=archive&" + filter)).response.status, 401);
  assert.equal((await json(url, { headers: adminHeaders })).response.status, 200);
}

for (const filter of ["memoryYear=0000", "memoryYear=2017-03", "addedYear=missing", "addedYear="]) {
  assert.equal((await json("/api/v1/memories?" + filter, { headers: adminHeaders })).response.status, 400);
}

const adminPending = await json("/api/v1/memories?status=PENDING", {
  headers: adminHeaders,
});
assert.equal(adminPending.response.status, 200);
assert.equal(adminPending.body.data.length, 0);

const legacyQuery = await json("/api/v1/memories?legacyId=9001", {
  headers: adminHeaders,
});
assert.equal(legacyQuery.response.status, 400);
assert.equal(legacyQuery.body.error.code, "unsupported_legacy_id");

const moderated = await json(`/api/v1/memories/${created.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ status: "NORMAL", authorId: "u2" }),
});
assert.equal(moderated.response.status, 200);
assert.equal(moderated.body.data.status, "NORMAL");
assert.equal(moderated.body.data.authorId, "u2");
const searchArchive = await json("/api/v1/search?q=Archive");
assert.equal(searchArchive.body.data[0].id, created.body.data.id);
assert.equal(searchArchive.body.data[0].legacyId, undefined);

const unauthorized = await json("/api/v1/users");
assert.equal(unauthorized.response.status, 401);

const rawSecretBypass = await json("/api/v1/users", {
  headers: { Authorization: "Bearer test-secret" },
});
assert.equal(rawSecretBypass.response.status, 401);

const authorized = await json("/api/v1/users", {
  headers: adminHeaders,
});
assert.equal(authorized.response.status, 200);
assert.equal(authorized.body.data[0].role, "ADMIN");
assert.equal(authorized.body.data[0].passwordHash, undefined);

const configuredAuthStatus = await json("/api/v1/auth/status");
assert.deepEqual(configuredAuthStatus.body.data, {
  needsSetup: false,
});

const loggedIn = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin@example.com", password: "password123456" }),
});
assert.equal(loggedIn.response.status, 200);
assert.equal(loggedIn.body.data.user.role, "ADMIN");
assert.notEqual(loggedIn.body.data.token, "test-secret");

const tokenAuthorized = await json("/api/v1/users", {
  headers: { Authorization: `Bearer ${loggedIn.body.data.token}` },
});
assert.equal(tokenAuthorized.response.status, 200);
assert.equal(tokenAuthorized.body.data[0].email, "admin@example.com");

const account = await json("/api/v1/auth/account", {
  headers: { Authorization: `Bearer ${loggedIn.body.data.token}` },
});
assert.equal(account.response.status, 200);
assert.equal(account.body.data.email, "admin@example.com");
assert.equal(account.body.data.passwordHash, undefined);
assert.equal(account.body.data.twoFactorEnabled, false);

const badAccountUpdate = await json("/api/v1/auth/account", {
  method: "PATCH",
  headers: { Authorization: `Bearer ${loggedIn.body.data.token}` },
  body: JSON.stringify({
    email: "admin@example.com",
    currentPassword: "wrong-password",
  }),
});
assert.equal(badAccountUpdate.response.status, 401);

const updatedAccount = await json("/api/v1/auth/account", {
  method: "PATCH",
  headers: { Authorization: `Bearer ${loggedIn.body.data.token}` },
  body: JSON.stringify({
    email: "admin-updated@example.com",
    currentPassword: "password123456",
    newPassword: "password123456789",
  }),
});
assert.equal(updatedAccount.response.status, 200);
assert.equal(updatedAccount.body.data.account.email, "admin-updated@example.com");
assert.equal(typeof updatedAccount.body.data.token, "string");

const reloggedIn = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin-updated@example.com", password: "password123456789" }),
});
assert.equal(reloggedIn.response.status, 200);
const adminToken = reloggedIn.body.data.token;
assert.equal((await json("/api/v1/users", { headers: adminHeaders })).response.status, 401, "Password changes revoke existing sessions");
adminHeaders.Authorization = `Bearer ${adminToken}`;
assert.equal((await json("/api/v1/settings", { method: "PUT", headers: adminHeaders, body: JSON.stringify({ timezone: "Asia/Shangai" }) })).response.status, 400);


const twoFactorSetup = await json("/api/v1/auth/2fa/setup", {
  method: "POST",
  headers: { Authorization: `Bearer ${adminToken}` },
  body: JSON.stringify({ currentPassword: "password123456789" }),
});
assert.equal(twoFactorSetup.response.status, 200);
assert.match(twoFactorSetup.body.data.secret, /^[A-Z2-7]+$/);
assert.match(twoFactorSetup.body.data.otpauthUrl, /^otpauth:\/\/totp\//);

const badTwoFactorSetup = await json("/api/v1/auth/2fa/setup", {
  method: "POST",
  headers: { Authorization: `Bearer ${adminToken}` },
  body: JSON.stringify({ currentPassword: "wrong-password" }),
});
assert.equal(badTwoFactorSetup.response.status, 401);

const badTwoFactor = await json("/api/v1/auth/2fa/enable", {
  method: "POST",
  headers: { Authorization: `Bearer ${adminToken}` },
  body: JSON.stringify({ totp: "000000" }),
});
assert.equal(badTwoFactor.response.status, 401);

const enabledTwoFactor = await json("/api/v1/auth/2fa/enable", {
  method: "POST",
  headers: { Authorization: `Bearer ${adminToken}` },
  body: JSON.stringify({ totp: totpCode(twoFactorSetup.body.data.secret) }),
});
assert.equal(enabledTwoFactor.response.status, 200);
assert.equal(enabledTwoFactor.body.data.account.twoFactorEnabled, true);
assert.equal(enabledTwoFactor.body.data.recoveryCodes.length, 10);

const setupWhileEnabled = await json("/api/v1/auth/2fa/setup", {
  method: "POST",
  headers: { Authorization: `Bearer ${adminToken}` },
  body: JSON.stringify({ currentPassword: "password123456789" }),
});
assert.equal(setupWhileEnabled.response.status, 409);

const twoFactorRequiredLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin-updated@example.com", password: "password123456789" }),
});
assert.equal(twoFactorRequiredLogin.response.status, 200);
assert.equal(twoFactorRequiredLogin.body.data.requiresTwoFactor, true);
assert.equal(twoFactorRequiredLogin.body.data.token, undefined);

const twoFactorLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({
    email: "admin-updated@example.com",
    password: "password123456789",
    totp: totpCode(twoFactorSetup.body.data.secret),
  }),
});
assert.equal(twoFactorLogin.response.status, 200);
assert.equal(typeof twoFactorLogin.body.data.token, "string");

const recoveryLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({
    email: "admin-updated@example.com",
    password: "password123456789",
    totp: enabledTwoFactor.body.data.recoveryCodes[0],
  }),
});
assert.equal(recoveryLogin.response.status, 200);

const reusedRecoveryLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({
    email: "admin-updated@example.com",
    password: "password123456789",
    totp: enabledTwoFactor.body.data.recoveryCodes[0],
  }),
});
assert.equal(reusedRecoveryLogin.response.status, 401);

const disabledTwoFactor = await json("/api/v1/auth/2fa/disable", {
  method: "POST",
  headers: { Authorization: `Bearer ${twoFactorLogin.body.data.token}` },
  body: JSON.stringify({ totp: totpCode(twoFactorSetup.body.data.secret) }),
});
assert.equal(disabledTwoFactor.response.status, 200);
assert.equal(disabledTwoFactor.body.data.account.twoFactorEnabled, false);

const failedLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin@example.com", password: "wrong-password" }),
});
assert.equal(failedLogin.response.status, 401);

const setupConflict = await json("/api/v1/auth/setup", {
  method: "POST",
  body: JSON.stringify({ email: "new-admin@example.com", password: "password123456" }),
});
assert.equal(setupConflict.response.status, 409);
assert.equal(setupConflict.body.error.code, "admin_exists");

const setupHeaderConflict = await json("/api/v1/auth/setup", {
  method: "POST",
  headers: { "X-I-Remember-Setup-Token": "ignored-legacy-value" },
  body: JSON.stringify({ email: "new-admin@example.com", password: "password123456" }),
});
assert.equal(setupHeaderConflict.response.status, 409);
assert.equal(setupHeaderConflict.body.error.code, "admin_exists");

resetRequestSecurityState();
for (let attempt = 0; attempt < REQUEST_RATE_LIMITS.setup.limit; attempt += 1) {
  const existingAdminSetup = await json("/api/v1/auth/setup", {
    method: "POST",
    body: JSON.stringify({
      email: "new-admin@example.com",
      password: "password123456",
    }),
  });
  assert.equal(existingAdminSetup.response.status, 409);
}
const rateLimitedSetup = await json("/api/v1/auth/setup", {
  method: "POST",
  body: JSON.stringify({
    email: "new-admin@example.com",
    password: "password123456",
  }),
});
assert.equal(rateLimitedSetup.response.status, 429);
assert.equal(rateLimitedSetup.body.error.code, "rate_limited");
resetRequestSecurityState();

const emptyUsers = new UserRepo();
emptyUsers.users = [];
const emptyAuth = new AuthService(emptyUsers);
await assert.rejects(
  emptyAuth.setup({
    email: "First-Admin@Example.com",
    password: "1234567",
  }),
  (error: unknown) => error instanceof ApiError && error.code === "weak_password",
);
const emptyStatus = await emptyAuth.status();
assert.deepEqual(emptyStatus, { needsSetup: true });
const firstAdmin = await emptyAuth.setup({
  email: "First-Admin@Example.com",
  password: "981211@Dd",
});
assert.equal(firstAdmin.user.email, "first-admin@example.com");
assert.equal(firstAdmin.user.role, "ADMIN");
assert.equal(emptyUsers.users.length, 1);
assert.equal(emptyUsers.users[0].passwordHash.startsWith("pbkdf2$210000$"), true);
const supportedPasswordLogin = await emptyAuth.login({
  email: "first-admin@example.com",
  password: "981211@Dd",
});
assert.equal("token" in supportedPasswordLogin, true);
await assert.rejects(
  emptyAuth.setup({
    email: "second-admin@example.com",
    password: "correct horse battery staple",
  }),
  (error: unknown) => error instanceof ApiError && error.code === "admin_exists",
);

const userLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "reader@example.com", password: "password123456" }),
});
assert.equal(userLogin.response.status, 200);
assert.equal(userLogin.body.data.user.role, "USER");
assert.equal(userLogin.body.data.user.id, "u2");

const userBlockedFromAdmin = await json("/api/v1/users", {
  headers: { Authorization: `Bearer ${userLogin.body.data.token}` },
});
assert.equal(userBlockedFromAdmin.response.status, 403);

const userSpoofedAuthor = await json("/api/v1/memories", {
  method: "POST",
  headers: { Authorization: `Bearer ${userLogin.body.data.token}` },
  body: JSON.stringify({ title: "Spoofed", content: "Nope", authorId: "u1" }),
});
assert.equal(userSpoofedAuthor.response.status, 403);

const userDraftKey = await json("/api/v1/memories", {
  method: "POST",
  headers: { Authorization: `Bearer ${userLogin.body.data.token}` },
  body: JSON.stringify({ title: "Reader", content: "A memory", draftKey: "a00b282a-32b9-4b3e-a280-82bf51539491" }),
});
assert.equal(userDraftKey.response.status, 403);

const userLegacyId = await json("/api/v1/memories", {
  method: "POST",
  headers: { Authorization: `Bearer ${userLogin.body.data.token}` },
  body: JSON.stringify({ title: "Legacy", content: "Nope", legacyId: 9002 }),
});
assert.equal(userLegacyId.response.status, 400);
assert.equal(userLegacyId.body.error.code, "unsupported_legacy_id");

const unauthorizedPages = await json("/api/v1/pages");
assert.equal(unauthorizedPages.response.status, 401);

const unauthorizedComments = await json("/api/v1/comments");
assert.equal(unauthorizedComments.response.status, 401);

const createdComment = await json("/api/v1/comments", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    memoryId: "pub_1",
    authorName: "Reader",
    content: "A pending comment\n\nSecond line",
  }),
});
assert.equal(createdComment.response.status, 201);
assert.equal(createdComment.body.data.status, "PENDING");
assert.equal(createdComment.body.data.memoryId, "pub_1");
assert.equal(createdComment.body.data.content, "A pending comment\n\nSecond line");

const listedComments = await json("/api/v1/comments?status=all&q=reader", {
  headers: adminHeaders,
});
assert.equal(listedComments.body.data[0].id, createdComment.body.data.id);

const invalidCommentLimit = await json("/api/v1/comments?limit=abc", {
  headers: adminHeaders,
});
assert.equal(invalidCommentLimit.response.status, 400);
assert.equal(invalidCommentLimit.body.error.code, "invalid_limit");

const approvedComment = await json(`/api/v1/comments/${createdComment.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ status: "NORMAL" }),
});
assert.equal(approvedComment.body.data.status, "NORMAL");

const archivedComment = await json(`/api/v1/comments/${createdComment.body.data.id}`, {
  method: "DELETE",
  headers: adminHeaders,
});
assert.equal(archivedComment.body.data.status, "ARCHIVED");

const invalidPageSlug = await json("/api/v1/pages", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    slug: "../bad",
    title: "Bad",
  }),
});
assert.equal(invalidPageSlug.response.status, 400);
assert.equal(invalidPageSlug.body.error.code, "invalid_page_slug");

const invalidPagePath = await json("/api/v1/pages/..%2Fbad", {
  headers: adminHeaders,
});
assert.equal(invalidPagePath.response.status, 400);
assert.equal(invalidPagePath.body.error.code, "invalid_page_slug");

const createdPage = await json("/api/v1/pages", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    slug: "about",
    title: "About",
    bodyMarkdown: memoryMarkdown,
    status: "DRAFT",
  }),
});
assert.equal(createdPage.response.status, 201);
assert.equal(createdPage.body.data.slug, "about");
assert.equal(createdPage.body.data.bodyMarkdown, memoryMarkdown);

const invalidPageRename = await json("/api/v1/pages/about", {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ slug: "Bad Slug" }),
});
assert.equal(invalidPageRename.response.status, 400);
assert.equal(invalidPageRename.body.error.code, "invalid_page_slug");

const updatedPage = await json("/api/v1/pages/about", {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ status: "PUBLISHED", metadata: { footer: true }, bodyMarkdown: memoryMarkdown + " page" }),
});
assert.equal(updatedPage.body.data.status, "PUBLISHED");
assert.equal(updatedPage.body.data.bodyMarkdown, memoryMarkdown + " page");
assert.equal(updatedPage.body.data.metadata.footer, true);

const listedPages = await json("/api/v1/pages", {
  headers: adminHeaders,
});
assert.equal(listedPages.body.data[0].slug, "about");

const createdMenuItem = await json("/api/v1/menu-items", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    label: "About",
    type: "PAGE",
    targetValue: "about",
    position: 10,
  }),
});
assert.equal(createdMenuItem.response.status, 201);
assert.equal(createdMenuItem.body.data.type, "PAGE");

const createdSoundItem = await json("/api/v1/menu-items", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    label: "Sound",
    type: "SOUND",
    position: 20,
  }),
});
assert.equal(createdSoundItem.response.status, 201);
assert.equal(createdSoundItem.body.data.type, "SOUND");

const orderIds = [createdMenuItem.body.data.id, createdSoundItem.body.data.id];
for (const [next, status] of [[[orderIds[0], orderIds[0]], 400], [[...orderIds].reverse(), 200]] as const) {
  const result = await json("/api/v1/menu-items/reorder", {
    method: "POST", headers: adminHeaders, body: JSON.stringify({ previous: orderIds, next }),
  });
  assert.equal(result.response.status, status);
}

const updatedMenuItem = await json(`/api/v1/menu-items/${createdMenuItem.body.data.id}`, {
  method: "PATCH",
  headers: adminHeaders,
  body: JSON.stringify({ label: "About us", opensNewTab: true }),
});
assert.equal(updatedMenuItem.body.data.label, "About us");
assert.equal(updatedMenuItem.body.data.opensNewTab, true);

const publicMenu = await json("/api/v1/public/menu?language=en");
assert.equal(publicMenu.response.status, 200);
assert.equal(publicMenu.body.data.items[0].label, "About us");

const publicMenuTarget = await json(
  `/api/v1/public/menu-target/${createdMenuItem.body.data.id}?language=en`,
);
assert.equal(publicMenuTarget.response.status, 200);
assert.equal(publicMenuTarget.body.data.page.title, "About");
assert.equal(publicMenuTarget.body.data.page.status, "PUBLISHED");

const savedSettings = await json("/api/v1/settings", {
  method: "PUT",
  headers: adminHeaders,
  body: JSON.stringify({
    defaultLanguage: "en",
    tracking: { enabled: true, provider: "umami" },
  }),
});
assert.equal(savedSettings.body.data.defaultLanguage, "en");
assert.equal(savedSettings.body.data.tracking.provider, "umami");

const listedSettings = await json("/api/v1/settings", {
  headers: adminHeaders,
});
assert.equal(listedSettings.body.data.tracking.enabled, true);

const deletedMenuItem = await json(`/api/v1/menu-items/${createdMenuItem.body.data.id}`, {
  method: "DELETE",
  headers: adminHeaders,
});
assert.equal(deletedMenuItem.body.data.deleted, true);
const deletedSoundItem = await json(`/api/v1/menu-items/${createdSoundItem.body.data.id}`, {
  method: "DELETE",
  headers: adminHeaders,
});
assert.equal(deletedSoundItem.body.data.deleted, true);

const unauthorizedDashboard = await json("/api/v1/dashboard");
assert.equal(unauthorizedDashboard.response.status, 401);

const dashboard = await json("/api/v1/dashboard", {
  headers: adminHeaders,
});
assert.equal(dashboard.response.status, 200);
assert.equal(dashboard.body.data.totalUsers, 2);
assert.equal(dashboard.body.data.totalMemories, 3);
assert.equal(dashboard.body.data.pendingMemories, 0);
assert.equal(dashboard.body.data.publishedMemories, 3);
assert.equal(dashboard.body.data.archive.total, 3);
assert.equal(dashboard.body.data.archive.media.total, 1);
for (const filter of ["used=true&unused=true", "sort=unrecognized"]) {
  assert.equal((await json("/api/v1/assets?" + filter, { headers: adminHeaders })).response.status, 400);
}

const userAuthoredMemory = await json("/api/v1/memories", {
  method: "POST",
  headers: { Authorization: `Bearer ${userLogin.body.data.token}` },
  body: JSON.stringify({ title: "Reader", content: "Own memory", authorId: "u2" }),
});
assert.equal(userAuthoredMemory.response.status, 201);
assert.equal(userAuthoredMemory.body.data.authorId, "u2");

const uploaded = await json("/api/v1/assets", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    key: "admin/asset-test.txt",
    memoryId: created.body.data.id,
    contentBase64: Buffer.from("asset smoke").toString("base64"),
    contentType: "text/plain",
  }),
});
assert.equal(uploaded.response.status, 201);
assert.equal(uploaded.body.data.url, "/uploads/admin/asset-test.txt");
assert.equal(uploaded.body.data.memoryId, created.body.data.id);

const privateImage = await sharp({ create: { width: 40, height: 60, channels: 3, background: "#778899" } })
  .withExif({ IFD0: { Make: "PRIVATE-CAMERA", Artist: "PRIVATE-OWNER" }, IFD2: { DateTimeOriginal: "2020:01:02 03:04:05" } }).jpeg().toBuffer();
const sanitizedUpload = await json("/api/v1/assets", { method: "POST", headers: adminHeaders,
  body: JSON.stringify({ key: "admin/privacy.jpg", contentBase64: privateImage.toString("base64"), contentType: "image/jpeg" }) });
assert.equal(sanitizedUpload.response.status, 201);
const thumbnailUrl = sanitizedUpload.body.data.metadata.thumbnailUrl;
assert.equal(thumbnailUrl, "/uploads/admin/privacy.jpg?thumbnail=1");
const sanitizedBytes = storage.bytes.get("admin/privacy.jpg")!;
assert.doesNotMatch(sanitizedBytes.toString("latin1"), /PRIVATE-CAMERA|PRIVATE-OWNER|2020:01:02/);
assert.equal((await sharp(sanitizedBytes).metadata()).exif, undefined);
const invalidImageUpload = await json("/api/v1/assets", { method: "POST", headers: adminHeaders,
  body: JSON.stringify({ key: "invalid.jpg", contentBase64: Buffer.from("not an image").toString("base64"), contentType: "image/jpeg" }) });
assert.equal(invalidImageUpload.response.status, 400);
assert.equal(storage.keys.has("invalid.jpg"), false);

const invalidAssetContent = await json("/api/v1/assets", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    key: "invalid.txt",
    contentBase64: "%%%not-base64%%%",
    contentType: "text/plain",
  }),
});
assert.equal(invalidAssetContent.response.status, 400);
assert.equal(invalidAssetContent.body.error.code, "invalid_asset_content");

const emptyDecodedAssetContent = await json("/api/v1/assets", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    key: "empty-decoded.txt",
    contentBase64: "A==",
    contentType: "text/plain",
  }),
});
assert.equal(emptyDecodedAssetContent.response.status, 400);
assert.equal(emptyDecodedAssetContent.body.error.code, "invalid_asset_content");

const invalidAssetKey = await json("/api/v1/assets", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    key: "../invalid.txt",
    contentBase64: Buffer.from("invalid key").toString("base64"),
    contentType: "text/plain",
  }),
});
assert.equal(invalidAssetKey.response.status, 400);
assert.equal(invalidAssetKey.body.error.code, "invalid_asset_key");

const failedUpload = await json("/api/v1/assets", {
  method: "POST",
  headers: adminHeaders,
  body: JSON.stringify({
    key: "orphan-test.txt",
    memoryId: "missing",
    contentBase64: Buffer.from("orphan").toString("base64"),
    contentType: "text/plain",
  }),
});
assert.equal(failedUpload.response.status, 404);
assert.equal(storage.keys.has("orphan-test.txt"), false);

const assetsAfterUpload = await json("/api/v1/assets", {
  headers: adminHeaders,
});
assert.ok(assetsAfterUpload.body.data.some((asset: AssetRecord) => asset.url === "/uploads/admin/asset-test.txt"));

const invalidAssetLimit = await json("/api/v1/assets?limit=abc", {
  headers: adminHeaders,
});
assert.equal(invalidAssetLimit.response.status, 400);
assert.equal(invalidAssetLimit.body.error.code, "invalid_asset_limit");

const assetUrl = await json("/api/v1/assets/admin/asset-test.txt", {
  headers: adminHeaders,
});
assert.equal(assetUrl.body.data.url, "/uploads/admin/asset-test.txt");

const nestedAssetUrl = await json("/api/v1/assets/memory/nested-test.txt", {
  headers: adminHeaders,
});
assert.equal(nestedAssetUrl.body.data.url, "/uploads/memory/nested-test.txt");

const invalidAssetPath = await json("/api/v1/assets/..%2Fsecret.txt", {
  headers: adminHeaders,
});
assert.equal(invalidAssetPath.response.status, 400);
assert.equal(invalidAssetPath.body.error.code, "invalid_asset_key");

const assetRoot = await mkdtemp(join(tmpdir(), "i-remember-api-assets-"));
const assetServer = createServer((req, res) => {
  if (serveLocalAsset(req, res, { rootDir: assetRoot, publicBaseUrl: "/uploads" })) return;
  res.statusCode = 404;
  res.end("not found");
});
try {
  await writeFile(join(assetRoot, "served.txt"), "served asset");
  await new Promise<void>((resolve) => assetServer.listen(0, "127.0.0.1", resolve));
  const assetAddress = assetServer.address();
  assert.notEqual(assetAddress, null);
  assert.equal(typeof assetAddress, "object");
  const assetBaseUrl = `http://127.0.0.1:${(assetAddress as AddressInfo).port}`;

  const servedAsset = await fetch(`${assetBaseUrl}/uploads/served.txt`);
  assert.equal(servedAsset.status, 200);
  assert.equal(servedAsset.headers.get("x-robots-tag"), "noindex, nofollow, noimageindex");
  const assetHead = await fetch(`${assetBaseUrl}/uploads/served.txt`, { method: "HEAD" });
  assert.equal(assetHead.headers.get("x-robots-tag"), "noindex, nofollow, noimageindex");
  assert.equal(servedAsset.headers.get("content-type"), "text/plain; charset=utf-8");
  assert.equal(await servedAsset.text(), "served asset");

  await mkdir(join(assetRoot, "admin"));
  const imagePath = join(assetRoot, "admin", "privacy.jpg");
  const original = await sharp(privateImage).resize(800, 400).keepExif().toBuffer();
  await writeFile(imagePath, original);
  const thumbnail = await fetch(assetBaseUrl + thumbnailUrl);
  assert.equal(thumbnail.status, 200);
  assert.equal(thumbnail.headers.get("content-type"), "image/webp");
  assert.equal(thumbnail.headers.get("x-robots-tag"), "noindex, nofollow, noimageindex");
  const thumb = await sharp(Buffer.from(await thumbnail.arrayBuffer())).metadata();
  assert.deepEqual([thumb.width, thumb.height], [360, 180]);
  assert.equal(thumb.exif, undefined);
  const originalResponse = await fetch(assetBaseUrl + "/uploads/admin/privacy.jpg");
  assert.deepEqual(Buffer.from(await originalResponse.arrayBuffer()), original);
  const head = await fetch(assetBaseUrl + thumbnailUrl, { method: "HEAD" });
  assert.equal(head.headers.get("content-length"), thumbnail.headers.get("content-length"));
  assert.equal(await head.text(), "");
  await symlink(imagePath, join(assetRoot, "admin", "linked.jpg"));
  await writeFile(join(assetRoot, "admin", "broken.jpg"), "invalid");
  for (const [name, code] of [["linked.jpg", 403], ["broken.jpg", 415], ["..%2Fprivacy.jpg", 403]]) {
    const response = await fetch(assetBaseUrl + "/uploads/admin/" + name + "?thumbnail=1");
    assert.equal(response.status, code);
  }
  await rm(imagePath);
  assert.equal((await fetch(assetBaseUrl + thumbnailUrl)).status, 404);

  const traversal = await fetch(`${assetBaseUrl}/uploads/..%2Fsecret.txt`);
  assert.equal(traversal.status, 403);
} finally {
  await new Promise<void>((resolve, reject) => {
    assetServer.close((error) => (error ? reject(error) : resolve()));
  });
  await rm(assetRoot, { recursive: true, force: true });
}

const deleted = await json(`/api/v1/media/${uploaded.body.data.id}`, {
  method: "DELETE",
  headers: adminHeaders,
});
assert.equal(deleted.body.data.deleted, true);
const assetsAfterDelete = await json("/api/v1/assets", {
  headers: adminHeaders,
});
assert.equal(
  assetsAfterDelete.body.data.some(
    (asset: { url: string }) => asset.url === "/uploads/admin/asset-test.txt",
  ),
  false,
);

resetRequestSecurityState();
for (let attempt = 0; attempt < REQUEST_RATE_LIMITS.loginAccount.limit; attempt += 1) {
  const rejectedLogin = await json("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: "rate-limit@example.com",
      password: "incorrect-password",
    }),
  });
  assert.equal(rejectedLogin.response.status, 401);
}
const rateLimitedLogin = await json("/api/v1/auth/login", {
  method: "POST",
  body: JSON.stringify({
    email: "rate-limit@example.com",
    password: "incorrect-password",
  }),
});
assert.equal(rateLimitedLogin.response.status, 429);
assert.equal(rateLimitedLogin.body.error.code, "rate_limited");
assert.equal(rateLimitedLogin.response.headers.has("retry-after"), true);
resetRequestSecurityState();

await new Promise<void>((resolve, reject) => {
  server.close((error) => (error ? reject(error) : resolve()));
});
console.log("api app ok");
