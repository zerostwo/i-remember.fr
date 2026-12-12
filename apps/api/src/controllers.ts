import { memoryPreview } from "../../../packages/content/src/markdown.js";
import { authenticate, requireRole } from "./auth.js";
import type {
  CommentRecord,
  MenuItemRecord,
  MemoryRecord,
  PageRecord,
  SettingRecord,
  UserRecord,
} from "./domain.js";
import { ApiError } from "./errors.js";
import { adminMediaMetadata } from "./media.js";
import { JSON_BODY_LIMITS, readJson, type RequestContext } from "./http.js";
import {
  assertRateLimit,
  assertSafeWriteOrigin,
  requestClientAddress,
  REQUEST_RATE_LIMITS,
} from "./request-security.js";
import {
  AgentService,
  AssetService,
  AuthService,
  CommentService,
  DashboardService,
  MenuItemService,
  MemoryService,
  PageService,
  PublicContentService,
  ReadinessService,
  SettingService,
  UserService,
} from "./services.js";
import {
  cursorParam,
  agentQueryInput,
  assetKeyInput,
  assetUploadInput,
  commentInput,
  commentListQuery,
  commentPatchInput,
  languageQuery,
  menuItemInput,
  menuItemPatchInput,
  memoryInput,
  memoryListQuery,
  memoryPatchInput,
  pageInput,
  pagePatchInput,
  pageSlugInput,
  settingsInput,
} from "./validation.js";

function publicMemoryMetadata(metadata: MemoryRecord["metadata"]) {
  const keys = ["language", "languageCode", "source", "imageKey", "isLongForm"];
  return Object.fromEntries(Object.entries(metadata || {}).filter(([key]) => keys.includes(key)));
}

function memoryDto(memory: MemoryRecord, includePrivate = false, summary = false) {
  const dto = {
    id: memory.publicId,
    mapId: memory.mapId,
    title: memory.title,
    content: summary ? memory.excerpt || memory.content.slice(0, 220) : memory.content,
    excerpt: memory.excerpt,
    authorId: memory.authorId,
    authorName: memory.authorName,
    visibility: memory.visibility,
    status: memory.status,
    ...(includePrivate ? { latitude: memory.latitude, longitude: memory.longitude } : {}),
    emotion: memory.emotion,
    metadata: includePrivate ? memory.metadata || {} : publicMemoryMetadata(memory.metadata),
    attachments: (memory.attachments || []).map((attachment) => ({
      id: attachment.id,
      url: attachment.url,
      type: attachment.type,
      metadata: (includePrivate && summary ? adminMediaMetadata(attachment) : attachment.metadata) || {},
      createdAt: attachment.createdAt.toISOString(),
    })),
    tags: (memory.tags || []).map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
    })),
    createdAt: memory.createdAt.toISOString(),
    updatedAt: memory.updatedAt.toISOString(),
  };
  if (!includePrivate) return dto;
  return {
    ...dto,
    embedding: memory.embedding || null,
    aiSummary: memory.aiSummary || null,
    knowledgeGraph: memory.knowledgeGraph || null,
    viewCount: memory.viewCount,
    memoryDate: memory.memoryDate ?? null,
  };
}

function pageDto(page: PageRecord) {
  return {
    id: page.id,
    slug: page.slug,
    language: page.language,
    title: page.title,
    excerpt: page.excerpt,
    bodyMarkdown: page.bodyMarkdown,
    status: page.status,
    linkedMemoryId: page.linkedMemoryId,
    metadata: page.metadata || {},
    createdAt: page.createdAt.toISOString(),
    updatedAt: page.updatedAt.toISOString(),
  };
}

function menuItemDto(item: MenuItemRecord) {
  return {
    id: item.id,
    uid: item.uid,
    language: item.language,
    label: item.label,
    type: item.type,
    targetValue: item.targetValue,
    url: item.url,
    position: item.position,
    isVisible: item.isVisible,
    opensNewTab: item.opensNewTab,
    metadata: item.metadata || {},
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

function commentDto(comment: CommentRecord) {
  return {
    id: comment.id,
    memoryId: comment.memoryPublicId || comment.memoryId,
    memoryTitle: comment.memoryTitle,
    authorName: comment.authorName,
    authorEmail: comment.authorEmail,
    content: comment.content,
    status: comment.status,
    metadata: comment.metadata || {},
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

function settingsDto(settings: SettingRecord[]) {
  return Object.fromEntries(settings.map((item) => [item.key, item.value]));
}

function userDto(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    createdAt: user.createdAt.toISOString(),
  };
}

function accountDto(user: UserRecord) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    hasPassword: Boolean(user.passwordHash),
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
}

function assetListLimit(searchParams: URLSearchParams) {
  const limit = Number(searchParams.get("limit") || 80);
  if (!Number.isFinite(limit) || limit < 1) {
    throw new ApiError(400, "Invalid asset limit", "invalid_asset_limit");
  }
  return Math.min(Math.floor(limit), 200);
}

export class MemoryController {
  constructor(private readonly memories: MemoryService) {}

  async list(context: RequestContext) {
    const principal = authenticate(context.req);
    const query = memoryListQuery(context.url.searchParams);
    const page = await this.memories.page(principal, query);
    const cardView = context.url.searchParams.get("view") === "card";
    return {
      success: true,
      pagination: page.pagination,
      data: page.data.map(memory => {
        if (!cardView) return memoryDto(memory, principal.role === "ADMIN", query.summary);
        const preview = memoryPreview(memory);
        return { ...memoryDto(memory, false, true), content: preview.text, excerpt: preview.text, preview };
      }),
    };
  }

  async random(context: RequestContext) {
    const memory = await this.memories.random(context.url.searchParams.get("current") || "", (context.url.searchParams.get("seen") || "").split(",").slice(-50));
    return { success: true, data: memory ? memoryDto(memory) : null };
  }

  async get(context: RequestContext) {
    const principal = authenticate(context.req);
    const data = await this.memories.get(principal, context.params.id);
    if (!data) throw new ApiError(404, "Memory not found", "not_found");
    return { success: true, data: memoryDto(data, principal.role === "ADMIN") };
  }

  async create(context: RequestContext) {
    assertSafeWriteOrigin(context.req);
    const principal = authenticate(context.req);
    if (principal.role === "ANONYMOUS") {
      assertRateLimit(context.res, {
        bucket: "anonymous-memory",
        identity: requestClientAddress(context.req),
        ...REQUEST_RATE_LIMITS.anonymousSubmission,
      });
    }
    const input = memoryInput(await readJson(context.req, { maxBytes: JSON_BODY_LIMITS.contentBytes }));
    const hasAiFields =
      input.embedding !== undefined ||
      input.aiSummary !== undefined ||
      input.knowledgeGraph !== undefined;
    const includePrivate = principal.role === "ADMIN";
    if (input.draftKey || input.memoryDate !== undefined) requireRole(principal, ["ADMIN"]);
    if (input.authorId || input.publicId !== undefined || hasAiFields) {
      if (input.publicId !== undefined) {
        requireRole(principal, ["ADMIN"]);
      }
      if (hasAiFields) {
        requireRole(principal, ["ADMIN"]);
      }
      if (input.authorId) {
        requireRole(principal, ["ADMIN", "USER"]);
        if (principal.role !== "ADMIN" && principal.id !== input.authorId) {
          throw new ApiError(403, "Permission denied", "forbidden");
        }
      }
    }
    if (input.status && input.status !== "NORMAL") {
      requireRole(principal, ["ADMIN"]);
    }
    const data = await this.memories.create(principal, input);
    context.res.statusCode = 201;
    return { success: true, data: memoryDto(data, includePrivate) };
  }

  async view(context: RequestContext) {
    const data = await this.memories.view(context.params.id);
    return { success: true, data: memoryDto(data) };
  }

  async update(context: RequestContext) {
    const data = await this.memories.update(
      authenticate(context.req),
      context.params.id,
      memoryPatchInput(await readJson(context.req, { maxBytes: JSON_BODY_LIMITS.contentBytes })),
    );
    return { success: true, data: memoryDto(data, true) };
  }

  async archive(context: RequestContext) {
    const data = await this.memories.archive(authenticate(context.req), context.params.id);
    return { success: true, data: memoryDto(data, true) };
  }
}

export class SearchController {
  constructor(private readonly memories: MemoryService) {}

  async search(context: RequestContext) {
    const page = await this.memories.page(
      authenticate(context.req),
      memoryListQuery(context.url.searchParams),
    );
    return {
      success: true,
      pagination: page.pagination,
      data: page.data.map((memory) => memoryDto(memory)),
    };
  }
}

export class AgentController {
  constructor(private readonly agent: AgentService) {}

  async answer(context: RequestContext) {
    const data = await this.agent.answer(
      authenticate(context.req),
      agentQueryInput(await readJson(context.req)),
    );
    return { success: true, data };
  }
}

export class UserController {
  constructor(private readonly users: UserService) {}

  async list(context: RequestContext) {
    const data = await this.users.list(authenticate(context.req));
    return { success: true, data: data.map(userDto) };
  }
}

export class PageController {
  constructor(private readonly pages: PageService) {}

  async list(context: RequestContext) {
    const limit = Math.min(200, Math.max(1, Math.floor(Number(context.url.searchParams.get("limit"))) || 40));
    const rows = await this.pages.list(authenticate(context.req), languageQuery(context.url.searchParams), {
      limit: limit + 1, cursor: context.url.searchParams.get("cursor") || undefined,
      summary: context.url.searchParams.get("summary") !== "false",
    });
    const data = rows.slice(0, limit);
    return { success: true, data: data.map(pageDto), pagination: { nextCursor: rows.length > limit ? data.at(-1)?.id : null } };
  }

  async get(context: RequestContext) {
    const data = await this.pages.get(
      authenticate(context.req),
      pageSlugInput(context.params.slug),
      languageQuery(context.url.searchParams),
    );
    if (!data) throw new ApiError(404, "Page not found", "not_found");
    return { success: true, data: pageDto(data) };
  }

  async create(context: RequestContext) {
    const data = await this.pages.create(
      authenticate(context.req),
      pageInput(await readJson(context.req, { maxBytes: JSON_BODY_LIMITS.contentBytes })),
    );
    context.res.statusCode = 201;
    return { success: true, data: pageDto(data) };
  }

  async update(context: RequestContext) {
    const data = await this.pages.update(
      authenticate(context.req),
      pageSlugInput(context.params.slug),
      pagePatchInput(await readJson(context.req, { maxBytes: JSON_BODY_LIMITS.contentBytes })),
      languageQuery(context.url.searchParams),
    );
    return { success: true, data: pageDto(data) };
  }

  async archive(context: RequestContext) {
    const data = await this.pages.archive(
      authenticate(context.req),
      pageSlugInput(context.params.slug),
      languageQuery(context.url.searchParams),
    );
    return { success: true, data: pageDto(data) };
  }
}

export class MenuItemController {
  constructor(private readonly menuItems: MenuItemService) {}

  async reorder(context: RequestContext) {
    const principal = authenticate(context.req);
    requireRole(principal, ["ADMIN"]);
    const { previous, next } = await readJson(context.req);
    await this.menuItems.reorder(principal, languageQuery(context.url.searchParams), previous, next);
    return { success: true, data: { saved: true } };
  }

  async list(context: RequestContext) {
    const data = await this.menuItems.list(
      authenticate(context.req),
      languageQuery(context.url.searchParams),
    );
    return { success: true, data: data.map(menuItemDto) };
  }

  async create(context: RequestContext) {
    const data = await this.menuItems.create(
      authenticate(context.req),
      menuItemInput(await readJson(context.req)),
    );
    context.res.statusCode = 201;
    return { success: true, data: menuItemDto(data) };
  }

  async update(context: RequestContext) {
    const data = await this.menuItems.update(
      authenticate(context.req),
      context.params.id,
      menuItemPatchInput(await readJson(context.req)),
    );
    return { success: true, data: menuItemDto(data) };
  }

  async delete(context: RequestContext) {
    const data = await this.menuItems.delete(authenticate(context.req), context.params.id);
    return { success: true, data };
  }
}

export class PublicContentController {
  constructor(private readonly content: PublicContentService) {}

  async menu(context: RequestContext) {
    const language = languageQuery(context.url.searchParams);
    const items = await this.content.menu(language);
    return { success: true, data: { language, items: items.map(menuItemDto) } };
  }

  async menuTarget(context: RequestContext) {
    const data = await this.content.target(
      context.params.id,
      languageQuery(context.url.searchParams),
    );
    return {
      success: true,
      data: {
        item: menuItemDto(data.item),
        ...(data.page ? { page: pageDto(data.page) } : {}),
        ...(data.memory ? { memory: memoryDto(data.memory) } : {}),
        ...(data.results ? { results: data.results.map((memory) => memoryDto(memory)) } : {}),
      },
    };
  }
}

export class SettingController {
  constructor(private readonly settings: SettingService) {}

  async list(context: RequestContext) {
    const data = await this.settings.list(authenticate(context.req));
    return { success: true, data: settingsDto(data) };
  }

  async update(context: RequestContext) {
    const data = await this.settings.upsertMany(
      authenticate(context.req),
      settingsInput(await readJson(context.req)),
    );
    return { success: true, data: settingsDto(data) };
  }

  async publicSettings() {
    return { success: true, data: await this.settings.publicSettings() };
  }
}

export class ReadinessController {
  constructor(private readonly readiness: ReadinessService) {}

  async status(context: RequestContext) {
    const data = await this.readiness.status();
    if (!data.ok) context.res.statusCode = 503;
    return data;
  }
}

export class CommentController {
  constructor(private readonly comments: CommentService) {}

  async list(context: RequestContext) {
    const data = await this.comments.list(
      authenticate(context.req),
      commentListQuery(context.url.searchParams),
    );
    return { success: true, data: data.map(commentDto) };
  }

  async create(context: RequestContext) {
    const data = await this.comments.create(
      authenticate(context.req),
      commentInput(await readJson(context.req)),
    );
    context.res.statusCode = 201;
    return { success: true, data: commentDto(data) };
  }

  async update(context: RequestContext) {
    const data = await this.comments.update(
      authenticate(context.req),
      context.params.id,
      commentPatchInput(await readJson(context.req)),
    );
    return { success: true, data: commentDto(data) };
  }

  async archive(context: RequestContext) {
    const data = await this.comments.archive(authenticate(context.req), context.params.id);
    return { success: true, data: commentDto(data) };
  }
}

export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  async summary(context: RequestContext) {
    const data = await this.dashboard.summary(authenticate(context.req));
    return { success: true, data };
  }
}

export class AssetController {
  constructor(private readonly assets: AssetService) {}

  async list(context: RequestContext) {
    const principal = authenticate(context.req);
    const limit = assetListLimit(context.url.searchParams);
    const params = context.url.searchParams;
    const sort = params.get("sort") || "created_desc";
    if (sort !== "created_desc" && sort !== "created_asc" && sort !== "name_asc") {
      throw new ApiError(400, "Invalid media order", "invalid_asset_sort");
    }
    const query = {
      q: params.get("q")?.trim().slice(0, 200),
      kind: params.get("kind") || undefined,
      unused: params.get("unused") === "true",
      used: params.get("used") === "true",
      sort,
    } as const;
    if (query.used && query.unused) {
      throw new ApiError(400, "Choose one usage filter", "invalid_asset_usage");
    }
    const rows = await this.assets.list(
      principal,
      limit + 1,
      cursorParam(context.url.searchParams),
      query,
    );
    const data = rows.slice(0, limit);
    return {
      success: true,
      data,
      pagination: { total: await this.assets.count(principal, query), nextCursor: rows.length > limit ? data.at(-1)?.id : null },
    };
  }

  async upload(context: RequestContext) {
    const data = await this.assets.upload(
      authenticate(context.req),
      assetUploadInput(
        await readJson(context.req, {
          maxBytes: JSON_BODY_LIMITS.assetBytes,
        }),
      ),
    );
    context.res.statusCode = 201;
    return { success: true, data };
  }

  async getUrl(context: RequestContext) {
    const data = this.assets.getUrl(authenticate(context.req), assetKeyInput(context.params.key));
    return { success: true, data };
  }

  async detail(context: RequestContext) { return { success: true, data: await this.assets.detail(authenticate(context.req), context.params.id) }; }
  async register(context: RequestContext) {
    const input = await readJson(context.req);
    if (typeof input.url !== "string" || typeof input.type !== "string") throw new ApiError(400, "Invalid media", "invalid_asset");
    return { success: true, data: await this.assets.register(authenticate(context.req), { url: input.url, type: input.type, metadata: input.metadata as Record<string, unknown> }) };
  }
  async reconcile(context: RequestContext) { return { success: true, data: await this.assets.reconcile(authenticate(context.req)) }; }

  async delete(context: RequestContext) {
    const data = await this.assets.delete(
      authenticate(context.req),
      context.params.id,
    );
    return { success: true, data };
  }
}

export class AuthController {
  constructor(private readonly auth: AuthService) {}

  async status(_context?: RequestContext) {
    return { success: true, data: await this.auth.status() };
  }

  async login(context: RequestContext) {
    assertSafeWriteOrigin(context.req);
    const input = await readJson(context.req);
    const client = requestClientAddress(context.req);
    const email = String(input.email || "")
      .trim()
      .toLowerCase()
      .slice(0, 320);
    assertRateLimit(context.res, {
      bucket: "auth-login-client",
      identity: client,
      ...REQUEST_RATE_LIMITS.loginClient,
    });
    assertRateLimit(context.res, {
      bucket: "auth-login-account",
      identity: `${client}:${email}`,
      ...REQUEST_RATE_LIMITS.loginAccount,
    });
    return { success: true, data: await this.auth.login(input) };
  }

  async setup(context: RequestContext) {
    assertSafeWriteOrigin(context.req);
    const client = requestClientAddress(context.req);
    assertRateLimit(context.res, {
      bucket: "auth-setup-probe",
      identity: client,
      ...REQUEST_RATE_LIMITS.setupProbe,
    });
    const input = await readJson(context.req);
    assertRateLimit(context.res, {
      bucket: "auth-setup",
      identity: "first-admin",
      ...REQUEST_RATE_LIMITS.setup,
    });
    const data = await this.auth.setup(input);
    context.res.statusCode = 201;
    return { success: true, data };
  }

  async account(context: RequestContext) {
    const data = await this.auth.account(authenticate(context.req));
    return { success: true, data: accountDto(data) };
  }

  async updateAccount(context: RequestContext) {
    const data = await this.auth.updateAccount(
      authenticate(context.req),
      await readJson(context.req),
    );
    return { success: true, data: { account: accountDto(data.account), token: data.token } };
  }

  async setupTwoFactor(context: RequestContext) {
    return {
      success: true,
      data: await this.auth.setupTwoFactor(authenticate(context.req), await readJson(context.req)),
    };
  }

  async enableTwoFactor(context: RequestContext) {
    const data = await this.auth.enableTwoFactor(
      authenticate(context.req),
      await readJson(context.req),
    );
    return {
      success: true,
      data: { account: accountDto(data.account), recoveryCodes: data.recoveryCodes },
    };
  }

  async disableTwoFactor(context: RequestContext) {
    const data = await this.auth.disableTwoFactor(
      authenticate(context.req),
      await readJson(context.req),
    );
    return { success: true, data: { account: accountDto(data.account) } };
  }
}
