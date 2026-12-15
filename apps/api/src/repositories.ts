import type { ArchiveSummary, DashboardSummary } from "@i-remember/types";
import type {
  AssetCreateInput,
  AssetRecord,
  AssetUsage,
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
  UserCreateInput,
  UserRecord,
  UserUpdateInput,
} from "./domain.js";

export type MemoryListQuery = {
  q?: string;
  limit?: number;
  cursor?: string;
  status?: "all" | MemoryRecord["status"];
  visibility?: "all" | MemoryRecord["visibility"];
  offset?: number;
  sort?: "views_asc" | "views_desc" | "updated_desc";
  submissions?: boolean | "exclude";
  active?: boolean;
  memoryYear?: string;
  addedYear?: string;
  timezone?: string;
  longForm?: boolean;
  summary?: boolean;
};

export type CommentListQuery = {
  q?: string;
  limit?: number;
  memoryId?: string;
  status?: "all" | CommentRecord["status"];
};

export type MemoryDashboard = Omit<DashboardSummary, "totalUsers" | "archive"> & {
  archive: Omit<ArchiveSummary, "media">;
};

export interface MemoryRepository {
  dashboard(timezone: string): Promise<MemoryDashboard>;
  list(query: MemoryListQuery): Promise<MemoryRecord[]>;
  count(query: MemoryListQuery): Promise<number>;
  get(id: string): Promise<MemoryRecord | null>;
  incrementView(id: string): Promise<MemoryRecord>;
  create(input: MemoryInput): Promise<MemoryRecord>;
  update(id: string, input: MemoryUpdateInput, publicationZone?: string): Promise<MemoryRecord>;
  archive(id: string): Promise<MemoryRecord>;
  random(exclude: string[]): Promise<MemoryRecord | null>;
}

export interface UserRepository {
  list(): Promise<UserRecord[]>;
  count(): Promise<number>;
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  create(input: UserCreateInput): Promise<UserRecord>;
  createFirstAdmin(input: UserCreateInput): Promise<UserRecord>;
  update(id: string, input: UserUpdateInput): Promise<UserRecord>;
}

export interface PageRepository {
  list(
    language?: string,
    options?: { limit: number; cursor?: string; summary?: boolean },
  ): Promise<PageRecord[]>;
  get(slug: string, language?: string): Promise<PageRecord | null>;
  create(input: PageInput): Promise<PageRecord>;
  update(slug: string, input: PageUpdateInput, language?: string): Promise<PageRecord>;
  archive(slug: string, language?: string): Promise<PageRecord>;
}

export interface MenuItemRepository {
  list(language?: string): Promise<MenuItemRecord[]>;
  reorder(language: string, previous: string[], next: string[]): Promise<void>;
  create(input: MenuItemInput): Promise<MenuItemRecord>;
  update(id: string, input: MenuItemUpdateInput): Promise<MenuItemRecord>;
  delete(id: string): Promise<void>;
}

export interface CommentRepository {
  list(query: CommentListQuery): Promise<CommentRecord[]>;
  create(input: CommentInput): Promise<CommentRecord>;
  update(id: string, input: CommentUpdateInput): Promise<CommentRecord>;
  archive(id: string): Promise<CommentRecord>;
}

export interface SettingRepository {
  list(): Promise<SettingRecord[]>;
  upsertMany(values: Record<string, unknown>): Promise<SettingRecord[]>;
}

export interface AssetRepository {
  summary(): Promise<ArchiveSummary["media"]>;
  list(limit: number, cursor?: string, query?: AssetListQuery): Promise<AssetRecord[]>;
  count(query?: AssetListQuery): Promise<number>;
  get(id: string): Promise<AssetRecord | null>;
  usage(id: string): Promise<AssetUsage[]>;
  create(input: AssetCreateInput): Promise<AssetRecord>;
  deleteUnused(id: string, remove: (asset: AssetRecord) => Promise<void>): Promise<void>;
}

export type AssetListQuery = {
  q?: string;
  kind?: string;
  unused?: boolean;
  used?: boolean;
  sort?: "created_desc" | "created_asc" | "name_asc";
};

export interface ReadinessRepository {
  check(): Promise<void>;
}
