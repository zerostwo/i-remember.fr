import { publicationDate } from "./publication-date.js";
import { join } from "node:path";
import { access, readdir, readFile, stat } from "node:fs/promises";
import { adminMediaMetadata, mediaIdentity, mediaStorageKey } from "./media.js";
import sharp from "sharp";
import { createLocalStorage, type StorageAdapter } from "@i-remember/storage";
import type {
  AgentAnswer,
  AgentQueryInput,
  AssetUploadInput,
  AttachmentInput,
  CommentInput,
  CommentUpdateInput,
  MenuItemInput,
  MenuItemUpdateInput,
  MemoryInput,
  MemoryRecord,
  MemoryUpdateInput,
  PageInput,
  PageUpdateInput,
  Principal,
  UserRecord,
} from "./domain.js";
import {
  assertLoginPassword,
  createRecoveryCodes,
  createTotpSecret,
  hashPassword,
  hashRecoveryCodes,
  loginUser,
  protectTotpSecret,
  requireRole,
  totpUri,
  twoFactorRequired,
  unprotectTotpSecret,
  verifyPasswordHash,
  verifyRecoveryCode,
  verifyTotp,
} from "./auth.js";
import type {
  AssetRepository,
  AssetListQuery,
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

export type RuntimeSettings = {
  siteName: string;
  siteTitle: string;
  siteDescription: string;
  ownerName: string;
  ownerAlternateName: string;
  publicContact: string;
  canonicalUrl: string;
  timezone: string;
  defaultLanguage: "en" | "fr" | "zh";
  anonymousSubmissions: boolean;
  memorySharing: boolean;
  memoryNavigation: boolean;
  tracking: {
    enabled: boolean;
    umamiSrc: string;
    umamiWebsiteId: string;
  };
};

function environmentBoolean(value: unknown, fallback: boolean) {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function runtimeBoolean(value: unknown, fallback: boolean) {
  if (typeof value === "boolean") return value;
  return environmentBoolean(value, fallback);
}

function initialRuntimeSettings(): RuntimeSettings {
  const configuredLanguage = String(process.env.I_REMEMBER_DEFAULT_LANGUAGE || "en").toLowerCase();
  const defaultLanguage = ["en", "fr", "zh"].includes(configuredLanguage)
    ? (configuredLanguage as RuntimeSettings["defaultLanguage"])
    : "en";
  const umamiSrc = String(process.env.UMAMI_SRC || "");
  const umamiWebsiteId = String(process.env.UMAMI_WEBSITE_ID || "");
  return {
    siteDescription: String(process.env.I_REMEMBER_SITE_DESCRIPTION ?? "A quiet place for the moments we might one day forget."),
    ownerName: String(process.env.I_REMEMBER_OWNER_NAME ?? "Songqi Duan"),
    ownerAlternateName: String(process.env.I_REMEMBER_OWNER_ALTERNATE_NAME ?? "段松岐"),
    siteName: String(process.env.I_REMEMBER_SITE_NAME || "I remember,"),
    siteTitle: String(process.env.I_REMEMBER_SITE_TITLE || "Songqi Duan | 段松岐"),
    publicContact: process.env.I_REMEMBER_PUBLIC_CONTACT || "",
    canonicalUrl: String(process.env.I_REMEMBER_CANONICAL_URL || "https://songqi.org"),
    timezone: String(process.env.TZ || "Asia/Shanghai"),
    defaultLanguage,
    memorySharing: false,
    memoryNavigation: false,
    anonymousSubmissions: environmentBoolean(process.env.I_REMEMBER_ANONYMOUS_SUBMISSIONS, false),
    tracking: {
      enabled: Boolean(umamiSrc && umamiWebsiteId),
      umamiSrc,
      umamiWebsiteId,
    },
  };
}

function normalizedRuntimeSettings(values: Record<string, unknown>): RuntimeSettings {
  const language = String(values.defaultLanguage || "").toLowerCase();
  const tracking =
    values.tracking && typeof values.tracking === "object" && !Array.isArray(values.tracking)
      ? (values.tracking as Record<string, unknown>)
      : {};
  return {
    siteDescription: typeof values.siteDescription === "string" ? values.siteDescription.trim().slice(0, 320) : "",
    ownerName: typeof values.ownerName === "string" ? values.ownerName.trim().slice(0, 120) : "",
    ownerAlternateName: typeof values.ownerAlternateName === "string" ? values.ownerAlternateName.trim().slice(0, 120) : "",
    siteName: typeof values.siteName === "string" && values.siteName.trim()
      ? values.siteName.trim().slice(0, 120) : "I remember,",
    siteTitle:
      typeof values.siteTitle === "string" && values.siteTitle.trim()
        ? values.siteTitle.trim().slice(0, 120)
        : "Songqi Duan | 段松岐",
    publicContact: typeof values.publicContact === "string" ? values.publicContact.trim() : "",
    canonicalUrl:
      typeof values.canonicalUrl === "string" && values.canonicalUrl.trim()
        ? values.canonicalUrl.trim().slice(0, 500)
        : "https://songqi.org",
    timezone: (() => { try { const zone = String(values.timezone || "Asia/Shanghai").trim(); new Intl.DateTimeFormat("en", { timeZone: zone }); return zone; } catch { return "Asia/Shanghai"; } })(),
    defaultLanguage: ["en", "fr", "zh"].includes(language)
      ? (language as RuntimeSettings["defaultLanguage"])
      : "en",
    memorySharing: runtimeBoolean(values.memorySharing, false),
    memoryNavigation: runtimeBoolean(values.memoryNavigation, false),
    anonymousSubmissions: runtimeBoolean(values.anonymousSubmissions, false),
    tracking: {
      enabled: runtimeBoolean(tracking.enabled, false),
      umamiSrc: typeof tracking.umamiSrc === "string" ? tracking.umamiSrc : "",
      umamiWebsiteId: typeof tracking.umamiWebsiteId === "string" ? tracking.umamiWebsiteId : "",
    },
  };
}

export class RuntimeSettingsService {
  constructor(private readonly settings: SettingRepository) {}

  private async ensureRecords() {
    const records = await this.settings.list();
    const existing = new Set(records.map((record) => record.key));
    const defaults = initialRuntimeSettings();
    const missing = Object.fromEntries(
      Object.entries(defaults).filter(([key]) => !existing.has(key)),
    );
    if (Object.keys(missing).length) {
      await this.settings.upsertMany(missing);
      return this.settings.list();
    }
    return records;
  }

  async current() {
    const records = await this.ensureRecords();
    return normalizedRuntimeSettings(
      Object.fromEntries(records.map((record) => [record.key, record.value])),
    );
  }

  listRecords() {
    return this.ensureRecords();
  }

  async upsertMany(values: Record<string, unknown>) {
    await this.settings.upsertMany(values);
    return this.ensureRecords();
  }
}

function isReadableMemory(memory: MemoryRecord | null) {
  if (!memory || memory.status !== "NORMAL" || !["PUBLIC", "UNLISTED"].includes(memory.visibility)) return false;
  const content = memory.content.trim();
  return (
    Boolean(content) &&
    !/^#?\s*untitled memor(?:y|oy)\b/i.test(content) &&
    !/^untitled memor(?:y|oy)$/i.test(memory.title.trim())
  );
}

function isRealPublicMemory(memory: MemoryRecord | null) {
  return memory?.visibility === "PUBLIC" && isReadableMemory(memory);
}

export class MemoryService {
  constructor(
    private readonly memories: MemoryRepository,
    private readonly runtimeSettings: RuntimeSettingsService,
  ) {}

  async random(current: string, seen: string[]) {
    return await this.memories.random([current, ...seen].filter(Boolean)) || await this.memories.random([current].filter(Boolean));
  }

  private async authorizedQuery(principal: Principal, query: MemoryListQuery) {
    if (
      query.active || query.memoryYear || query.addedYear || query.submissions || query.sort === "updated_desc" ||
      (query.status && query.status !== "NORMAL") ||
      (query.visibility && query.visibility !== "PUBLIC")
    ) {
      requireRole(principal, ["ADMIN"]);
    }
    if (!query.addedYear) return query;
    return { ...query, timezone: (await this.runtimeSettings.current()).timezone };
  }

  async list(principal: Principal, query: MemoryListQuery) {
    const memories = await this.memories.list(await this.authorizedQuery(principal, query));
    return principal.role === "ANONYMOUS" ? memories.filter(isRealPublicMemory) : memories;
  }

  async page(principal: Principal, query: MemoryListQuery) {
    query = await this.authorizedQuery(principal, query);
    const limit = Math.min(query.limit || 100, 200);
    const [rows, total] = await Promise.all([
      this.memories.list({ ...query, limit: limit + 1 }),
      this.memories.count({ ...query, cursor: undefined }),
    ]);
    const page = rows.slice(0, limit);
    return {
      data: principal.role === "ANONYMOUS" ? page.filter(isRealPublicMemory) : page,
      pagination: { total, nextCursor: rows.length > limit ? page.at(-1)?.publicId : null },
    };
  }

  async get(principal: Principal, id: string) {
    const memory = await this.memories.get(id);
    if (!memory) return null;
    if (principal.role === "ANONYMOUS" && !isReadableMemory(memory)) return null;
    if (!isReadableMemory(memory)) {
      requireRole(principal, ["ADMIN"]);
    }
    return memory;
  }

  async create(principal: Principal, input: MemoryInput) {
    if (principal.role === "ANONYMOUS") {
      const settings = await this.runtimeSettings.current();
      if (!settings.anonymousSubmissions) {
        throw new ApiError(
          403,
          "Anonymous memory submissions are disabled",
          "anonymous_submissions_disabled",
        );
      }
      return this.memories.create({
        ...input,
        publicId: undefined,
        authorId: undefined,
        metadata: { ...input.metadata, source: "public-submission" },
        memoryDate: publicationDate(settings.timezone),
        visibility: "PUBLIC",
        status: "NORMAL",
        embedding: undefined,
        aiSummary: undefined,
        knowledgeGraph: undefined,
      });
    }
    if ((!input.status || input.status === "NORMAL") && !input.memoryDate) {
      const { timezone } = await this.runtimeSettings.current();
      return this.memories.create({ ...input, memoryDate: publicationDate(timezone) });
    }
    return this.memories.create(input);
  }

  async view(id: string) {
    if (!isReadableMemory(await this.memories.get(id))) {
      throw new ApiError(404, "Memory not found", "not_found");
    }
    return this.memories.incrementView(id);
  }

  async update(principal: Principal, id: string, input: MemoryUpdateInput) {
    requireRole(principal, ["ADMIN"]);
    const zone = input.status === "NORMAL" && !input.memoryDate
      ? (await this.runtimeSettings.current()).timezone : undefined;
    return this.memories.update(id, input, zone);
  }

  archive(principal: Principal, id: string) {
    requireRole(principal, ["ADMIN"]);
    return this.memories.archive(id);
  }
}

export class UserService {
  constructor(private readonly users: UserRepository) {}

  list(principal: Principal) {
    requireRole(principal, ["ADMIN"]);
    return this.users.list();
  }
}

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  async status() {
    const needsSetup = (await this.users.count()) === 0;
    return { needsSetup };
  }

  async login(input: Record<string, unknown>) {
    const email = String(input.email || "")
      .trim()
      .toLowerCase();
    const user: UserRecord | null = email ? await this.users.findByEmail(email) : null;
    if (!user) throw new ApiError(401, "Invalid credentials", "invalid_credentials");

    assertLoginPassword(input, user);
    if (!user.twoFactorEnabled) return loginUser(input, user);

    const code = String(input.totp || input.twoFactorCode || "");
    if (!code) return twoFactorRequired(user);

    const totpSecret = user.twoFactorSecret ? unprotectTotpSecret(user.twoFactorSecret) : "";
    if (totpSecret && verifyTotp(totpSecret, code)) {
      return loginUser(input, user);
    }

    const recoveryIndex = verifyRecoveryCode(code, user.twoFactorRecoveryCodes || []);
    if (recoveryIndex >= 0) {
      const remainingCodes = [...(user.twoFactorRecoveryCodes || [])];
      remainingCodes.splice(recoveryIndex, 1);
      const updated = await this.users.update(user.id, {
        twoFactorRecoveryCodes: remainingCodes,
      });
      return loginUser(input, updated);
    }

    throw new ApiError(401, "Invalid two-factor code", "invalid_two_factor");
  }

  async setup(input: Record<string, unknown>) {
    const email = String(input.email || "")
      .trim()
      .toLowerCase();
    const password = String(input.password || "");
    if (!email || !email.includes("@")) {
      throw new ApiError(400, "Valid email is required", "invalid_email");
    }
    if (password.length < 8) {
      throw new ApiError(400, "Password must be at least 8 characters", "weak_password");
    }
    const user = await this.users.createFirstAdmin({
      email,
      passwordHash: hashPassword(password),
      role: "ADMIN",
    });
    return loginUser({ password }, user);
  }

  private async currentUser(principal: Principal) {
    requireRole(principal, ["ADMIN"]);
    const user = principal.id
      ? await this.users.findById(principal.id)
      : principal.email
        ? await this.users.findByEmail(principal.email)
        : null;
    if (!user) throw new ApiError(401, "A user-backed admin session is required", "user_required");
    return user;
  }

  async account(principal: Principal) {
    return this.currentUser(principal);
  }

  async updateAccount(principal: Principal, input: Record<string, unknown>) {
    const user = await this.currentUser(principal);
    const currentPassword = String(input.currentPassword || "");
    if (!verifyPasswordHash(currentPassword, user.passwordHash)) {
      throw new ApiError(401, "Current password is incorrect", "invalid_current_password");
    }

    const email = String(input.email || "")
      .trim()
      .toLowerCase();
    const newPassword = String(input.newPassword || "");
    if (!email || !email.includes("@")) {
      throw new ApiError(400, "Valid email is required", "invalid_email");
    }
    if (newPassword && newPassword.length < 8) {
      throw new ApiError(400, "Password must be at least 8 characters", "weak_password");
    }

    const updated = await this.users.update(user.id, {
      email,
      ...(newPassword ? { passwordHash: hashPassword(newPassword) } : {}),
    });
    return {
      account: updated,
      token: loginUser({}, updated).token,
    };
  }

  async setupTwoFactor(principal: Principal, input: Record<string, unknown>) {
    const user = await this.currentUser(principal);
    const currentPassword = String(input.currentPassword || "");
    if (!verifyPasswordHash(currentPassword, user.passwordHash)) {
      throw new ApiError(401, "Current password is incorrect", "invalid_current_password");
    }
    if (user.twoFactorEnabled) {
      throw new ApiError(409, "Two-factor authentication is already enabled", "two_factor_enabled");
    }
    const secret = createTotpSecret();
    const updated = await this.users.update(user.id, {
      twoFactorSecret: protectTotpSecret(secret),
      twoFactorEnabled: false,
      twoFactorRecoveryCodes: null,
    });
    return {
      secret,
      otpauthUrl: totpUri(updated, secret),
    };
  }

  async enableTwoFactor(principal: Principal, input: Record<string, unknown>) {
    const user = await this.currentUser(principal);
    const secret = user.twoFactorSecret ? unprotectTotpSecret(user.twoFactorSecret) : "";
    if (!secret) throw new ApiError(400, "Two-factor setup has not been started", "totp_not_setup");
    if (!verifyTotp(secret, String(input.totp || input.code || ""))) {
      throw new ApiError(401, "Invalid two-factor code", "invalid_two_factor");
    }
    const recoveryCodes = createRecoveryCodes();
    const updated = await this.users.update(user.id, {
      twoFactorEnabled: true,
      twoFactorRecoveryCodes: hashRecoveryCodes(recoveryCodes),
    });
    return { account: updated, recoveryCodes };
  }

  async disableTwoFactor(principal: Principal, input: Record<string, unknown>) {
    const user = await this.currentUser(principal);
    if (user.twoFactorEnabled) {
      const code = String(input.totp || input.code || "");
      const recoveryIndex = verifyRecoveryCode(code, user.twoFactorRecoveryCodes || []);
      const secret = user.twoFactorSecret ? unprotectTotpSecret(user.twoFactorSecret) : "";
      const validTotp = secret ? verifyTotp(secret, code) : false;
      if (!validTotp && recoveryIndex < 0) {
        throw new ApiError(401, "Invalid two-factor code", "invalid_two_factor");
      }
    }
    const updated = await this.users.update(user.id, {
      twoFactorSecret: null,
      twoFactorEnabled: false,
      twoFactorRecoveryCodes: null,
    });
    return { account: updated };
  }
}

export class PageService {
  constructor(private readonly pages: PageRepository) {}

  list(principal: Principal, language?: string, options?: { limit: number; cursor?: string; summary?: boolean }) {
    requireRole(principal, ["ADMIN"]);
    return this.pages.list(language, options);
  }

  async get(principal: Principal, slug: string, language?: string) {
    requireRole(principal, ["ADMIN"]);
    return this.pages.get(slug, language);
  }

  create(principal: Principal, input: PageInput) {
    requireRole(principal, ["ADMIN"]);
    return this.pages.create(input);
  }

  update(principal: Principal, slug: string, input: PageUpdateInput, language?: string) {
    requireRole(principal, ["ADMIN"]);
    return this.pages.update(slug, input, language);
  }

  archive(principal: Principal, slug: string, language?: string) {
    requireRole(principal, ["ADMIN"]);
    return this.pages.archive(slug, language);
  }
}

export class MenuItemService {
  constructor(private readonly menuItems: MenuItemRepository) {}

  list(principal: Principal, language?: string) {
    requireRole(principal, ["ADMIN"]);
    return this.menuItems.list(language);
  }

  async reorder(principal: Principal, language: string, previous: unknown, next: unknown) {
    requireRole(principal, ["ADMIN"]);
    const valid = (ids: unknown): ids is string[] =>
      Array.isArray(ids) && ids.length > 0 && ids.every(id => typeof id === "string" && id.length > 0) &&
      new Set(ids).size === ids.length;
    const expected = new Set(Array.isArray(previous) ? previous : []);
    if (!valid(previous) || !valid(next) || previous.length !== next.length ||
        next.some(id => !expected.has(id))) {
      throw new ApiError(400, "Invalid navigation order", "invalid_menu_order");
    }
    await this.menuItems.reorder(language, previous, next);
  }

  create(principal: Principal, input: MenuItemInput) {
    requireRole(principal, ["ADMIN"]);
    return this.menuItems.create(input);
  }

  update(principal: Principal, id: string, input: MenuItemUpdateInput) {
    requireRole(principal, ["ADMIN"]);
    return this.menuItems.update(id, input);
  }

  async delete(principal: Principal, id: string) {
    requireRole(principal, ["ADMIN"]);
    await this.menuItems.delete(id);
    return { id, deleted: true };
  }
}

export class PublicContentService {
  constructor(
    private readonly menuItems: MenuItemRepository,
    private readonly pages: PageRepository,
    private readonly memories: MemoryRepository,
  ) {}

  async menu(language = "en") {
    const [items, pages] = await Promise.all([this.menuItems.list(language), this.pages.list(language)]);
    const published = new Set(pages.filter(page => page.status === "PUBLISHED").map(page => page.slug));
    const visible = items.filter(item => item.isVisible && (item.type !== "PAGE" || published.has(item.targetValue || item.label)));
    const groups = visible.filter(item => item.type === "GROUP" && !item.metadata?.parentId);
    const groupIds = new Set(groups.flatMap(group => [group.id, group.uid]));
    const parents = new Set(visible.filter(item => item.type !== "GROUP").map(item => item.metadata?.parentId));
    return visible.filter(item => item.type === "GROUP"
      ? !item.metadata?.parentId && (parents.has(item.id) || parents.has(item.uid))
      : !item.metadata?.parentId || groupIds.has(String(item.metadata.parentId)));
  }

  async target(id: string, language = "en") {
    const item = (await this.menu(language)).find(
      (candidate) => candidate.id === id || candidate.uid === id,
    );
    if (!item) throw new ApiError(404, "Menu item not found", "not_found");

    if (item.type === "PAGE") {
      const page = await this.pages.get(item.targetValue || item.label, language);
      if (!page || page.status !== "PUBLISHED") {
        throw new ApiError(404, "Page not found", "not_found");
      }
      return { item, page };
    }

    if (item.type === "MEMORY") {
      const memory = item.targetValue ? await this.memories.get(item.targetValue) : null;
      if (!memory || memory.status !== "NORMAL" || memory.visibility !== "PUBLIC") {
        throw new ApiError(404, "Memory not found", "not_found");
      }
      return { item, memory };
    }

    if (item.type === "SEARCH") {
      const results = await this.memories.list({
        q: item.targetValue || item.label,
        status: "NORMAL",
        visibility: "PUBLIC",
        limit: 100,
      });
      return { item, results };
    }

    return { item };
  }
}

export class SettingService {
  constructor(private readonly settings: RuntimeSettingsService) {}

  list(principal: Principal) {
    requireRole(principal, ["ADMIN"]);
    return this.settings.listRecords();
  }

  upsertMany(principal: Principal, values: Record<string, unknown>) {
    requireRole(principal, ["ADMIN"]);
    return this.settings.upsertMany(values);
  }

  publicSettings() {
    return this.settings.current();
  }
}

export class ReadinessService {
  constructor(private readonly readiness: ReadinessRepository) {}

  async status() {
    const configuredTimeout = Number.parseInt(
      String(process.env.API_READINESS_TIMEOUT_MS || ""),
      10,
    );
    const timeoutMs =
      Number.isFinite(configuredTimeout) && configuredTimeout >= 250 && configuredTimeout <= 10_000
        ? configuredTimeout
        : 2000;
    let timeout: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        this.readiness.check(),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error("readiness timeout")), timeoutMs);
          timeout.unref();
        }),
      ]);
      return { ok: true, service: "api", database: "ready" as const };
    } catch {
      return { ok: false, service: "api", database: "unavailable" as const };
    } finally {
      if (timeout) clearTimeout(timeout);
    }
  }
}

export class CommentService {
  constructor(private readonly comments: CommentRepository) {}

  list(principal: Principal, query: CommentListQuery) {
    requireRole(principal, ["ADMIN"]);
    return this.comments.list(query);
  }

  create(principal: Principal, input: CommentInput) {
    requireRole(principal, ["ADMIN"]);
    return this.comments.create(input);
  }

  update(principal: Principal, id: string, input: CommentUpdateInput) {
    requireRole(principal, ["ADMIN"]);
    return this.comments.update(id, input);
  }

  archive(principal: Principal, id: string) {
    requireRole(principal, ["ADMIN"]);
    return this.comments.archive(id);
  }
}

function citation(memory: MemoryRecord) {
  return {
    id: memory.publicId,
    title: memory.title,
    excerpt: memory.excerpt || memory.content.slice(0, 220),
    url: `/memory/${memory.publicId}`,
  };
}

export class AgentService {
  constructor(private readonly memories: MemoryService) {}

  async answer(principal: Principal, input: AgentQueryInput): Promise<AgentAnswer> {
    const matches = await this.memories.list(principal, {
      q: input.query,
      limit: input.limit,
      status: "NORMAL",
      visibility: "PUBLIC",
    });
    return {
      query: input.query,
      answer: matches.length
        ? `Found ${matches.length} public memories matching "${input.query}".`
        : `No public memories matched "${input.query}".`,
      citations: matches.map(citation),
    };
  }
}

export class DashboardService {
  constructor(
    private readonly memories: MemoryRepository,
    private readonly users: UserRepository,
    private readonly assets: AssetRepository,
    private readonly settings: RuntimeSettingsService,
  ) {}

  async summary(principal: Principal) {
    requireRole(principal, ["ADMIN"]);
    const [{ archive, ...totals }, totalUsers, media] = await Promise.all([
      this.settings.current().then(({ timezone }) => this.memories.dashboard(timezone)),
      this.users.count(),
      this.assets.summary(),
    ]);
    return { ...totals, totalUsers, archive: { ...archive, media } };
  }
}

export class AssetService {
  constructor(
    private readonly assets: AssetRepository,
    private readonly storage: StorageAdapter = createLocalStorage({
      rootDir: process.env.STORAGE_PATH || join(process.cwd(), ".revival-storage"),
      publicBaseUrl: process.env.STORAGE_PUBLIC_BASE_URL || "/uploads",
    }),
  ) {}

  list(principal: Principal, limit: number, cursor?: string, query?: AssetListQuery) {
    requireRole(principal, ["ADMIN"]);
    return this.assets.list(limit, cursor, query);
  }

  count(principal: Principal, query?: AssetListQuery) { requireRole(principal, ["ADMIN"]); return this.assets.count(query); }
  async detail(principal: Principal, id: string) {
    requireRole(principal, ["ADMIN"]);
    const asset = await this.assets.get(id);
    if (!asset) throw new ApiError(404, "File not found", "not_found");
    return { ...asset, usage: await this.assets.usage(id) };
  }
  async register(principal: Principal, input: AttachmentInput) {
    requireRole(principal, ["ADMIN"]);
    const key = mediaStorageKey(mediaIdentity(input.url));
    if (!key) throw new ApiError(400, "Only completed local uploads can be added to the library.", "invalid_asset_url");
    await access(join(process.env.STORAGE_PATH || join(process.cwd(), ".revival-storage"), key))
      .catch(() => { throw new ApiError(404, "Upload not found", "not_found"); });
    return this.assets.create({ ...input, type: input.type || "application/octet-stream" });
  }

  async reconcile(principal: Principal) {
    requireRole(principal, ["ADMIN"]);
    const root = process.env.STORAGE_PATH || join(process.cwd(), ".revival-storage");
    let found = 0;
    for (const folder of ["admin", "posts"]) {
      const entries = await readdir(join(root, folder), { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        const key = `${folder}/${entry.name}`;
        if (!mediaStorageKey(this.storage.getUrl(key))) continue;
        let file = key, type = "image/jpeg", metadata: any = { filename: entry.name };
        if (entry.isDirectory()) {
          let manifest: any;
          for (const name of ["live-photo", "audio", "video"]) {
            try { manifest = JSON.parse(await readFile(join(root, key, name + ".json"), "utf8")); type = name === "audio" ? "audio/mpeg" : name === "video" ? "video/mp4" : "image/jpeg"; metadata = { ...manifest, ...(name === "live-photo" ? { livePhoto: true } : {}) }; break; } catch { /* Photos have no media manifest. */ }
          }
          file += type.startsWith("audio") ? "/audio.mp3" : type.startsWith("video") ? "/video.mp4" : "/full.jpg";
          metadata.posterUrl ||= this.storage.getUrl(key + "/resized.jpg");
          if (metadata.livePhoto) { metadata.videoUrl = this.storage.getUrl(key + "/video.mp4"); metadata.downloadUrl = this.storage.getUrl(key + "/live-photo.zip"); }
        } else if (!/\.(jpe?g|png|gif|webp)$/i.test(entry.name)) continue;
        else type = "image/" + (entry.name.split(".").pop()?.toLowerCase().replace("jpg", "jpeg") || "jpeg");
        const info = await stat(join(root, file)).catch(() => null);
        // Do not inventory files that an upload/conversion may still be writing.
        if (!info?.isFile() || Date.now() - info.mtimeMs < 60000) continue;
        try { await this.assets.create({ url: this.storage.getUrl(file), type, metadata }); found++; }
        catch (error: any) { if (error.code !== "asset_deleted") throw error; }
      }
    }
    return { found };
  }

  async upload(principal: Principal, input: AssetUploadInput) {
    requireRole(principal, ["ADMIN"]);
    let data: Buffer = Buffer.from(input.contentBase64, "base64");
    if (!data.length) {
      throw new ApiError(400, "Invalid asset content", "invalid_asset_content");
    }
    if (input.contentType?.startsWith("image/")) {
      try {
        const metadata = await sharp(data, { limitInputPixels: 64000000 }).metadata();
        if (!["jpeg", "png", "webp", "gif"].includes(metadata.format || "")) throw new Error("Unsupported image");
        const pages = metadata.pages || 1;
        if (pages > 300 || (metadata.width || 0) * (metadata.height || 0) * pages > 64000000) throw new Error("Image exceeds decoding limit");
        const image = sharp(data, { animated: pages > 1, limitInputPixels: 64000000 }).rotate();
        data = await (metadata.format === "jpeg" ? image.jpeg({ quality: 95 }) : metadata.format === "webp" ? image.webp({ quality: 95 }) : image).toBuffer();
        input.contentType = `image/${metadata.format}`;
      } catch {
        throw new ApiError(400, "Choose a valid JPEG, PNG, WebP or GIF. Upload Live Photos as a photo and MOV pair.", "invalid_asset_image");
      }
    }
    let url: string;
    try { url = await this.storage.upload(input.key, data, { contentType: input.contentType }); }
    catch (error: any) {
      if (error.code === "EEXIST") throw new ApiError(409, "A file already uses this storage key. Choose a new key.", "asset_key_taken");
      throw error;
    }
    let record = null;
    try {
      record = await this.assets.create({
            memoryId: input.memoryId,
            url,
            type: input.contentType || "application/octet-stream",
            metadata: input.metadata,
          });
    } catch (error) {
      await this.storage.delete(input.key).catch(() => null);
      throw error;
    }
    return {
      id: record?.id,
      key: input.key,
      memoryId: record?.memoryId,
      url,
      type: input.contentType || "application/octet-stream",
      metadata: adminMediaMetadata({ url, type: input.contentType, metadata: input.metadata }),
    };
  }

  getUrl(principal: Principal, key: string) {
    requireRole(principal, ["ADMIN"]);
    return {
      key,
      url: this.storage.getUrl(key),
    };
  }

  async delete(principal: Principal, id: string) {
    requireRole(principal, ["ADMIN"]);
    await this.assets.deleteUnused(id, async asset => {
      const key = mediaStorageKey(asset.identity || mediaIdentity(asset.url));
      if (!key) throw new ApiError(400, "This file is not managed by local storage.", "unmanaged_asset");
      await this.storage.delete(key);
    });
    return { id, deleted: true };
  }
}
