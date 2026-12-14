import { randomUuid } from "./random-id.js";
import { EditorialLayout, ToolbarTarget } from "./EditorialLayout.jsx";
import { DashboardView, dashboardDate } from "./Dashboard.jsx";
import { AdminSidebar, Palette } from "./AdminNavigation.jsx";
import { mergeV1Dashboard } from "./v1-dashboard.js";
import { useMemoryPins } from "./memory-filters.js";
import { isAudioFile } from "../../../packages/config/src/media-limits.js";
import { uploadRequest } from "../../../packages/content/src/upload-request.js";
import { uploadVideoFile } from "../../../packages/content/src/video-upload.js";
import { isLivePhotoFile } from "../../../packages/content/src/live-photo-upload.js";
import { LeaveDraftDialog } from "./WorkspaceDialog.jsx";
import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ArrowUp, ArrowDown, GripVertical,
  Download,
  ExternalLink,
  Activity, Files, Images, LayoutDashboard, ListTree, NotebookText, PanelLeft, Plus, Settings2,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@i-remember/ui";
import { cn } from "@/lib/utils";
import { v1AuthPayload } from "./v1-auth.js";
import { mergeV1Assets, v1AssetUploadPayload } from "./v1-assets.js";
import {
  deleteV1MenuItem,
  syncV1MenuItem,
  syncV1Page,
  syncV1Settings,
} from "./v1-content.js";
import { syncV1Memory } from "./v1-memory.js";
import { collectPages } from "./pagination.js";

// Keep authoring, playback and Markdown rendering out of the dashboard bundle.
const MemoryView = lazy(() => import("./MemoryLibrary.jsx").then(m => ({ default: m.MemoryView })));
const MemoryEditor = lazy(() => import("./MemoryEditor.jsx").then(m => ({ default: m.MemoryEditor })));
const PagesWorkspace = lazy(() => import("./workspace.jsx").then(m => ({ default: m.PagesWorkspace })));
const MediaLibrary = lazy(() => import("./MediaWorkspace.jsx").then(m => ({ default: m.MediaLibrary })));

const Traffic = lazy(() => import("./Traffic.jsx"));

const routes = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "memory", label: "Memories", icon: NotebookText },
  { id: "memory-editor", hidden: true },
  { id: "pages", label: "Pages", icon: Files },
  { id: "page-editor", hidden: true },
  { id: "attachments", label: "Media library", icon: Images },
  { id: "menus", label: "Navigation", icon: ListTree },
  { id: "traffic", label: "Traffic", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings2 },
];

const routeMap = new Map(routes.map((route) => [route.id, route]));
const menuTypes = [
  "PAGE",
  "MEMORY",
  "SEARCH",
  "EXTERNAL",
  "GROUP",
  "TERMS",
  "CREDITS",
  "SOUND",
  "SHARE",
  "LOGO",
];
const v1TokenKey = "i-remember:v1-admin-token";

function normalizeRouteId(value = "") {
  const routeId = decodeURIComponent(String(value || ""))
    .replace(/^\/+|\/+$/g, "")
    .split("/")[0];
  return routeMap.has(routeId) ? routeId : "dashboard";
}

function routeFromPathname(pathname = window.location.pathname) {
  const normalized = pathname.replace(/\/+$/g, "") || "/admin";
  if (normalized === "/admin" || normalized === "/admin/index.html") return "dashboard";
  if (normalized === "/admin/pages/editor") return "page-editor";
  if (normalized === "/admin/memory/editor") return "memory-editor";
  if (!normalized.startsWith("/admin/")) return "dashboard";
  return normalizeRouteId(normalized.slice("/admin/".length));
}

function routeFromLocation() {
  return routeFromPathname();
}

function pathForRoute(routeId) {
  return `/admin/${normalizeRouteId(routeId)}`;
}

function memoryIdFromLocation() {
  return new URLSearchParams(window.location.search).get("id") || null;
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  const { envelope, ...requestOptions } = options;
  const response = await fetch(path, { ...requestOptions, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success !== true) {
    const error = new Error(
      payload.error?.message ||
        payload.message ||
        payload.errorMsg ||
        `Request failed: ${response.status}`,
    );
    error.status = response.status;
    error.code = payload.error?.code;
    throw error;
  }
  return envelope ? payload : payload.data;
}

function adminToken(value) {
  try {
    if (value === undefined) return window.sessionStorage.getItem(v1TokenKey) || "";
    if (value) window.sessionStorage.setItem(v1TokenKey, value);
    else window.sessionStorage.removeItem(v1TokenKey);
  } catch (_error) {
    return "";
  }
  return value || "";
}

async function v1Api(path, options = {}) {
  const token = adminToken();
  if (!token) throw new Error("No v1 admin token");
  return api(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

async function rememberV1Token(credentials, options = {}) {
  const path = options.setup ? "/api/v1/auth/setup" : "/api/v1/auth/login";
  const session = await api(path, {
    method: "POST",
    body: JSON.stringify(v1AuthPayload(credentials, options)),
  });
  if (session.token) adminToken(session.token);
  return session;
}

function v1Status(value) {
  const normalized = String(value || "").toUpperCase();
  if (normalized === "NORMAL") return "published";
  if (normalized === "ARCHIVED") return "archived";
  if (normalized === "REJECTED") return "rejected";
  return "pending";
}

function metadataJson(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "{}";
  return JSON.stringify(value, null, 2);
}

function v1MemoryAdmin(memory = {}) {
  const metadata = memory.metadata || {};
  const imageKey = metadata.imageKey || "revival-upload";
  const attachments = [...(memory.attachments || [])].sort((a, b) => (a.metadata?.order ?? 0) - (b.metadata?.order ?? 0));
  const previewAsset = attachments.find((asset) => /^(image|video|audio)\//.test(asset.type));
  const imageUrl =
    (/^(video|audio)\//.test(previewAsset?.type || "") ? previewAsset.metadata?.posterUrl : previewAsset?.url) ||
    `/uploads/posts/${imageKey}/resized.jpg`;
  return {
    id: memory.id,
    publicId: memory.id,
    title: memory.title,
    author: memory.authorName || "Songqi",
    authorName: memory.authorName || "Songqi",
    excerpt: memory.excerpt || String(memory.content || "").slice(0, 220),
    bodyMarkdown: memory.content || "",
    content: memory.content || "",
    language: metadata.language || "en",
    status: v1Status(memory.status),
    dbStatus: memory.status,
    visibility: memory.visibility,
    attachments,
    tags: memory.tags || [],
    source: metadata.source || "v1",
    imageKey,
    imageUrl,
    isLongForm: metadata.isLongForm === true || String(memory.content || "").length > 220,
    metadata: metadata,
    metadataJson: metadataJson(metadata),
    publicUrl: `/memory/${memory.id}`,
    viewCount: Number(memory.viewCount || 0),
    locationName: String(metadata.locationName || ""),
    memoryDate: memory.memoryDate || "",
    createdAt: memory.createdAt || "",
    updatedAt: memory.updatedAt || "",
  };
}

async function fetchRows(filters, signal) {
  const params = new URLSearchParams({ status: "all", visibility: "all", summary: "true", ...filters });
  const result = await v1Api("/api/v1/memories?" + params, { envelope: true, signal });
  return { rows: result.data.map(v1MemoryAdmin), total: result.pagination.total };
}

function v1PageAdmin(page = {}) {
  return {
    ...page,
    metadataJson: metadataJson(page.metadata),
  };
}

function v1MenuAdmin(item = {}) {
  return {
    ...item,
    parentId: String(item.metadata?.parentId || ""),
    metadataJson: metadataJson(item.metadata),
  };
}

function settingsFromV1(settings = {}, account = {}) {
  return {
    siteName: settings.siteName || "I remember,",
    siteTitle: settings.siteTitle || "Songqi",
    siteDescription: settings.siteDescription ?? "",
    ownerName: settings.ownerName ?? "",
    ownerAlternateName: settings.ownerAlternateName ?? "",
    publicContact: settings.publicContact || "",
    canonicalUrl: settings.canonicalUrl || "https://songqi.org",
    timezone: settings.timezone || "Asia/Shanghai",
    defaultLanguage: settings.defaultLanguage || "en",
    memorySharing: settings.memorySharing === true,
    memoryNavigation: settings.memoryNavigation === true,
    anonymousSubmissions: settings.anonymousSubmissions === true,
    tracking: {
      enabled: Boolean(settings.tracking?.enabled),
      umamiSrc: settings.tracking?.umamiSrc || "",
      umamiWebsiteId: settings.tracking?.umamiWebsiteId || "",
    },
    account: {
      email: account.email || "",
      hasPassword: account.hasPassword !== false,
      twoFactorEnabled: Boolean(account.twoFactorEnabled),
    },
  };
}

async function v1Bootstrap({ full = false } = {}) {
  const settings = await v1Api("/api/v1/settings");
  const language = encodeURIComponent(settings.defaultLanguage || "en");
  const [dashboard, memoryResult, pages, menu, account, assetResult] = await Promise.all([
    v1Api("/api/v1/dashboard"),
    full
      ? collectPages(v1Api, "/api/v1/memories?status=all&visibility=all")
      : v1Api(
          "/api/v1/memories?status=all&visibility=all&summary=true&sort=updated_desc&active=true&limit=4",
          { envelope: true },
        ),
    collectPages(v1Api, `/api/v1/pages?language=${language}&summary=${!full}`),
    v1Api(`/api/v1/menu-items?language=${language}`),
    v1Api("/api/v1/auth/account"),
    full ? collectPages(v1Api, "/api/v1/assets") : [],
  ]);
  const memories = (full ? memoryResult : memoryResult.data).map(v1MemoryAdmin);
  const payload = {
    language: settings.defaultLanguage || "en",
    counts: {
      totalMemory: dashboard.totalMemories,
      pendingMemory: dashboard.pendingMemories,
      publishedMemory: dashboard.publishedMemories,
      archivedMemory: dashboard.archivedMemories,
      rejectedMemory: dashboard.rejectedMemories,
      users: dashboard.totalUsers,
      pages: pages.length,
      menuItems: menu.length,
      attachments: full ? assetResult.length : dashboard.archive?.media.total,
    },
    ...(!full && { archive: dashboard.archive, recent: memories }),
    memories,
    pages: pages.map(v1PageAdmin),
    menu: menu.map(v1MenuAdmin),
    attachments: [],
    settings: settingsFromV1(settings, account),
  };
  return { ...mergeV1Assets(payload, assetResult), counts: payload.counts };
}

function dataUrlBase64(value = "") {
  return String(value).includes(",") ? String(value).split(",").pop() : String(value);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(reader.error || new Error("File read failed")));
    reader.readAsDataURL(file);
  });
}

function downloadJson(filename, value) {
  downloadBlob(filename, JSON.stringify(value, null, 2), "application/json");
}

function downloadText(filename, value) {
  downloadBlob(filename, value, "text/plain");
}

function downloadBlob(filename, value, type) {
  const blob = new Blob([value], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function AdminSelect({ value, onValueChange, options, placeholder, className, ariaLabel }) {
  const [trigger, setTrigger] = useState(null);
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger ref={setTrigger} className={cn("w-full", className)} aria-label={ariaLabel}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        container={trigger?.closest(".i-remember-admin")}
        className="admin-select-menu"
      >
        {options.map((option) => (
          <SelectItem key={option.value || option} value={option.value || option}>
            {option.label || option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function TextField({ label, description, value, onChange, type = "text", ...props }) {
  const generatedId = useId();
  const { id: providedId, ...inputProps } = props;
  const inputId = providedId || generatedId;
  return (
    <Field>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Input
        id={inputId}
        type={type}
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        {...inputProps}
      />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}

function TextareaField({ label, description, value, onChange, rows = 5, ...props }) {
  const generatedId = useId();
  const { id: providedId, ...textareaProps } = props;
  const inputId = providedId || generatedId;
  return (
    <Field>
      <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
      <Textarea
        id={inputId}
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        {...textareaProps}
      />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </Field>
  );
}

function ToggleField({ label, description, checked, onCheckedChange, className }) {
  const inputId = useId();
  return (
    <Field
      orientation="horizontal"
      className={cn("items-start justify-between rounded-lg border bg-card/40 p-3", className)}
    >
      <div className="space-y-1">
        <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
        {description ? <FieldDescription>{description}</FieldDescription> : null}
      </div>
      <Switch id={inputId} aria-label={label} checked={checked} onCheckedChange={onCheckedChange} />
    </Field>
  );
}

function TotpQrCode({ value }) {
  const canvasRef = useRef(null);

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!canvasRef.current || !value) return;
    let active = true;
    import("qrcode")
      .then(({ default: qr }) => {
        if (active && canvasRef.current)
          return qr.toCanvas(canvasRef.current, value, {
            width: 192,
            margin: 2,
            color: { dark: "#111827", light: "#ffffff" },
          });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (failed)
    return (
      <p className="admin-field-help">
        Use the setup key to add this account to your authenticator.
      </p>
    );
  return (
    <div className="w-fit rounded-lg border bg-white p-3">
      <canvas ref={canvasRef} width="192" height="192" aria-label="Two-factor QR code" />
    </div>
  );
}

function useVisualViewportVariables() {
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const update = () => {
      const viewportHeight = viewport?.height || window.innerHeight;
      const viewportOffset = viewport?.offsetTop || 0;
      root.style.setProperty("--admin-visual-viewport-height", `${viewportHeight}px`);
      root.style.setProperty("--admin-visual-viewport-offset", `${viewportOffset}px`);
      root.classList.toggle(
        "admin-keyboard-open",
        Boolean(viewport && window.innerHeight - viewport.height > 120),
      );
    };

    update();
    viewport?.addEventListener("resize", update, { passive: true });
    viewport?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });

    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      root.style.removeProperty("--admin-visual-viewport-height");
      root.style.removeProperty("--admin-visual-viewport-offset");
      root.classList.remove("admin-keyboard-open");
    };
  }, []);
}

function useBodyScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined;

    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };

    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";

    return () => {
      body.style.overflow = previous.overflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      window.scrollTo(0, scrollY);
    };
  }, [active]);
}

function useDialogFocusTrap(open, containerRef, initialFocusRef, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const focusFrame = window.requestAnimationFrame(() => {
      (initialFocusRef.current || containerRef.current)?.focus?.();
    });
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (document.querySelector('[role="menu"]')) return;
        event.preventDefault();
        closeRef.current?.();
        return;
      }
      if (event.key !== "Tab" || !containerRef.current) return;

      const focusable = [
        ...containerRef.current.querySelectorAll(
          'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => !element.hidden && element.getClientRects().length > 0);
      if (!focusable.length) {
        event.preventDefault();
        containerRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", handleKeyDown, true);
      previouslyFocused?.focus?.();
    };
  }, [open, containerRef, initialFocusRef]);
}

export function AdminApp() {
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [toolbarTarget, setToolbarTarget] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [route, setRoute] = useState(routeFromLocation);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [memoryPins, toggleMemoryPin] = useMemoryPins();
  const mediaContext = useRef(window.history.state?.mediaList || null);
  const [archiveRevision, setArchiveRevision] = useState(0);
  const invalidateArchive = () => setArchiveRevision((value) => value + 1);
  const listContext = useRef(window.history.state?.memoryList || null);
  const [selectedMemoryId, setSelectedMemoryId] = useState(memoryIdFromLocation);
  const [selectedPageSlug, setSelectedPageSlug] = useState(
    () => new URLSearchParams(window.location.search).get("slug") || "",
  );
  const [selectedMenuId, setSelectedMenuId] = useState(null);
  const [newMenuItem, setNewMenuItem] = useState(null);
  const [settingsTab, setSettingsTab] = useState("site");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("songqi-admin:sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const searchTriggerRef = useRef(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [newDraftVersion, setNewDraftVersion] = useState(0);
  const [savingMemory, setSavingMemory] = useState(false);
  const [newMemoryAttachment, setNewMemoryAttachment] = useState(null);
  const [savingPage, setSavingPage] = useState(false);
  const [savingOther, setSavingOther] = useState(false);
  const dirtyRef = useRef(false);
  const actionRef = useRef(false);
  const uploadRef = useRef(false);
  const reportUpload = useCallback((value) => {
    uploadRef.current = value;
  }, []);
  const locationRef = useRef(window.location.href);
  const originState = useRef(window.history.state);
  useEffect(() => {
    // popstate runs after the browser has changed entries. Keep the editor's
    // return path if the owner chooses to stay and finish an unsaved change.
    originState.current = window.history.state;
  }, [route, newDraftVersion]);
  const reportDirty = useCallback((dirty) => {
    dirtyRef.current = dirty;
    setEditorDirty(dirty);
    if (dirty) setNotice("");
  }, []);
  function canLeaveEditor(retry) {
    if (actionRef.current || uploadRef.current) {
      setNotice("Please wait for the current operation to finish.");
      return false;
    }
    if (!dirtyRef.current) return true;
    setMobileNavOpen(false);
    setSpotlightOpen(false);
    setPendingNavigation(() => retry);
    return false;
  }
  useEffect(() => {
    const preventUnload = (event) => {
      if (!dirtyRef.current && !actionRef.current && !uploadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", preventUnload);
    return () => window.removeEventListener("beforeunload", preventUnload);
  }, []);

  useVisualViewportVariables();
  useBodyScrollLock(mobileNavOpen || spotlightOpen);

  useEffect(() => {
    let active = true;
    Promise.all([
      api("/api/v1/auth/status").catch(() => ({ needsSetup: false })),
      adminToken()
        ? v1Api("/api/v1/auth/account")
            .then(() => true)
            .catch(() => false)
        : false,
    ])
      .then(([status, hasSession]) => {
        if (active) {
          setNeedsSetup(Boolean(status.needsSetup));
          setAuthenticated(Boolean(hasSession));
        }
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshData = useCallback(async () => {
    const target = new URL(window.location.href);
    const targetRoute = routeFromLocation();
    setLoading(true);
    setError("");
    try {
      const payload = await v1Bootstrap();
      let selectedId = targetRoute === "memory-editor" ? target.searchParams.get("id") : null;
      let selectedSlug = targetRoute === "page-editor" ? target.searchParams.get("slug") : null;
      let replacement = null;
      if (selectedId) {
        // Direct links and browser history can point outside the cached list.
        const record = await v1Api(`/api/v1/memories/${encodeURIComponent(selectedId)}`);
        payload.memories = [
          ...payload.memories.filter((item) => item.id !== record.id),
          v1MemoryAdmin(record),
        ];
        const ownerPage = payload.pages.find(
          (page) => page.linkedMemoryId === record.id || page.slug === record.metadata?.pageSlug,
        );
        if (ownerPage) {
          selectedSlug = ownerPage.slug;
          replacement = `/admin/pages/editor?slug=${encodeURIComponent(selectedSlug)}`;
        } else if (selectedId !== record.id) {
          const canonical = new URL(target);
          canonical.searchParams.set("id", record.id);
          replacement = canonical.href;
        }
        selectedId = record.id;
      }
      if (selectedSlug) {
        const page = v1PageAdmin(
          await v1Api(
            `/api/v1/pages/${encodeURIComponent(selectedSlug)}?language=${encodeURIComponent(payload.settings.defaultLanguage)}`,
          ),
        );
        payload.pages = [...payload.pages.filter((item) => item.id !== page.id), page];
      }
      if (window.location.href !== target.href) return false;
      if (replacement) {
        window.history.replaceState(window.history.state, "", replacement);
        locationRef.current = window.location.href;
        setRoute(routeFromLocation());
      }
      if (selectedId) setSelectedMemoryId(selectedId);
      if (selectedSlug) setSelectedPageSlug(selectedSlug);
      setData({ ...payload });
      setSelectedMenuId((current) =>
        payload.menu.some((item) => item.id === current) ? current : payload.menu[0]?.id || null,
      );
      return true;
    } catch (apiError) {
      if (window.location.href === target.href) setError(apiError.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleLocation = async () => {
      const targetUrl = window.location.href;
      const targetState = window.history.state;
      setMobileNavOpen(false);
      setSpotlightOpen(false);
      if (
        !canLeaveEditor(() => {
          window.history.pushState(targetState, "", targetUrl);
          handleLocation();
        })
      ) {
        window.history.pushState(originState.current, "", locationRef.current);
        return;
      }
      const targetRoute = routeFromLocation();
      if (
        targetRoute === "page-editor" ||
        (targetRoute === "memory-editor" && memoryIdFromLocation())
      ) {
        if (!(await refreshData())) {
          if (window.location.href === targetUrl)
            window.history.replaceState(originState.current, "", locationRef.current);
          return;
        }
      }
      if (targetState?.memoryList) listContext.current = targetState.memoryList;
      if (targetState?.mediaList) mediaContext.current = targetState.mediaList;
      setNewMemoryAttachment(null);
      reportDirty(false);
      setNewDraftVersion((value) => value + 1);
      locationRef.current = window.location.href;
      setRoute(routeFromLocation());
      setNewMenuItem(null);
      setSelectedMemoryId(memoryIdFromLocation());
      setSelectedPageSlug(new URLSearchParams(window.location.search).get("slug") || "");
    };
    window.addEventListener("popstate", handleLocation);
    window.addEventListener("hashchange", handleLocation);
    return () => {
      window.removeEventListener("popstate", handleLocation);
      window.removeEventListener("hashchange", handleLocation);
    };
  }, []);

  useEffect(() => {
    if (authenticated) refreshData();
  }, [authenticated, refreshData]);

  useEffect(() => {
    if (!authenticated) return;
    const handleShortcut = (event) => {
      if (
        document.querySelector(
          '[role="dialog"]:not(.admin-mobile-sheet):not(.palette),[role="alertdialog"],[role="menu"]',
        )
      )
        return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!spotlightOpen) openSpotlight();
      }
      if (event.key === "Escape") {
        setSpotlightOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    const desktop = window.matchMedia("(min-width: 900px)");
    const closeDrawer = () => setMobileNavOpen(false);
    desktop.addEventListener("change", closeDrawer);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      desktop.removeEventListener("change", closeDrawer);
    };
  }, [authenticated, spotlightOpen, mobileNavOpen]);

  useEffect(() => {
    if (!authenticated || !archiveRevision) return;
    // Coalesce bursts of uploads and autosaves. Refresh only aggregates and
    // thumbnails, without replacing the live editor or its draft.
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [dashboard, recent] = await Promise.all([
          v1Api("/api/v1/dashboard", { signal: controller.signal }),
          fetchRows({ active: true, sort: "updated_desc", limit: 4 }, controller.signal),
        ]);
        if (!controller.signal.aborted) {
          setData(
            (current) =>
              current && mergeV1Dashboard({ ...current, recent: recent.rows }, dashboard),
          );
        }
      } catch (err) {
        if (!controller.signal.aborted) setError("Could not refresh the archive. " + err.message);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [authenticated, archiveRevision]);

  useEffect(() => {
    if (!authenticated || route !== "dashboard") return;
    const onFocus = () => setArchiveRevision((value) => value + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [authenticated, route]);

  useEffect(() => {
    // A new admin screen starts below its own top bar, not at the old page's scroll offset.
    if (
      route === "memory-editor" &&
      new URLSearchParams(window.location.search).get("section") === "settings"
    )
      return;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [route, newDraftVersion]);

  function navigate(nextRoute, nextSettingsTab = "site", query) {
    if (
      query === undefined &&
      nextRoute === route &&
      (nextRoute !== "settings" || nextSettingsTab === settingsTab)
    ) {
      setMobileNavOpen(false);
      return;
    }
    if (!canLeaveEditor(() => navigate(nextRoute, nextSettingsTab, query))) return;
    reportDirty(false);

    setNewDraftVersion((value) => value + 1);
    const target = routeMap.has(nextRoute) ? nextRoute : "dashboard";
    if (target !== "menus") setNewMenuItem(null);
    const context =
      target === "memory" ? listContext : target === "attachments" ? mediaContext : null;
    if (context && query !== undefined)
      context.current = { path: pathForRoute(target) + query, state: { route: target } };
    const list = context?.current;
    const targetPath = list?.path || pathForRoute(target);
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.pushState(list?.state || { route: target }, "", targetPath);
    }
    if (target === "dashboard") invalidateArchive();
    locationRef.current = window.location.href;
    setRoute(target);
    if (target === "settings") setSettingsTab(nextSettingsTab);
    setNotice("");
    setError("");
    setMobileNavOpen(false);
  }

  function selectMenu(id) {
    if (!newMenuItem && id === selectedMenuId) return;
    if (!canLeaveEditor(() => selectMenu(id))) return;
    reportDirty(false);
    setNewMenuItem(null);
    setSelectedMenuId(id);
    setError("");
    setNotice("");
  }

  function selectSettingsTab(tab) {
    if (!canLeaveEditor(() => selectSettingsTab(tab))) return;
    reportDirty(false);
    setSettingsTab(tab);
    setError("");
    setNotice("");
  }

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem("songqi-admin:sidebar-collapsed", String(next));
      } catch {
        // Keep the in-memory preference when local storage is unavailable.
      }
      return next;
    });
  }

  function openSpotlight(trigger) {
    searchTriggerRef.current = mobileNavOpen
      ? document.querySelector(".admin-mobile-menu")
      : trigger || document.activeElement;
    setMobileNavOpen(false);
    setSpotlightOpen(true);
  }

  function closeSpotlight() {
    setSpotlightOpen(false);
    window.setTimeout(() => searchTriggerRef.current?.focus?.(), 0);
  }

  async function handleLogin(credentials) {
    setLoading(true);
    setError("");
    try {
      const result = await rememberV1Token(credentials);
      if (result?.requiresTwoFactor) return result;
      const session = { authenticated: true };
      setAuthenticated(true);
      return session;
    } catch (loginError) {
      setError(loginError.message);
      throw loginError;
    } finally {
      setLoading(false);
    }
  }

  async function handleSetup(credentials) {
    setLoading(true);
    setError("");
    try {
      await rememberV1Token(credentials, { setup: true });
      const session = { authenticated: true };
      setNeedsSetup(false);
      setAuthenticated(true);
      window.history.replaceState({ route: "dashboard" }, "", "/admin");
      setRoute("dashboard");
      return session;
    } catch (setupError) {
      setError(setupError.message);
      throw setupError;
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    if (!canLeaveEditor(handleLogout)) return;
    reportDirty(false);
    adminToken("");
    listContext.current = mediaContext.current = null;
    setMobileNavOpen(false);
    setArchiveRevision(0);
    setAuthenticated(false);
    setData(null);
    window.history.replaceState({ route: "dashboard" }, "", "/admin");
    setRoute("dashboard");
  }

  async function runAction(label, action) {
    setNotice("");
    setError("");
    try {
      const result = await action();
      setNotice(label);
      return result;
    } catch (actionError) {
      setError(actionError.message);
      return null;
    }
  }

  async function runEditorAction(label, action) {
    if (actionRef.current) return null;
    actionRef.current = true;
    setSavingOther(true);
    try {
      return await runAction(label, async () => {
        const result = await action();
        reportDirty(false);
        return result;
      });
    } finally {
      actionRef.current = false;
      setSavingOther(false);
    }
  }

  async function saveMemoryDate(memory, memoryDate) {
    const saved = await v1Api("/api/v1/memories/" + encodeURIComponent(memory.id), {
      method: "PATCH",
      body: JSON.stringify({ memoryDate: memoryDate || null, expectedUpdatedAt: memory.updatedAt }),
    });
    invalidateArchive();
    return v1MemoryAdmin(saved);
  }

  function editorOrigin(routeName) {
    return {
      route: routeName,
      memoryList: listContext.current,
      mediaList: route === "attachments" ? mediaContext.current : undefined,
    };
  }

  async function saveMemory(previous, payload) {
    if (actionRef.current) throw new Error("Another operation is in progress. Try again.");
    actionRef.current = true;
    setSavingMemory(true);
    try {
      const saved = v1MemoryAdmin(
        await syncV1Memory(v1Api, {
          ...payload,
          publicId: previous?.publicId,
          expectedUpdatedAt: previous?.updatedAt,
          defaultLanguage: data.settings.defaultLanguage,
        }),
      );
      setData((current) => {
        const counts = { ...current.counts };
        if (!previous) counts.totalMemory++;
        if (previous?.status !== saved.status) {
          if (previous) counts[`${previous.status}Memory`]--;
          counts[`${saved.status}Memory`]++;
        }
        return {
          ...current,
          counts,
          memories: [
            saved,
            ...current.memories.filter((item) => item.id !== saved.id && item.id !== previous?.id),
          ],
        };
      });
      invalidateArchive();
      if (previous?.id !== saved.id) {
        setSelectedMemoryId(saved.id);
        window.history.replaceState(
          { ...window.history.state, route: "memory-editor" },
          "",
          `/admin/memory/editor?id=${encodeURIComponent(saved.id)}`,
        );
        locationRef.current = window.location.href;
      }
      return saved;
    } finally {
      actionRef.current = false;
      setSavingMemory(false);
    }
  }

  function createMemory(attachment = null) {
    if (!canLeaveEditor(() => createMemory(attachment))) return;
    setNewMemoryAttachment(attachment);
    setError("");
    setNotice("");
    setSpotlightOpen(false);
    setMobileNavOpen(false);
    setNewDraftVersion((value) => value + 1);
    reportDirty(false);
    setSelectedMemoryId(null);
    window.history.pushState(editorOrigin("memory-editor"), "", "/admin/memory/editor?new=1");
    locationRef.current = window.location.href;
    setRoute("memory-editor");
  }

  async function editMemory(id, section = "content") {
    setMobileNavOpen(false);
    setNotice("");
    const memory = data?.memories.find((item) => item.id === id);
    const ownerPage = data?.pages.find(
      (page) => page.linkedMemoryId === id || page.slug === memory?.metadata?.pageSlug,
    );
    if (ownerPage) {
      editPage(ownerPage.slug);
      return;
    }
    if (!canLeaveEditor(() => editMemory(id, section))) return;
    if (actionRef.current) return;
    actionRef.current = true;
    setError("");
    try {
      const record = v1MemoryAdmin(await v1Api(`/api/v1/memories/${encodeURIComponent(id)}`));
      setData((current) => ({
        ...current,
        memories: [...current.memories.filter((item) => item.id !== record.id), record],
      }));
      const page = data.pages.find(
        (item) => item.linkedMemoryId === record.id || item.slug === record.metadata?.pageSlug,
      );
      if (page) {
        actionRef.current = false;
        editPage(page.slug);
        return;
      }
      id = record.id;
    } catch (err) {
      setError(err.message);
      return;
    } finally {
      actionRef.current = false;
    }
    reportDirty(false);
    setNewDraftVersion((value) => value + 1);
    setSelectedMemoryId(id);
    setNewMemoryAttachment(null);
    window.history.pushState(
      editorOrigin("memory-editor"),
      "",
      `/admin/memory/editor?id=${encodeURIComponent(id)}&section=${encodeURIComponent(section)}`,
    );
    locationRef.current = window.location.href;
    setRoute("memory-editor");
  }

  async function uploadEditorFile(file, signal, onProgress = () => {}) {
    if (
      isLivePhotoFile(file) ||
      isAudioFile(file) ||
      /^video\//.test(file.type) ||
      /\.(mp4|mov|webm|m4v)$/i.test(file.name)
    ) {
      const asset = (
        await uploadVideoFile(file, {
          signal,
          onProgress,
          headers: { Authorization: `Bearer ${adminToken()}` },
        })
      ).attachment;
      const saved = await v1Api("/api/v1/assets/register", {
        method: "POST",
        body: JSON.stringify({ ...asset, metadata: { ...asset.metadata, filename: file.name } }),
      });
      const { id, ...attachment } = saved;
      setData((current) => mergeV1Assets(current, [saved]));
      invalidateArchive();
      return { ...attachment, mediaId: id };
    }
    onProgress({ phase: "uploading", percent: 0 });
    const contentBase64 = dataUrlBase64(await readFileAsDataUrl(file));
    const payload = await uploadRequest("/api/v1/assets", {
      body: JSON.stringify(v1AssetUploadPayload(file, contentBase64)),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminToken()}` },
      signal,
      onProgress: (fraction) =>
        onProgress({ phase: "uploading", percent: Math.floor(fraction * 100) }),
      onUploaded: () => onProgress({ phase: "processing", percent: null }),
    });
    setData((current) => mergeV1Assets(current, [payload.data]));
    invalidateArchive();
    const { id, ...attachment } = payload.data;
    return {
      ...attachment,
      mediaId: id,
      metadata: { ...attachment.metadata, filename: file.name || attachment.metadata?.filename },
    };
  }

  const queryMedia = useCallback(
    (params, signal) =>
      v1Api(`/api/v1/assets?${new URLSearchParams({ limit: "40", ...params })}`, {
        envelope: true,
        signal,
      }),
    [],
  );
  const loadMedia = useCallback((id) => v1Api(`/api/v1/media/${encodeURIComponent(id)}`), []);
  async function deleteMedia(id) {
    await v1Api(`/api/v1/media/${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshData();
  }
  async function scanMedia() {
    const result = await v1Api("/api/v1/assets/reconcile", { method: "POST" });
    await refreshData();
    setNotice(`Storage scan complete. ${result.found} files checked.`);
  }

  async function savePage(previous, payload) {
    if (actionRef.current) throw new Error("Another operation is in progress. Try again.");
    actionRef.current = true;
    setSavingPage(true);
    try {
      const saved = await syncV1Page(v1Api, {
        ...payload,
        originalSlug: previous?.slug,
        expectedUpdatedAt: previous?.updatedAt,
      });
      setData((current) => ({
        ...current,
        pages: [v1PageAdmin(saved), ...current.pages.filter((item) => item.id !== saved.id)],
      }));
      setSelectedPageSlug(saved.slug);
      invalidateArchive();
      window.history.replaceState(
        window.history.state,
        "",
        `/admin/pages/editor?slug=${encodeURIComponent(saved.slug)}`,
      );
      locationRef.current = window.location.href;
      // Refresh related lists only for changes that can affect them.
      if (
        payload.navigationVisible !== undefined ||
        previous?.status === "PUBLISHED" ||
        saved.status === "PUBLISHED" ||
        (previous && (previous.slug !== saved.slug || previous.title !== saved.title))
      ) {
        await refreshData();
      }
      return saved;
    } finally {
      actionRef.current = false;
      setSavingPage(false);
    }
  }

  async function editPage(slug = "") {
    if (!canLeaveEditor(() => editPage(slug))) return;
    if (actionRef.current) return;
    actionRef.current = true;
    try {
      if (slug) {
        const page = v1PageAdmin(
          await v1Api(
            `/api/v1/pages/${encodeURIComponent(slug)}?language=${encodeURIComponent(data.settings.defaultLanguage)}`,
          ),
        );
        setData((current) => ({
          ...current,
          pages: [...current.pages.filter((item) => item.id !== page.id), page],
        }));
      }
    } catch (error) {
      setError(error.message);
      return;
    } finally {
      actionRef.current = false;
    }
    reportDirty(false);
    setNotice("");
    setError("");
    setNewDraftVersion((value) => value + 1);
    setSelectedPageSlug(slug);
    window.history.pushState(
      editorOrigin("page-editor"),
      "",
      `/admin/pages/editor${slug ? `?slug=${encodeURIComponent(slug)}` : "?new=1"}`,
    );
    locationRef.current = window.location.href;
    setRoute("page-editor");
  }

  function createPage() {
    editPage();
  }

  function openMenu(id) {
    if (!canLeaveEditor(() => openMenu(id))) return;
    setSelectedMenuId(id);
    setNewMenuItem(null);
    navigate("menus");
  }

  async function reorderMenu(next) {
    if (dirtyRef.current || newMenuItem) return;
    await runEditorAction("Order saved", async () => {
      await v1Api("/api/v1/menu-items/reorder?language=" + encodeURIComponent(data.language), {
        method: "POST",
        body: JSON.stringify({ previous: data.menu.map((link) => link.id), next }),
      });
      await refreshData();
    });
  }

  async function saveMenuItem(id, payload) {
    return runEditorAction("Changes saved", async () => {
      const saved = await syncV1MenuItem(v1Api, payload);
      setNewMenuItem(null);
      setSelectedMenuId(saved.id);
      await refreshData();
      return saved;
    });
  }

  function createMenuItem() {
    if (!canLeaveEditor(createMenuItem)) return;
    reportDirty(false);
    setNotice("");
    setError("");
    setNewMenuItem({
      uid: `menu-${randomUuid()}`,
      label: "",
      type: "PAGE",
      targetValue: data.pages[0]?.slug || "",
      position: (data.menu.at(-1)?.position || 0) + 10,
      isVisible: false,
    });
  }

  async function deleteMenuItem(id) {
    if (
      actionRef.current ||
      !window.confirm("Delete this navigation item and its unsaved edits? The destination is kept.")
    )
      return;
    const item = data?.menu?.find((candidate) => candidate.id === id);
    await runEditorAction("Link deleted", async () => {
      if (item) await deleteV1MenuItem(v1Api, item);
      reportDirty(false);
      setSelectedMenuId(null);
      await refreshData();
    });
  }

  async function saveSettings(payload) {
    return runEditorAction("Changes saved", async () => {
      const settings = await syncV1Settings(v1Api, payload);
      setData((current) =>
        current ? { ...current, settings: { ...current.settings, ...settings } } : current,
      );
      invalidateArchive();
      return settings;
    });
  }

  async function saveAccount(payload) {
    return runEditorAction("Changes saved", async () => {
      const result = await v1Api("/api/v1/auth/account", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      if (result.token) adminToken(result.token);
      setData((current) =>
        current
          ? {
              ...current,
              settings: {
                ...current.settings,
                account: {
                  ...(current.settings?.account || {}),
                  ...(result.account || {}),
                },
              },
            }
          : current,
      );
      return result;
    });
  }

  async function exportBackup() {
    await runEditorAction("Content exported", async () => {
      const bundle = {
        generatedAt: new Date().toISOString(),
        format: "i-remember-v1-export",
        data: await v1Bootstrap({ full: true }),
      };
      const stamp = String(bundle.generatedAt).slice(0, 10);
      downloadJson(`i-remember-backup-${stamp}.json`, bundle);
    });
  }

  async function setupTwoFactor(payload) {
    return runEditorAction("Two-factor setup created", () =>
      v1Api("/api/v1/auth/2fa/setup", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),
    );
  }

  async function enableTwoFactor(payload) {
    return runEditorAction("Two-factor enabled", async () => {
      const result = await v1Api("/api/v1/auth/2fa/enable", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setData((current) =>
        current
          ? {
              ...current,
              settings: {
                ...current.settings,
                account: {
                  ...(current.settings?.account || {}),
                  ...(result.account || {}),
                },
              },
            }
          : current,
      );
      return result;
    });
  }

  async function disableTwoFactor(payload) {
    return runEditorAction("Two-factor disabled", async () => {
      const result = await v1Api("/api/v1/auth/2fa/disable", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setData((current) =>
        current
          ? {
              ...current,
              settings: {
                ...current.settings,
                account: {
                  ...(current.settings?.account || {}),
                  ...(result.account || {}),
                },
              },
            }
          : current,
      );
      return result;
    });
  }

  const hasCustomToolbar = route !== "dashboard";
  const activeRoute =
    route === "memory-editor" ? "memory" : route === "page-editor" ? "pages" : route;

  const openList = (query) => navigate("memory", "site", query);
  const openMedia = (query) => navigate("attachments", "site", query);
  const nav = {
    data,
    routes,
    route: activeRoute,
    navigate,
    openSearch: openSpotlight,
    onLogout: handleLogout,
    createMemory,
    editMemory,
    pins: memoryPins,
    openList,
  };
  const drawerRef = useRef(null);
  const paletteRef = useRef(null);
  const searchInputRef = useRef(null);
  useDialogFocusTrap(mobileNavOpen, drawerRef, drawerRef, () => setMobileNavOpen(false));
  useDialogFocusTrap(spotlightOpen, paletteRef, searchInputRef, closeSpotlight);

  if (checkingSession) {
    return (
      <main className="i-remember-admin dark grid min-h-screen place-items-center bg-background p-4 text-foreground">
        <LoadingState />
      </main>
    );
  }

  if (!authenticated) {
    if (needsSetup) {
      return <SetupScreen loading={loading} onSetup={handleSetup} />;
    }
    return <LoginScreen loading={loading} onLogin={handleLogin} />;
  }

  return (
    <main
      className={
        "i-remember-admin dark min-h-screen bg-background text-foreground admin-editorial route-" +
        route
      }
    >
      <div className={cn("admin-shell", sidebarCollapsed && "is-collapsed")}>
        <AdminSidebar {...nav} collapsed={sidebarCollapsed} toggleCollapsed={toggleSidebar} />
        <section className="admin-main min-w-0">
          <header className="admin-topbar">
            <button
              className="admin-mobile-menu"
              aria-label="Open navigation"
              type="button"
              onClick={() => setMobileNavOpen(true)}
            >
              <PanelLeft />
            </button>
            <div className="editorial-toolbar" ref={setToolbarTarget}>
              {!hasCustomToolbar && (
                <>
                  <div className="workspace-heading">
                    <h1>Dashboard</h1>
                    {data && <p>{dashboardDate(data.settings.timezone)}</p>}
                  </div>
                  <div className="editorial-actions">
                    <Button onClick={() => createMemory()} aria-label="New memory">
                      <Plus data-icon="inline-start" />
                      <span>
                        New<span className="desktop-label"> memory</span>
                      </span>
                    </Button>
                  </div>
                </>
              )}
            </div>
          </header>

          <div className="admin-content">
            {error ? <StatusMessage variant="error" message={error} /> : null}
            {notice &&
            !(
              hasCustomToolbar &&
              ["Changes saved", "Order saved", "Content exported"].includes(notice)
            ) ? (
              <StatusMessage message={notice} />
            ) : null}
            {loading && !data ? <LoadingState /> : null}
            {error && !loading && !data && <Button onClick={refreshData}>Try again</Button>}
            {data ? (
              <Suspense fallback={<LoadingState />}>
                <ToolbarTarget.Provider value={toolbarTarget}>
                  <AdminRoute
                    editorDirty={editorDirty}
                    notice={notice}
                    refreshData={refreshData}
                    reportDirty={reportDirty}
                    uploadEditorFile={uploadEditorFile}
                    savingMemory={savingMemory}
                    navigationPending={Boolean(pendingNavigation)}
                    onUploadingChange={reportUpload}
                    savingPage={savingPage}
                    savingOther={savingOther}
                    editPage={editPage}
                    newDraftVersion={newDraftVersion}
                    initialAttachment={newMemoryAttachment}
                    route={route}
                    data={data}
                    listContext={listContext}
                    locationRef={locationRef}
                    fetchRows={fetchRows}
                    openList={openList}
                    openMedia={openMedia}
                    mediaContext={mediaContext}
                    fromMedia={Boolean(window.history.state?.mediaList)}
                    memoryPins={memoryPins}
                    toggleMemoryPin={toggleMemoryPin}
                    saveMemoryDate={saveMemoryDate}
                    openMenu={openMenu}
                    reorderMenu={reorderMenu}
                    selectedMemoryId={selectedMemoryId}
                    setSelectedMemoryId={setSelectedMemoryId}
                    selectedPageSlug={selectedPageSlug}
                    setSelectedPageSlug={setSelectedPageSlug}
                    newMenuItem={newMenuItem}
                    selectedMenuId={selectedMenuId}
                    setSelectedMenuId={selectMenu}
                    settingsTab={settingsTab}
                    setSettingsTab={selectSettingsTab}
                    createMemory={createMemory}
                    editMemory={editMemory}
                    saveMemory={saveMemory}
                    loadMedia={loadMedia}
                    queryMedia={queryMedia}
                    deleteMedia={deleteMedia}
                    scanMedia={scanMedia}
                    createPage={createPage}
                    savePage={savePage}
                    createMenuItem={createMenuItem}
                    saveMenuItem={saveMenuItem}
                    deleteMenuItem={deleteMenuItem}
                    saveSettings={saveSettings}
                    saveAccount={saveAccount}
                    setupTwoFactor={setupTwoFactor}
                    enableTwoFactor={enableTwoFactor}
                    disableTwoFactor={disableTwoFactor}
                    exportBackup={exportBackup}
                    navigate={navigate}
                  />
                </ToolbarTarget.Provider>
              </Suspense>
            ) : null}
          </div>
        </section>
      </div>
      <LeaveDraftDialog
        open={Boolean(pendingNavigation)}
        onCancel={() => setPendingNavigation(null)}
        onDiscard={() => {
          const action = pendingNavigation;
          setPendingNavigation(null);
          reportDirty(false);
          action?.();
        }}
      />
      {mobileNavOpen && (
        <div
          className="admin-mobile-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="admin-mobile-sheet"
            tabIndex={-1}
          >
            <AdminSidebar {...nav} mobile close={() => setMobileNavOpen(false)} />
          </div>
        </div>
      )}
      {spotlightOpen && (
        <Palette
          {...nav}
          panelRef={paletteRef}
          inputRef={searchInputRef}
          close={closeSpotlight}
          createPage={createPage}
          editPage={editPage}
          openMedia={openMedia}
          fetchRows={fetchRows}
          queryMedia={queryMedia}
        />
      )}
    </main>
  );
}

function LoginScreen({ loading, onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [loginError, setLoginError] = useState("");

  async function submitLogin(event) {
    event.preventDefault();
    setLoginError("");
    try {
      const result = await onLogin({ email, password, totp: requiresTwoFactor ? totp : "" });
      if (result?.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setTotp("");
      }
    } catch (error) {
      setLoginError(error.message);
    }
  }

  return (
    <main className="i-remember-admin admin-auth dark min-h-screen bg-background text-foreground">
      <section className="admin-auth-brand">
        <strong>songqi.org</strong>
        <div>
          <h1>
            A place for the moments
            <br />
            you want to remember.
          </h1>
          <p>Your memories, shared moments, and the details that make them yours.</p>
        </div>
        <small>PERSONAL BLOG · SONGQI DUAN</small>
      </section>
      <section className="admin-auth-panel">
        <Card className="admin-auth-card">
          <CardHeader>
            <CardTitle>Owner sign in</CardTitle>
            <CardDescription>Only the site owner can access this admin.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-5" onSubmit={submitLogin}>
              <FieldGroup>
                <TextField
                  label="Email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  autoComplete="username"
                />
                <TextField
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  type="password"
                  autoComplete="current-password"
                />
                {requiresTwoFactor ? (
                  <TextField
                    label="Two-factor or recovery code"
                    value={totp}
                    onChange={setTotp}
                    inputMode="text"
                    autoComplete="one-time-code"
                  />
                ) : null}
              </FieldGroup>
              {loginError ? <StatusMessage variant="error" message={loginError} /> : null}
              <Button className="w-full" disabled={loading} type="submit" size="lg">
                Sign in
              </Button>
              {!requiresTwoFactor ? (
                <button
                  className="admin-auth-recovery"
                  type="button"
                  onClick={() => {
                    setRequiresTwoFactor(true);
                    setTotp("");
                  }}
                >
                  Use a recovery code
                </button>
              ) : (
                <p className="admin-auth-recovery">A recovery code works in this field too.</p>
              )}
            </form>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}

function SetupScreen({ loading, onSetup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupError, setSetupError] = useState("");

  async function submitSetup(event) {
    event.preventDefault();
    setSetupError("");
    if (password !== confirmPassword) {
      setSetupError("Passwords do not match");
      return;
    }
    try {
      await onSetup({ email, password });
    } catch (error) {
      setSetupError(error.message);
    }
  }

  return (
    <main className="i-remember-admin admin-auth dark min-h-screen bg-background text-foreground">
      <section className="admin-auth-brand">
        <strong>songqi.org</strong>
        <div>
          <h1>
            A place for the moments
            <br />
            you want to remember.
          </h1>
          <p>Your memories, shared moments, and the details that make them yours.</p>
        </div>
        <small>PERSONAL BLOG · SONGQI DUAN</small>
      </section>
      <section className="admin-auth-panel">
        <Card className="admin-auth-card admin-auth-card-setup">
          <CardHeader>
            <CardTitle>Set up songqi.org</CardTitle>
            <CardDescription>
              Create the single owner account for this installation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-5" onSubmit={submitSetup}>
              <FieldGroup>
                <TextField
                  label="Email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  autoComplete="username"
                />
                <TextField
                  label="Password"
                  description="Use at least 8 characters."
                  value={password}
                  onChange={setPassword}
                  type="password"
                  autoComplete="new-password"
                />
                <TextField
                  label="Confirm password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  type="password"
                  autoComplete="new-password"
                />
              </FieldGroup>
              {setupError ? <StatusMessage variant="error" message={setupError} /> : null}
              <Button className="w-full" disabled={loading} type="submit" size="lg">
                Create owner account
              </Button>
            </form>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}

function StatusMessage({ message, variant = "success" }) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn(
        "mb-4 rounded-lg border px-3 py-2 text-sm",
        variant === "error" ? "border-destructive/40 text-destructive" : "text-muted-foreground",
      )}
    >
      {message}
    </div>
  );
}

function LoadingState() {
  return (
    <Card className="rounded-lg">
      <CardContent className="py-10 text-sm text-muted-foreground">
        Loading admin data...
      </CardContent>
    </Card>
  );
}

function AdminRoute(props) {
  switch (props.route) {
    case "traffic":
      return <Traffic request={v1Api} timezone={props.data.settings.timezone} />;
    case "memory":
      return <MemoryView key={props.newDraftVersion} {...props} />;
    case "memory-editor":
      return <MemoryEditorView {...props} />;
    case "pages":
    case "page-editor":
      return <PagesWorkspace key={`${props.route}-${props.newDraftVersion}`} {...props} />;
    case "attachments":
      return (
        <MediaLibrary
          key={props.newDraftVersion}
          locationRef={props.locationRef}
          mediaContext={props.mediaContext}
          mediaSummary={props.data.archive?.media}
          timezone={props.data.settings.timezone}
          assets={props.data.attachments}
          queryMedia={props.queryMedia}
          onUpload={props.uploadEditorFile}
          onUploadingChange={props.onUploadingChange}
          onUseInMemory={props.createMemory}
          loadMedia={props.loadMedia}
          deleteMedia={props.deleteMedia}
          scanMedia={props.scanMedia}
          editMemory={props.editMemory}
          editPage={props.editPage}
        />
      );
    case "menus":
      return <MenusView {...props} />;
    case "settings":
      return (
        <SettingsView
          key={props.settingsTab}
          editorDirty={props.editorDirty}
          notice={props.notice}
          reportDirty={props.reportDirty}
          saving={props.savingOther}
          data={props.data}
          saveSettings={props.saveSettings}
          saveAccount={props.saveAccount}
          setupTwoFactor={props.setupTwoFactor}
          enableTwoFactor={props.enableTwoFactor}
          disableTwoFactor={props.disableTwoFactor}
          exportBackup={props.exportBackup}
          settingsTab={props.settingsTab}
          setSettingsTab={props.setSettingsTab}
        />
      );
    default:
      return <DashboardView {...props} />;
  }
}

function MemoryEditorView({ data, selectedMemoryId, newDraftVersion, navigate, ...props }) {
  const memory = data.memories.find(item => item.id === selectedMemoryId);
  if (selectedMemoryId && !memory) {
    return (
      <div className="admin-workspace-empty">
        <h2>Memory not found</h2>
        <Button onClick={() => navigate("memory")}>Back to memories</Button>
      </div>
    );
  }
  return (
    <MemoryEditor key={newDraftVersion} memory={memory} siteSettings={data.settings}
      assets={data.attachments} navigate={navigate} {...props} />
  );
}

const displayType = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

function MenusView({
  data,
  reportDirty,
  savingOther,
  editorDirty,
  notice,
  reorderMenu,
  editPage,
  selectedMenuId,
  setSelectedMenuId,
  newMenuItem,
  createMenuItem,
  saveMenuItem,
  deleteMenuItem,
}) {
  const menu = data.menu.filter((item) => item.type !== "LANGUAGE");
  const groups = new Map(menu.filter((item) => item.type === "GROUP").map((item) => [item.id, []]));
  const roots = [];
  for (const item of menu) (groups.get(item.parentId) || roots).push(item);
  const ordered = roots.flatMap((item) => [item, ...(groups.get(item.id) || [])]);
  const dragging = useRef(null);
  const locked = Boolean(editorDirty || newMenuItem || savingOther);
  function siblings(item) {
    return groups.get(item.parentId) || roots;
  }
  function move(item, target) {
    if (locked || !item || !target || item === target || item.parentId !== target.parentId) return;
    const peers = [...siblings(item)];
    const to = peers.indexOf(target);
    peers.splice(peers.indexOf(item), 1);
    peers.splice(to, 0, item);
    // Only change order among siblings. Keep hidden and built-in items in the same transaction.
    let index = 0;
    const peerSet = new Set(peers);
    const next = data.menu.map(link => peerSet.has(link) ? peers[index++].id : link.id);
    reorderMenu(next);
  }
  const selected = newMenuItem || menu.find((item) => item.id === selectedMenuId) || ordered[0];
  const details = useRef(null);
  const list = useRef(null);
  const [complete, setComplete] = useState(false);
  function revealDetails() {
    if (window.matchMedia("(max-width: 760px)").matches)
      requestAnimationFrame(() => details.current?.scrollIntoView({ block: "start" }));
  }
  return (
    <EditorialLayout
      title="Navigation"
      description="Arrange the links in your site’s footer."
      status={
        savingOther ? "Saving…" : editorDirty ? "Edited" : ["Changes saved", "Order saved"].includes(notice) ? notice : ""
      }
      action={
        <Button form="navigation-form" type="submit" disabled={!editorDirty || !complete || savingOther}>
          Save changes
        </Button>
      }
    >
      <div className="editorial-nav-grid">
        <section className="editorial-nav-list" ref={list}>
          <h2>Footer links</h2>
          {ordered.map((item) => {
            const peers = siblings(item);
            const index = peers.indexOf(item);
            return <div key={item.id} data-link-id={item.id} className={"footer-order-row" + (item.parentId ? " is-child" : "")}>
              <span className="order-handle" aria-hidden="true"
                onPointerDown={event => {
                  if (locked || peers.length < 2) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  dragging.current = item;
                }}
                onPointerMove={event => {
                  if (dragging.current !== item) return;
                  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-link-id]");
                  list.current.querySelector(".drop-target")?.classList.remove("drop-target");
                  if (peers.some(peer => peer.id === target?.dataset.linkId)) target.classList.add("drop-target");
                }}
                onLostPointerCapture={() => {
                  dragging.current = null;
                  list.current?.querySelector(".drop-target")?.classList.remove("drop-target");
                }}
                onPointerUp={event => {
                  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-link-id]");
                  move(dragging.current, peers.find(peer => peer.id === target?.dataset.linkId));
                }}><GripVertical size={16}/></span>
            <button
              type="button"
              aria-pressed={selected?.id === item.id}
              className="editorial-nav-row"
              onClick={() => {
                setSelectedMenuId(item.id);
                revealDetails();
              }}
            >
              <strong>{item.label}</strong>
              <span>
                {displayType(item.type)}
                {!item.isVisible && " · Hidden"}
              </span>
            </button>
            <button className="order-step" aria-label={"Move " + item.label + " up"} disabled={locked || !index} onClick={()=>move(item, peers[index-1])}><ArrowUp size={16}/></button>
            <button className="order-step" aria-label={"Move " + item.label + " down"} disabled={locked || index===peers.length-1} onClick={()=>move(item, peers[index+1])}><ArrowDown size={16}/></button>
            </div>;
          })}
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              createMenuItem();
              revealDetails();
            }}
          >
            <Plus size={16} />
            Add link
          </Button>
        </section>
        <section ref={details} hidden={!selected} className="editorial-nav-detail">
          <button
            type="button"
            className="editorial-back-to-list"
            onClick={() => list.current?.scrollIntoView()}
          >
            ↑ Footer links
          </button>
          {selected?.type === "PAGE" && selected.targetValue && !newMenuItem &&
            <Button type="button" variant="link" onClick={()=>editPage(selected.targetValue)}>Edit linked page</Button>}
          <MenuEditor
            reportComplete={setComplete}
            key={selected?.uid}
            reportDirty={reportDirty}
            saving={savingOther}
            item={selected}
            pages={data.pages}
            menu={menu}
            onSave={saveMenuItem}
            onDelete={deleteMenuItem}
          />
        </section>
      </div>
    </EditorialLayout>
  );
}

function MenuEditor({ item, pages, menu, onSave, onDelete, reportDirty, reportComplete, saving }) {
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    if (!item) {
      setDraft(null);
      return;
    }
    const editableType = menuTypes.includes(item.type) ? item.type : "PAGE";
    setDraft({
      ...item,
      type: editableType,
      targetValue:
        item.targetValue ||
        (item.type === "TERMS" ? "terms" : item.type === "CREDITS" ? "credits" : ""),
    });
  }, [item]);

  const complete = Boolean(draft?.label.trim()) && (
    draft.type === "EXTERNAL" ? Boolean(draft.url?.trim()) :
    draft.type === "PAGE" ? pages.some(page => page.slug === draft.targetValue) :
    ["SEARCH", "MEMORY"].includes(draft.type) ? Boolean(draft.targetValue?.trim()) : true
  );
  useEffect(() => reportComplete(complete), [complete, reportComplete]);

  if (!item || !draft) {
    return (
      <Card className="rounded-lg">
        <CardContent className="py-10 text-sm text-muted-foreground">
          No menu item selected.
        </CardContent>
      </Card>
    );
  }

  const update = (key, value) => { reportDirty(true); setDraft((current) => ({ ...current, [key]: value })); };
  const pageOptions = pages.map((page) => ({
    value: page.slug,
    label: `${page.title || page.slug} /${page.slug}`,
  }));
  const groupOptions = [
    { value: "none", label: "Top level" },
    ...menu
      .filter((candidate) => candidate.type === "GROUP" && candidate.id !== item.id)
      .map((candidate) => ({
        value: candidate.id,
        label: candidate.label,
      })),
  ];

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>Link details</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          id="navigation-form" inert={saving}
          className="grid gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (complete && !saving) onSave(item.id, draft);
          }}
        >
          <FieldGroup>
            <div>
              <TextField
                label="Label"
                autoFocus={!item.id}
                pattern=".*\S.*"
                required
                value={draft.label}
                onChange={(value) => update("label", value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel>Type</FieldLabel>
                <AdminSelect
                  ariaLabel="Type"
                  value={draft.type}
                  onValueChange={(value) => {
                    reportDirty(true);
                    setDraft((current) => ({
                      ...current,
                      type: value,
                      targetValue:
                        value === "PAGE" && !pages.some(page => page.slug === current.targetValue)
                          ? pageOptions[0]?.value || ""
                          : current.targetValue,
                    }));
                  }}
                  options={menuTypes.map(value => ({ value, label: displayType(value) }))}
                />
              </Field>
              {draft.type === "PAGE" && pageOptions.length ? (
                <Field>
                  <FieldLabel>Page</FieldLabel>
                  <AdminSelect
                    ariaLabel="Page"
                    value={draft.targetValue || ""}
                    onValueChange={(value) => update("targetValue", value)}
                    options={pageOptions}
                  />
                </Field>
              ) : ["MEMORY", "SEARCH"].includes(draft.type) ? (
                <TextField required
                  label={draft.type === "MEMORY" ? "Memory ID" : "Search query"}
                  value={draft.targetValue}
                  onChange={(value) => update("targetValue", value)}
                  placeholder="Memory ID or search query"
                />
              ) : null}
            </div>
            {draft.type === "PAGE" && !pageOptions.length && <p role="status">Create a page before adding a page link.</p>}
            {draft.type === "EXTERNAL" ? <TextField
              type="url"
              required
              label="External URL"
              value={draft.url}
              onChange={(value) => update("url", value)}
              placeholder="https://..."
            /> : null}
            {draft.type !== "GROUP" ? (
              <Field>
                <FieldLabel>Parent group</FieldLabel>
                <AdminSelect
                  ariaLabel="Parent group"
                  value={draft.parentId || "none"}
                  onValueChange={(value) => update("parentId", value === "none" ? "" : value)}
                  options={groupOptions}
                />
                <FieldDescription>
                  One submenu level only. Groups cannot be nested.
                </FieldDescription>
              </Field>
            ) : null}
            <ToggleField
              label="Visible"
              description="Show in the public lower-right footer."
              checked={Boolean(draft.isVisible)}
              onCheckedChange={(value) => update("isVisible", value)}
            />
            {draft.type === "EXTERNAL" && <ToggleField
              label="Open in new tab"
              checked={Boolean(draft.opensNewTab)}
              onCheckedChange={(value) => update("opensNewTab", value)}
            />}
          </FieldGroup>
          <div className="flex flex-wrap gap-2">
            {item.id && <Button variant="destructive" type="button" onClick={() => onDelete(item.id)}>
              <Trash2 data-icon="inline-start" />
              Delete
            </Button>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function SettingsGroup({ title, children, collapsible = false }) {
  if (collapsible) return (
    <details className="editorial-settings-group" id={title.replaceAll(" ", "-")}>
      <summary>{title}</summary>
      <div className="editorial-rows">{children}</div>
    </details>
  );
  return (
    <section className="editorial-settings-group" tabIndex={-1} id={title.replaceAll(" ","-")}>
      <h2>{title}</h2>
      <div className="editorial-rows">{children}</div>
    </section>
  );
}

function editableSiteSettings(settings) {
  return {
    siteName: settings.siteName || "I remember,",
    siteTitle: settings.siteTitle || "Songqi",
    siteDescription: settings.siteDescription ?? "",
    ownerName: settings.ownerName ?? "",
    ownerAlternateName: settings.ownerAlternateName ?? "",
    publicContact: settings.publicContact || "",
    canonicalUrl: settings.canonicalUrl || "https://songqi.org",
    timezone: settings.timezone || "Asia/Shanghai",
    defaultLanguage: settings.defaultLanguage || "en",
    memorySharing: settings.memorySharing === true,
    memoryNavigation: settings.memoryNavigation === true,
    anonymousSubmissions: Boolean(settings.anonymousSubmissions),
    tracking: {
      enabled: Boolean(settings.tracking?.enabled),
      umamiSrc: settings.tracking?.umamiSrc || "",
      umamiWebsiteId: settings.tracking?.umamiWebsiteId || "",
    },
  };
}

function SettingsView({
  data,
  notice,
  editorDirty,
  reportDirty,
  saving,
  saveSettings,
  saveAccount,
  setupTwoFactor,
  enableTwoFactor,
  disableTwoFactor,
  settingsTab,
  setSettingsTab,
  exportBackup,
}) {
  const settings = data.settings || {};
  const account = settings.account || {};
  const [siteDraft, setSiteDraft] = useState(() => editableSiteSettings(settings));
  const [accountDraft, setAccountDraft] = useState({
    email: account.email || "",
    currentPassword: "",
    newPassword: "",
  });
  const [twoFactor, setTwoFactor] = useState(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [securityPassword, setSecurityPassword] = useState("");

  const updateSite = (key, value) => { reportDirty(true); setSiteDraft((current) => ({ ...current, [key]: value })); };
  const updateTracking = (key, value) => {
    reportDirty(true);
    setSiteDraft((current) => ({
      ...current,
      tracking: { ...current.tracking, [key]: value },
    }));
  };
  const updateAccount = (key, value) => { reportDirty(true); setAccountDraft((current) => ({ ...current, [key]: value })); };

  return (
    <EditorialLayout title="Settings" description="Manage your site and owner account."
      status={saving ? (settingsTab === "backup" ? "Exporting…" : "Saving…") : editorDirty ? "Edited" : ["Changes saved", "Content exported"].includes(notice) ? notice : ""}
      action={settingsTab === "backup" ? <Button disabled={saving} onClick={exportBackup}>Export content</Button> :
        ["site", "account"].includes(settingsTab) ? <Button form={`settings-${settingsTab}-form`} disabled={saving || !editorDirty} type="submit">Save changes</Button> : null}>
    <div className="admin-settings">
      <Tabs value={settingsTab} onValueChange={setSettingsTab} className="admin-settings-tabs">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="site">Site</TabsTrigger>
          <TabsTrigger value="account">Account</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="backup">Backup</TabsTrigger>
        </TabsList>
        <TabsContent value={settingsTab}>
          {settingsTab === "site" ? (
            <Card className="admin-settings-card admin-site-settings-card">
              <CardContent>
                <form
                  inert={saving}
                  id="settings-site-form"
                  className="grid gap-5"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const result = await saveSettings(siteDraft);
                    if (result) setSiteDraft(editableSiteSettings({ ...settings, ...result }));
                  }}
                >
                  <div className="site-jump">
                    <select aria-label="Go to site section" value="" onChange={event=>{
                      const group = document.getElementById(event.target.value);
                      if (group?.tagName === "DETAILS") group.open = true;
                      group?.focus({preventScroll:true});
                      group?.scrollIntoView({block:"start"});
                    }}>
                      <option value="" disabled>Jump to section…</option>
                      {["Site identity", "Search appearance", "Owner information", "Submissions", "Memory cards", "Language and region", "Umami analytics"].map(name=>
                        <option key={name} value={name.replaceAll(" ","-")}>{name}</option>)}
                    </select>
                  </div>
                  <SettingsGroup title="Site identity">
                    <TextField
                      label="Site name"
                      description="The preferred name above your URL in search results."
                      value={siteDraft.siteName}
                      onChange={(value) => updateSite("siteName", value)}
                    />
                    <TextField
                      label="Canonical URL"
                      description="The public origin used for canonical links and sharing."
                      value={siteDraft.canonicalUrl}
                      onChange={(value) => updateSite("canonicalUrl", value)}
                      type="url"
                    />
                  </SettingsGroup>
                  <SettingsGroup title="Search appearance">
                    <TextField
                      label="Homepage title"
                      description="Used in browser titles and page metadata."
                      value={siteDraft.siteTitle}
                      onChange={(value) => updateSite("siteTitle", value)}
                    />
                    <TextareaField rows={3} label="Site description" description="A concise introduction for search results and shared links." value={siteDraft.siteDescription} onChange={(value) => updateSite("siteDescription", value)} />
                  </SettingsGroup>
                  <div className="search-sample">
                    <small>Search preview · {siteDraft.siteName} · {siteDraft.canonicalUrl}</small>
                    <strong>{siteDraft.siteTitle}</strong>
                    <p>{siteDraft.siteDescription}</p>
                  </div>
                  <SettingsGroup title="Owner information" collapsible>
                    <TextField label="Owner name" description="Your public name, used in homepage metadata and structured data." value={siteDraft.ownerName} onChange={(value) => updateSite("ownerName", value)} />
                    <TextField label="Alternate name" description="Another name or spelling, such as your Chinese name. Leave blank if unused." value={siteDraft.ownerAlternateName} onChange={(value) => updateSite("ownerAlternateName", value)} />
                  </SettingsGroup>
                  <SettingsGroup title="Submissions" collapsible>
                    <TextField label="Public contact" description="Email address or contact page shown in the submission terms for corrections and removal requests." value={siteDraft.publicContact} onChange={value => updateSite("publicContact", value)} maxLength={500} />
                    <ToggleField
                      className="admin-settings-toggle"
                      label="Allow visitors to publish memories"
                      description="No sign-in required. New submissions publish immediately."
                      checked={siteDraft.anonymousSubmissions}
                      onCheckedChange={(value) => updateSite("anonymousSubmissions", value)}
                    />
                  </SettingsGroup>
                  <SettingsGroup title="Memory cards" collapsible>
                    <ToggleField
                      className="admin-settings-toggle"
                      label="Show sharing buttons"
                      description="Display social sharing on public memories and after submission. Off by default."
                      checked={siteDraft.memorySharing}
                      onCheckedChange={(value) => updateSite("memorySharing", value)}
                    />
                    <ToggleField
                      className="admin-settings-toggle"
                      label="Allow switching between memories"
                      description="Show memory arrows and allow swipe or keyboard shortcuts to open another memory. Off by default so visitors explore the galaxy. Photo navigation stays available."
                      checked={siteDraft.memoryNavigation}
                      onCheckedChange={(value) => updateSite("memoryNavigation", value)}
                    />
                  </SettingsGroup>
                  <SettingsGroup title="Language and region" collapsible>
                      <Field>
                        <FieldLabel>Default language</FieldLabel>
                        <AdminSelect
                          ariaLabel="Default language"
                          value={siteDraft.defaultLanguage}
                          onValueChange={(value) => updateSite("defaultLanguage", value)}
                          options={[
                            { value: "en", label: "English" },
                            { value: "fr", label: "French" },
                            { value: "zh", label: "中文" },
                          ]}
                        />
                        <FieldDescription>Used for / and newly created content.</FieldDescription>
                      </Field>
                      <TextField
                        label="Timezone"
                        description="Used to display dates on your site."
                        value={siteDraft.timezone}
                        onChange={(value) => updateSite("timezone", value)}
                      />
                  </SettingsGroup>
                  <SettingsGroup title="Umami analytics" collapsible>
                    <div className="admin-umami-settings">
                      <ToggleField
                        className="admin-umami-toggle"
                        label="Use self-hosted Umami"
                        description="Measure visits with your own analytics server."
                        checked={siteDraft.tracking.enabled}
                        onCheckedChange={(value) => updateTracking("enabled", value)}
                      />
                      {siteDraft.tracking.enabled ? (
                        <div className="admin-umami-fields">
                          <TextField
                            label="Umami script URL"
                            type="url"
                            value={siteDraft.tracking.umamiSrc}
                            onChange={(value) => updateTracking("umamiSrc", value)}
                            placeholder="https://analytics.example.com/script.js"
                          />
                          <TextField
                            label="Website ID"
                            value={siteDraft.tracking.umamiWebsiteId}
                            onChange={(value) => updateTracking("umamiWebsiteId", value)}
                            placeholder="Your Umami website ID"
                          />
                        </div>
                      ) : null}
                    </div>
                  </SettingsGroup>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {settingsTab === "account" ? (
            <Card className="admin-settings-card admin-account-settings-card">
              <CardContent>
                <form
                  inert={saving}
                  id="settings-account-form"
                  className="grid gap-5"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const result = await saveAccount(accountDraft);
                    if (result) {
                      setAccountDraft((current) => ({
                        ...current,
                        currentPassword: "",
                        newPassword: "",
                      }));
                    }
                  }}
                >
                  <SettingsGroup title="Owner account">
                    <TextField
                      label="Admin email"
                      value={accountDraft.email}
                      onChange={(value) => updateAccount("email", value)}
                      type="email"
                      autoComplete="username"
                    />
                    <TextField
                      label="Current password"
                      description="Required before changing the email or password."
                      value={accountDraft.currentPassword}
                      onChange={(value) => updateAccount("currentPassword", value)}
                      type="password"
                      autoComplete="current-password"
                    />
                    <TextField
                      label="New password"
                      description="Use at least 8 characters and a password manager."
                      value={accountDraft.newPassword}
                      onChange={(value) => updateAccount("newPassword", value)}
                      type="password"
                      autoComplete="new-password"
                      placeholder="Leave blank to keep the current password"
                    />
                  </SettingsGroup>
                  <div className="admin-session-note">
                    <strong>Your current session stays active</strong>
                    <p>
                      A password change signs out other sessions. Recovery codes are managed in
                      Security.
                    </p>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {settingsTab === "security" ? (
            <div className="admin-security-settings">
              <Card className="admin-settings-card admin-security-settings-card">
                <CardHeader>
                  <CardTitle>Two-factor authentication</CardTitle>
                  <CardDescription>
                    {account.twoFactorEnabled
                      ? "A TOTP authenticator is required after password login."
                      : "Add a TOTP authenticator after password login."}
                  </CardDescription>
                  <CardAction>
                    <Badge variant="outline" className="admin-security-status">
                      {account.twoFactorEnabled ? "On" : "Off"}
                    </Badge>
                  </CardAction>
                </CardHeader>
                <CardContent className="grid gap-5" inert={saving}>
                  {account.twoFactorEnabled ? (
                    <form
                      className="grid max-w-md gap-4"
                      onSubmit={async (event) => {
                        event.preventDefault();
                        const result = await disableTwoFactor({ totp: disableCode });
                        if (result) {
                          setDisableCode("");
                          setRecoveryCodes([]);
                        }
                      }}
                    >
                      <TextField
                        label="Authenticator or recovery code"
                        value={disableCode}
                        onChange={setDisableCode}
                        inputMode="text"
                        autoComplete="one-time-code"
                      />
                      <Button disabled={!disableCode.trim()} variant="outline" className="w-fit" type="submit">
                        Disable 2FA
                      </Button>
                    </form>
                  ) : (
                    <>
                      {!twoFactor && <form
                        className="grid gap-4"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const setup = await setupTwoFactor({ currentPassword: securityPassword });
                          if (setup) {
                            setTwoFactor(setup);
                            setRecoveryCodes([]);
                            setSecurityPassword("");
                          }
                        }}
                      >
                        <TextField
                          label="Current password"
                          description="Enter your password to protect this account with an authenticator."
                          value={securityPassword}
                          onChange={setSecurityPassword}
                          type="password"
                          autoComplete="current-password"
                          placeholder="Confirm your identity"
                        />
                        <Button disabled={!securityPassword} className="w-fit" variant="outline" type="submit">
                          Start 2FA setup
                        </Button>
                      </form>}
                      {!twoFactor ? (
                        <ol className="admin-security-steps" aria-label="Two-factor setup steps">
                          <li>Confirm your password.</li>
                          <li>Add the account to your authenticator and enter its code.</li>
                          <li>Save your recovery codes somewhere safe.</li>
                        </ol>
                      ) : null}
                      {twoFactor ? (
                        <form
                          className="grid gap-4 rounded-lg border bg-background/45 p-4"
                          onSubmit={async (event) => {
                            event.preventDefault();
                            const result = await enableTwoFactor({ totp: twoFactorCode });
                            if (result?.recoveryCodes?.length) {
                              setRecoveryCodes(result.recoveryCodes);
                              setTwoFactor(null);
                            }
                            if (result) setTwoFactorCode("");
                          }}
                        >
                          <div className="grid gap-4 md:grid-cols-[auto_minmax(0,1fr)]">
                            <TotpQrCode value={twoFactor.otpauthUrl} />
                            <div className="grid min-w-0 gap-2 text-sm">
                              <span className="text-muted-foreground">
                                Scan this QR code with an authenticator app, or enter the secret
                                manually.
                              </span>
                              <code className="overflow-x-auto rounded border px-3 py-2">
                                {twoFactor.secret}
                              </code>
                            </div>
                          </div>
                          <TextField
                            label="Authenticator code"
                            value={twoFactorCode}
                            onChange={setTwoFactorCode}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                          />
                          <Button disabled={!twoFactorCode.trim()} className="w-fit" type="submit">
                            Enable 2FA
                          </Button>
                        </form>
                      ) : null}
                    </>
                  )}
                  {recoveryCodes.length ? (
                    <div className="grid gap-4 rounded-lg border bg-background/45 p-4">
                      <div className="grid gap-1">
                        <strong className="text-sm">Recovery codes</strong>
                        <p className="text-sm text-muted-foreground">
                          Save these now. They are shown once and each code can be used one time.
                        </p>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                        {recoveryCodes.map((code) => (
                          <code key={code} className="rounded border px-3 py-2 text-center text-sm">
                            {code}
                          </code>
                        ))}
                      </div>
                      <Button
                        className="w-fit"
                        variant="outline"
                        type="button"
                        onClick={() =>
                          downloadText(
                            "i-remember-recovery-codes.txt",
                            `songqi.org recovery codes\nGenerated: ${new Date().toISOString()}\n\n${recoveryCodes.join("\n")}\n`,
                          )
                        }
                      >
                        <Download data-icon="inline-start" />
                        Download recovery codes
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          ) : null}
          {settingsTab === "backup" ? <BackupsView /> : null}
        </TabsContent>
      </Tabs>
    </div>
    </EditorialLayout>
  );
}

function BackupsView() {
  return (
    <div className="admin-backup-grid">
      <Card className="admin-settings-card">
        <CardHeader>
          <CardTitle>Backup</CardTitle>
          <CardDescription>Keep a copy of the moments you have saved.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <strong className="text-sm font-medium">Content export</strong>
            <p className="admin-backup-copy">
              Download your memories, pages, navigation, comments, and attachment details as JSON.
              Uploaded files and account credentials are not included.
            </p>
          </div>
          <details open className="admin-backup-guide">
            <summary>Full backup and recovery</summary>
            <p>
              A full backup also includes uploaded files, the database, and account secrets. Create
              and restore it on the server using the deployment guide. A content export alone cannot
              restore the complete site.
            </p>
            <a
              href="https://github.com/zerostwo/i-remember.fr/blob/main/docs/deployment.md"
              target="_blank"
              rel="noreferrer"
            >
              Read the backup guide <ExternalLink className="ml-2 size-4" />
            </a>
          </details>
        </CardContent>
      </Card>
    </div>
  );
}
