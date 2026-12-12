import type {
  AgentQueryInput,
  AssetUploadInput,
  CommentInput,
  CommentStatus,
  CommentUpdateInput,
  MenuItemInput,
  MenuItemType,
  MenuItemUpdateInput,
  MemoryInput,
  MemoryStatus,
  MemoryUpdateInput,
  PageInput,
  PageStatus,
  PageUpdateInput,
  Visibility,
} from "./domain.js";
import {
  commentStatuses,
  menuItemTypes,
  memoryStatuses,
  pageStatuses,
  visibilityValues as schemaVisibilityValues,
} from "@i-remember/database";
import { ApiError } from "./errors.js";
import type { CommentListQuery, MemoryListQuery } from "./repositories.js";

const visibilityValues = new Set<string>(schemaVisibilityValues);
const memoryStatusValues = new Set<string>(memoryStatuses);
const commentStatusValues = new Set<string>(commentStatuses);
const pageStatusValues = new Set<string>(pageStatuses);
const menuItemTypeValues = new Set<string>(menuItemTypes);
const languageValues = new Set(["en", "fr", "zh"]);

function text(value: unknown, fallback = "", max = 1000) {
  return String(value ?? fallback)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function bodyText(value: unknown, fallback = "", max = Infinity) {
  return String(value ?? fallback)
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .trim()
    .slice(0, max);
}

function optionalNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const next = Number(value);
  if (!Number.isFinite(next)) throw new ApiError(400, "Invalid numeric value", "invalid_number");
  return next;
}

function coordinate(value: unknown, min: number, max: number, code: string) {
  const next = optionalNumber(value);
  if (next === undefined) return undefined;
  if (next < min || next > max) throw new ApiError(400, "Invalid coordinate", code);
  return next;
}

function limitParam(searchParams: URLSearchParams, fallback = 100) {
  const raw = searchParams.get("limit");
  if (raw === null || raw === "") return fallback;
  const limit = Number(raw);
  if (!Number.isFinite(limit) || limit < 1) {
    throw new ApiError(400, "Invalid limit", "invalid_limit");
  }
  return Math.min(Math.floor(limit), 200);
}

function has(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function bool(value: unknown, fallback?: boolean) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  throw new ApiError(400, "Invalid boolean value", "invalid_boolean");
}

function language(value: unknown, fallback = "en") {
  const next = text(value, fallback, 12).toLowerCase();
  if (!languageValues.has(next)) throw new ApiError(400, "Invalid language", "invalid_language");
  return next;
}

function publicMemoryId(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const next = String(value).trim();
  if (!/^[A-Za-z][A-Za-z0-9-]{3,31}$/.test(next)) {
    throw new ApiError(400, "Use 4–32 letters, numbers or hyphens, starting with a letter", "invalid_public_id");
  }
  return next;
}

function memoryDateInput(value: unknown) {
  if (value === null) return null;
  if (typeof value === "string" && /^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(value + "T00:00:00.000Z");
    if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) return value;
  }
  throw new ApiError(400, "Enter a valid memory date (YYYY-MM-DD).", "invalid_memory_date");
}

function metadata(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function embedding(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new ApiError(400, "Invalid embedding", "invalid_embedding");
  return value.map((item) => {
    const next = Number(item);
    if (!Number.isFinite(next)) throw new ApiError(400, "Invalid embedding", "invalid_embedding");
    return next;
  });
}

function tags(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const raw = Array.isArray(value) ? value : String(value).split(",");
  const seen = new Set<string>();
  return raw
    .map((tag) => text(tag, "", 80))
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 24);
}

function attachments(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new ApiError(400, "Invalid attachments", "invalid_attachments");
  if (value.length > 24) {
    throw new ApiError(400, "A memory can have at most 24 attachments", "too_many_attachments");
  }
  return value.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ApiError(400, "Invalid attachment", "invalid_attachment");
    }
    const record = item as Record<string, unknown>;
    const id = record.id === undefined ? undefined : String(record.id);
    if (id !== undefined && !/^[a-zA-Z0-9_-]{1,240}$/.test(id)) {
      throw new ApiError(400, "Invalid attachment ID", "invalid_attachment_id");
    }
    const url = text(record.url, "", 2000);
    if (!url) throw new ApiError(400, "Attachment URL is required", "missing_attachment_url");
    return {
      ...(id ? { id } : {}),
      url,
      type: text(record.type ?? record.contentType, "application/octet-stream", 120),
      metadata:
        record.metadata && typeof record.metadata === "object" && !Array.isArray(record.metadata)
          ? (record.metadata as Record<string, unknown>)
          : undefined,
    };
  });
}

function base64Content(value: unknown) {
  const raw = bodyText(value, "", 15 * 1024 * 1024);
  const content = (raw.includes(",") ? raw.split(",").pop() || "" : raw).replace(/\s+/g, "");
  if (!content) throw new ApiError(400, "Asset content is required", "missing_asset_content");
  if (
    !/^[A-Za-z0-9+/]+={0,2}$/.test(content) ||
    /=[^=]/.test(content) ||
    content.length % 4 === 1
  ) {
    throw new ApiError(400, "Invalid asset content", "invalid_asset_content");
  }
  return content;
}

export function assetKeyInput(value: unknown, missingCode = "invalid_asset_key") {
  const parts = text(value, "", 240).replace(/\\/g, "/").split("/").filter(Boolean);
  if (!parts.length) {
    throw new ApiError(400, "Asset key is required", missingCode);
  }
  if (parts.some((part) => part === "." || part === "..")) {
    throw new ApiError(400, "Invalid asset key", "invalid_asset_key");
  }
  return parts.join("/");
}

export function pageSlugInput(value: unknown, missingCode = "invalid_page_slug") {
  const slug = text(value, "", 120).toLowerCase();
  if (!slug) throw new ApiError(400, "Page slug is required", missingCode);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new ApiError(400, "Invalid page slug", "invalid_page_slug");
  }
  return slug;
}

export function memoryInput(value: Record<string, unknown>): MemoryInput {
  if (has(value, "legacyId") || has(value, "legacy_id")) {
    throw new ApiError(400, "Legacy memory ids are not supported", "unsupported_legacy_id");
  }
  const title = text(value.title, "", 180);
  const content = bodyText(value.content ?? value.bodyMarkdown ?? value.text);
  const draftKey = value.draftKey === undefined ? undefined : String(value.draftKey);
  if (draftKey !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(draftKey)) {
    throw new ApiError(400, "Invalid draft key", "invalid_draft_key");
  }
  const visibility = text(value.visibility, "PUBLIC", 20).toUpperCase();
  const status = has(value, "status") ? text(value.status, "NORMAL", 20).toUpperCase() : "";

  if (!title && (status !== "PENDING" || !content)) {
    throw new ApiError(400, "Enter a title for this memory.", "missing_title");
  }
  if (!content && status !== "PENDING") {
    throw new ApiError(400, "Write some content before publishing this memory.", "missing_content");
  }
  if (!visibilityValues.has(visibility)) {
    throw new ApiError(400, "Invalid visibility", "invalid_visibility");
  }
  if (status && !memoryStatusValues.has(status)) {
    throw new ApiError(400, "Invalid status", "invalid_status");
  }

  return {
    draftKey,
    memoryDate: has(value, "memoryDate") ? memoryDateInput(value.memoryDate) : undefined,
    title,
    content,
    publicId: publicMemoryId(value.publicId ?? value.public_id),
    authorId:
      value.authorId || value.author_id
        ? text(value.authorId ?? value.author_id, "", 240)
        : undefined,
    authorName: text(value.authorName ?? value.author, "Anonymous", 120),
    visibility: visibility as Visibility,
    status: status ? (status as MemoryStatus) : undefined,
    latitude: coordinate(value.latitude, -90, 90, "invalid_latitude"),
    longitude: coordinate(value.longitude, -180, 180, "invalid_longitude"),
    emotion: value.emotion ? text(value.emotion, "", 80) : undefined,
    metadata:
      value.metadata && typeof value.metadata === "object" && !Array.isArray(value.metadata)
        ? (value.metadata as Record<string, unknown>)
        : undefined,
    embedding: embedding(value.embedding),
    aiSummary:
      value.aiSummary || value.ai_summary
        ? text(value.aiSummary ?? value.ai_summary, "", 4000)
        : undefined,
    knowledgeGraph: metadata(value.knowledgeGraph ?? value.knowledge_graph),
    attachments: attachments(value.attachments),
    tags: tags(value.tags),
  };
}

export function memoryListQuery(searchParams: URLSearchParams): MemoryListQuery {
  if (searchParams.has("legacyId") || searchParams.has("legacy_id")) {
    throw new ApiError(400, "Legacy memory ids are not supported", "unsupported_legacy_id");
  }
  const active = searchParams.get("active") === "true";
  const status = text(searchParams.get("status"), active ? "ALL" : "NORMAL", 20).toUpperCase();
  const visibility = text(searchParams.get("visibility"), active ? "ALL" : "PUBLIC", 20).toUpperCase();
  const memoryYear = searchParams.get("memoryYear") ?? undefined;
  const addedYear = searchParams.get("addedYear") ?? undefined;
  const submissions = searchParams.get("submissions");
  const year = /^(?!0000)\d{4}$/;
  if (memoryYear !== undefined && memoryYear !== "missing" && !year.test(memoryYear)) {
    throw new ApiError(400, "Invalid memory year", "invalid_memory_year");
  }
  if (addedYear !== undefined && !year.test(addedYear)) {
    throw new ApiError(400, "Invalid year added", "invalid_added_year");
  }
  const limit = limitParam(searchParams);

  if (status !== "ALL" && !memoryStatusValues.has(status)) {
    throw new ApiError(400, "Invalid status", "invalid_status");
  }
  if (visibility !== "ALL" && !visibilityValues.has(visibility)) {
    throw new ApiError(400, "Invalid visibility", "invalid_visibility");
  }

  return {
    cursor: cursorParam(searchParams),
    offset: Math.min(1000000, Math.max(0, Number.parseInt(searchParams.get("offset") || "0", 10) || 0)),
    sort: ["views_asc", "views_desc", "updated_desc"].includes(searchParams.get("sort") || "") ? searchParams.get("sort") as "views_asc" | "views_desc" | "updated_desc" : undefined,
    active,
    memoryYear,
    addedYear,
    submissions: submissions === "exclude" ? "exclude" : submissions === "true",
    longForm: searchParams.get("longForm") === "true",
    summary: searchParams.get("summary") === "true",
    q: searchParams.get("q") || searchParams.get("tag") || undefined,
    limit,
    status: status === "ALL" ? "all" : (status as MemoryStatus),
    visibility: visibility === "ALL" ? "all" : (visibility as Visibility),
  };
}

export function memoryPatchInput(value: Record<string, unknown>): MemoryUpdateInput {
  const input: MemoryUpdateInput = {};

  if (has(value, "expectedUpdatedAt")) input.expectedUpdatedAt = String(value.expectedUpdatedAt);
  if (has(value, "memoryDate")) input.memoryDate = memoryDateInput(value.memoryDate);
  if (has(value, "title")) {
    input.title = text(value.title, "", 180);
  }
  if (has(value, "legacyId") || has(value, "legacy_id")) {
    throw new ApiError(400, "Legacy memory ids are not supported", "unsupported_legacy_id");
  }
  if (has(value, "publicId") || has(value, "public_id")) {
    input.publicId = publicMemoryId(value.publicId ?? value.public_id);
    if (!input.publicId) throw new ApiError(400, "Public ID cannot be empty", "invalid_public_id");
  }

  if (has(value, "content") || has(value, "bodyMarkdown") || has(value, "text")) {
    input.content = bodyText(value.content ?? value.bodyMarkdown ?? value.text);
  }

  if (has(value, "authorName") || has(value, "author")) {
    input.authorName = text(value.authorName ?? value.author, "", 120);
  }

  if (has(value, "authorId") || has(value, "author_id")) {
    const authorId = text(value.authorId ?? value.author_id, "", 240);
    if (authorId) input.authorId = authorId;
  }

  if (has(value, "visibility")) {
    const visibility = text(value.visibility, "", 20).toUpperCase();
    if (!visibilityValues.has(visibility)) {
      throw new ApiError(400, "Invalid visibility", "invalid_visibility");
    }
    input.visibility = visibility as Visibility;
  }

  if (has(value, "status")) {
    const status = text(value.status, "", 20).toUpperCase();
    if (!memoryStatusValues.has(status)) {
      throw new ApiError(400, "Invalid status", "invalid_status");
    }
    input.status = status as MemoryStatus;
  }

  if (has(value, "latitude"))
    input.latitude = coordinate(value.latitude, -90, 90, "invalid_latitude");
  if (has(value, "longitude"))
    input.longitude = coordinate(value.longitude, -180, 180, "invalid_longitude");
  if (has(value, "emotion"))
    input.emotion = value.emotion ? text(value.emotion, "", 80) : undefined;
  if (has(value, "metadata")) {
    input.metadata =
      value.metadata && typeof value.metadata === "object" && !Array.isArray(value.metadata)
        ? (value.metadata as Record<string, unknown>)
        : undefined;
  }
  if (has(value, "embedding")) input.embedding = embedding(value.embedding);
  if (has(value, "aiSummary") || has(value, "ai_summary")) {
    input.aiSummary = text(value.aiSummary ?? value.ai_summary, "", 4000);
  }
  if (has(value, "knowledgeGraph") || has(value, "knowledge_graph")) {
    input.knowledgeGraph = metadata(value.knowledgeGraph ?? value.knowledge_graph);
  }
  if (has(value, "attachments")) input.attachments = attachments(value.attachments) || [];
  if (has(value, "tags")) input.tags = tags(value.tags) || [];

  if (!Object.keys(input).length)
    throw new ApiError(400, "No memory fields to update", "empty_patch");
  return input;
}

export function assetUploadInput(value: Record<string, unknown>): AssetUploadInput {
  const key = assetKeyInput(value.key ?? value.filename, "missing_asset_key");
  const contentType = value.contentType
    ? text(value.contentType, "", 120)
    : "application/octet-stream";

  const contentBase64 = base64Content(value.contentBase64 ?? value.data);

  return {
    key,
    contentBase64,
    memoryId:
      value.memoryId || value.memory_id
        ? text(value.memoryId ?? value.memory_id, "", 240)
        : undefined,
    contentType,
    metadata:
      value.metadata && typeof value.metadata === "object" && !Array.isArray(value.metadata)
        ? (value.metadata as Record<string, unknown>)
        : undefined,
  };
}

export function languageQuery(searchParams: URLSearchParams) {
  return language(searchParams.get("language") ?? searchParams.get("ln") ?? "en");
}

export function pageInput(value: Record<string, unknown>): PageInput {
  const slug = pageSlugInput(value.slug, "missing_page_slug");
  const title = text(value.title, "", 180);
  const status = text(value.status, "DRAFT", 20).toUpperCase();

  if (!title) throw new ApiError(400, "Page title is required", "missing_page_title");
  if (!pageStatusValues.has(status)) {
    throw new ApiError(400, "Invalid page status", "invalid_page_status");
  }

  return {
    navigationVisible: bool(value.navigationVisible),
    slug,
    language: language(value.language ?? value.ln ?? "en"),
    title,
    excerpt: value.excerpt ? text(value.excerpt, "", 600) : undefined,
    bodyMarkdown: bodyText(value.bodyMarkdown ?? value.body_markdown ?? value.content),
    status: status as PageStatus,
    linkedMemoryId:
      value.linkedMemoryId || value.linked_memory_id
        ? text(value.linkedMemoryId ?? value.linked_memory_id, "", 240)
        : undefined,
    metadata: metadata(value.metadata),
  };
}

export function pagePatchInput(value: Record<string, unknown>): PageUpdateInput {
  const input: PageUpdateInput = {};
  if (has(value, "expectedUpdatedAt")) input.expectedUpdatedAt = String(value.expectedUpdatedAt);
  if (has(value, "navigationVisible")) input.navigationVisible = bool(value.navigationVisible);
  if (has(value, "slug")) {
    input.slug = pageSlugInput(value.slug, "missing_page_slug");
  }
  if (has(value, "language") || has(value, "ln"))
    input.language = language(value.language ?? value.ln);
  if (has(value, "title")) {
    input.title = text(value.title, "", 180);
    if (!input.title) throw new ApiError(400, "Page title is required", "missing_page_title");
  }
  if (has(value, "excerpt"))
    input.excerpt = value.excerpt ? text(value.excerpt, "", 600) : "";
  if (has(value, "bodyMarkdown") || has(value, "body_markdown") || has(value, "content")) {
    input.bodyMarkdown = bodyText(
      value.bodyMarkdown ?? value.body_markdown ?? value.content,
    );
  }
  if (has(value, "status")) {
    const status = text(value.status, "", 20).toUpperCase();
    if (!pageStatusValues.has(status)) {
      throw new ApiError(400, "Invalid page status", "invalid_page_status");
    }
    input.status = status as PageStatus;
  }
  if (has(value, "linkedMemoryId") || has(value, "linked_memory_id")) {
    input.linkedMemoryId =
      value.linkedMemoryId || value.linked_memory_id
        ? text(value.linkedMemoryId ?? value.linked_memory_id, "", 240)
        : undefined;
  }
  if (has(value, "metadata")) input.metadata = metadata(value.metadata);
  if (!Object.keys(input).length)
    throw new ApiError(400, "No page fields to update", "empty_patch");
  return input;
}

export function menuItemInput(value: Record<string, unknown>): MenuItemInput {
  const label = text(value.label, "", 120);
  const type = text(value.type ?? value.itemType, "", 20).toUpperCase();
  if (!label) throw new ApiError(400, "Menu label is required", "missing_menu_label");
  if (!menuItemTypeValues.has(type)) {
    throw new ApiError(400, "Invalid menu item type", "invalid_menu_item_type");
  }
  return {
    uid: value.uid ? text(value.uid, "", 120) : undefined,
    language: language(value.language ?? value.ln ?? "en"),
    label,
    type: type as MenuItemType,
    targetValue:
      value.targetValue || value.target_value
        ? text(value.targetValue ?? value.target_value, "", 240)
        : undefined,
    url: value.url ? text(value.url, "", 2000) : undefined,
    position: optionalNumber(value.position),
    isVisible: bool(value.isVisible ?? value.is_visible, true),
    opensNewTab: bool(value.opensNewTab ?? value.opens_new_tab, false),
    metadata: metadata(value.metadata),
  };
}

export function menuItemPatchInput(value: Record<string, unknown>): MenuItemUpdateInput {
  const input: MenuItemUpdateInput = {};
  if (has(value, "uid")) input.uid = value.uid ? text(value.uid, "", 120) : undefined;
  if (has(value, "language") || has(value, "ln"))
    input.language = language(value.language ?? value.ln);
  if (has(value, "label")) {
    input.label = text(value.label, "", 120);
    if (!input.label) throw new ApiError(400, "Menu label is required", "missing_menu_label");
  }
  if (has(value, "type") || has(value, "itemType")) {
    const type = text(value.type ?? value.itemType, "", 20).toUpperCase();
    if (!menuItemTypeValues.has(type)) {
      throw new ApiError(400, "Invalid menu item type", "invalid_menu_item_type");
    }
    input.type = type as MenuItemType;
  }
  if (has(value, "targetValue") || has(value, "target_value")) {
    input.targetValue =
      value.targetValue || value.target_value
        ? text(value.targetValue ?? value.target_value, "", 240)
        : undefined;
  }
  if (has(value, "url")) input.url = value.url ? text(value.url, "", 2000) : undefined;
  if (has(value, "position")) input.position = optionalNumber(value.position);
  if (has(value, "isVisible") || has(value, "is_visible")) {
    input.isVisible = bool(value.isVisible ?? value.is_visible);
  }
  if (has(value, "opensNewTab") || has(value, "opens_new_tab")) {
    input.opensNewTab = bool(value.opensNewTab ?? value.opens_new_tab);
  }
  if (has(value, "metadata")) input.metadata = metadata(value.metadata);
  if (!Object.keys(input).length)
    throw new ApiError(400, "No menu fields to update", "empty_patch");
  return input;
}

function commentStatus(value: unknown, fallback = "PENDING") {
  const status = text(value, fallback, 20).toUpperCase();
  if (!commentStatusValues.has(status)) {
    throw new ApiError(400, "Invalid comment status", "invalid_comment_status");
  }
  return status as CommentStatus;
}

export function commentListQuery(searchParams: URLSearchParams): CommentListQuery {
  const status = text(searchParams.get("status"), "PENDING", 20).toUpperCase();
  const limit = limitParam(searchParams);
  if (status !== "ALL" && !commentStatusValues.has(status)) {
    throw new ApiError(400, "Invalid comment status", "invalid_comment_status");
  }
  return {
    q: searchParams.get("q") || undefined,
    limit,
    memoryId: searchParams.get("memoryId") || searchParams.get("memory_id") || undefined,
    status: status === "ALL" ? "all" : (status as CommentStatus),
  };
}

export function commentInput(value: Record<string, unknown>): CommentInput {
  const content = bodyText(value.content ?? value.body ?? value.text, "", 10000);
  if (!content) throw new ApiError(400, "Comment content is required", "missing_comment_content");
  return {
    memoryId:
      value.memoryId || value.memory_id
        ? text(value.memoryId ?? value.memory_id, "", 240)
        : undefined,
    authorName: text(value.authorName ?? value.author, "Anonymous", 120),
    authorEmail:
      value.authorEmail || value.author_email
        ? text(value.authorEmail ?? value.author_email, "", 240)
        : undefined,
    content,
    status: commentStatus(value.status),
    metadata: metadata(value.metadata),
  };
}

export function commentPatchInput(value: Record<string, unknown>): CommentUpdateInput {
  const input: CommentUpdateInput = {};
  if (has(value, "memoryId") || has(value, "memory_id")) {
    input.memoryId =
      value.memoryId || value.memory_id
        ? text(value.memoryId ?? value.memory_id, "", 240)
        : undefined;
  }
  if (has(value, "authorName") || has(value, "author"))
    input.authorName = text(value.authorName ?? value.author, "Anonymous", 120);
  if (has(value, "authorEmail") || has(value, "author_email"))
    input.authorEmail =
      value.authorEmail || value.author_email
        ? text(value.authorEmail ?? value.author_email, "", 240)
        : undefined;
  if (has(value, "content") || has(value, "body") || has(value, "text")) {
    input.content = bodyText(value.content ?? value.body ?? value.text, "", 10000);
    if (!input.content)
      throw new ApiError(400, "Comment content is required", "missing_comment_content");
  }
  if (has(value, "status")) input.status = commentStatus(value.status);
  if (has(value, "metadata")) input.metadata = metadata(value.metadata);
  if (!Object.keys(input).length)
    throw new ApiError(400, "No comment fields to update", "empty_patch");
  return input;
}

export function settingsInput(value: Record<string, unknown>) {
  if (has(value, "timezone")) {
    try { if (typeof value.timezone !== "string" || !value.timezone.trim()) throw new Error(); new Intl.DateTimeFormat("en", { timeZone: value.timezone.trim() }); }
    catch { throw new ApiError(400, "Choose a valid timezone", "invalid_timezone"); }
    value = { ...value, timezone: (value.timezone as string).trim() };
  }
  if (has(value, "publicContact")) {
    const contact = typeof value.publicContact === "string" ? value.publicContact.trim() : null;
    const isEmail = contact && /^[^\s@<>:/?#]+@[^\s@<>:/?#]+\.[^\s@<>:/?#]+$/.test(contact);
    const url = contact && URL.canParse(contact) ? new URL(contact) : null;
    const isWebPage = url && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    if (contact === null || contact.length > 500 || (contact && !isEmail && !isWebPage)) {
      throw new ApiError(400, "Enter a public email address or contact page URL", "invalid_public_contact");
    }
    value = { ...value, publicContact: contact };
  }
  if (has(value, "canonicalUrl")) {
    try {
      const url = new URL(String(value.canonicalUrl));
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
      value = { ...value, canonicalUrl: url.origin };
    } catch {
      throw new ApiError(400, "Canonical URL must be an HTTP(S) origin without a path, query, or credentials", "invalid_canonical_url");
    }
  }
  for (const [key, limit] of [["siteName", 120], ["siteDescription", 320], ["ownerName", 120], ["ownerAlternateName", 120]] as const) {
    if (has(value, key) && (typeof value[key] !== "string" || (value[key] as string).length > limit))
      throw new ApiError(400, `${key} must be text of at most ${limit} characters`, "invalid_seo_setting");
  }
  const entries = Object.entries(value).filter(([key]) => key.trim());
  if (!entries.length) throw new ApiError(400, "No settings to update", "empty_settings");
  return Object.fromEntries(entries.map(([key, next]) => [text(key, "", 120), next]));
}

export function agentQueryInput(value: Record<string, unknown>): AgentQueryInput {
  const query = text(value.query ?? value.q, "", 240);
  const requestedLimit = Number(value.limit ?? 5);
  if (!Number.isFinite(requestedLimit) || requestedLimit < 1) {
    throw new ApiError(400, "Invalid limit", "invalid_limit");
  }
  const limit = Math.min(Math.floor(requestedLimit), 10);

  if (!query) throw new ApiError(400, "Agent query is required", "missing_agent_query");

  return { query, limit };
}

export function cursorParam(searchParams: URLSearchParams) {
  const cursor = searchParams.get("cursor") || undefined;
  if (cursor && !/^[a-zA-Z0-9_-]{1,240}$/.test(cursor)) {
    throw new ApiError(400, "Invalid cursor", "invalid_cursor");
  }
  return cursor;
}
