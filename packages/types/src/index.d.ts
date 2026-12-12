export type Role = "ADMIN" | "USER" | "ANONYMOUS";
export type Visibility = "PUBLIC" | "PRIVATE" | "UNLISTED";
export type MemoryStatus = "NORMAL" | "PENDING" | "ARCHIVED" | "REJECTED";
export type CommentStatus = "NORMAL" | "PENDING" | "ARCHIVED" | "REJECTED";
export type PageStatus = "PUBLISHED" | "DRAFT" | "ARCHIVED";
export type MenuItemType =
  | "PAGE"
  | "MEMORY"
  | "SEARCH"
  | "EXTERNAL"
  | "GROUP"
  | "TERMS"
  | "CREDITS"
  | "LANGUAGE"
  | "SOUND"
  | "SHARE"
  | "LOGO";

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

export interface Attachment {
  id: string;
  memoryId?: string;
  url: string;
  type: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: string;
}

export interface AssetUpload {
  key: string;
  contentBase64: string;
  memoryId?: string;
  contentType?: string;
  metadata?: Record<string, unknown>;
}

export interface Asset {
  id: string;
  memoryId?: string;
  usageCount?: number;
  usageTitle?: string | null;
  canDelete?: boolean;
  url: string;
  type: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AssetUploadResult {
  id?: string;
  key: string;
  memoryId?: string;
  url: string;
  type: string;
  metadata?: Record<string, unknown>;
}

export interface AssetUrl {
  key: string;
  url: string;
}

export interface Memory {
  id: string;
  title: string;
  content: string;
  excerpt?: string | null;
  authorId?: string | null;
  authorName?: string | null;
  visibility: Visibility;
  status: MemoryStatus;
  latitude?: number | null;
  longitude?: number | null;
  emotion?: string | null;
  metadata: Record<string, unknown>;
  embedding?: number[] | null;
  aiSummary?: string | null;
  knowledgeGraph?: Record<string, unknown> | null;
  viewCount: number;
  attachments: Attachment[];
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

export interface ArchiveYear {
  year: number;
  published: number;
  drafts: number;
}

export type MediaKind = "image" | "live" | "video" | "audio" | "file";

export interface ArchiveSummary {
  total: number;
  published: number;
  drafts: number;
  visitors: number;
  opens: number;
  missing: number;
  visibility: Record<Visibility, number>;
  memoryYears: ArchiveYear[];
  addedYears: ArchiveYear[];
  media: {
    total: number;
    unused: number;
    kinds: Record<MediaKind, { count: number; sample: Asset | null }>;
  };
}

export interface DashboardSummary {
  archive: ArchiveSummary;
  totalMemories: number;
  pendingMemories: number;
  publishedMemories: number;
  archivedMemories: number;
  rejectedMemories: number;
  totalUsers: number;
  recentActivity: Array<Pick<Memory, "id" | "title" | "status" | "createdAt">>;
}

export interface User {
  id: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Page {
  id: string;
  slug: string;
  language: string;
  title: string;
  excerpt?: string | null;
  bodyMarkdown: string;
  status: PageStatus;
  linkedMemoryId?: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  memoryId?: string | null;
  memoryTitle?: string | null;
  authorName: string;
  authorEmail?: string | null;
  content: string;
  status: CommentStatus;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  uid: string;
  language: string;
  label: string;
  type: MenuItemType;
  targetValue?: string | null;
  url?: string | null;
  position: number;
  isVisible: boolean;
  opensNewTab: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  siteName?: string;
  siteTitle?: string;
  siteDescription?: string;
  ownerName?: string;
  ownerAlternateName?: string;
  canonicalUrl?: string;
  timezone?: string;
  defaultLanguage?: "en" | "fr" | "zh";
  anonymousSubmissions?: boolean;
  memorySharing?: boolean;
  memoryNavigation?: boolean;
  tracking?: {
    enabled?: boolean;
    umamiSrc?: string;
    umamiWebsiteId?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface AuthSession {
  token: string;
  user: {
    id?: string;
    role: Role;
    email: string;
  };
}

export interface AgentQuery {
  query: string;
  limit?: number;
}

export interface AgentAnswer {
  query: string;
  answer: string;
  citations: Array<Pick<Memory, "id" | "title" | "excerpt"> & { url: string }>;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: ApiErrorDetail;
  meta?: Record<string, unknown>;
}

export type ApiResult<T> = ApiResponse<T> | ApiErrorResponse;
