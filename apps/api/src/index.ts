import { recordVisit } from "./traffic-visit.js";
import { trafficReport } from "./traffic.js";
import { validateSession } from "./auth.js";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  AgentController,
  AuthController,
  AssetController,
  CommentController,
  DashboardController,
  MenuItemController,
  MemoryController,
  PageController,
  PublicContentController,
  ReadinessController,
  SearchController,
  SettingController,
  UserController,
} from "./controllers.js";
import { handleErrors, Router } from "./http.js";
import {
  PrismaAssetRepository,
  PrismaCommentRepository,
  PrismaMenuItemRepository,
  PrismaMemoryRepository,
  PrismaPageRepository,
  PrismaReadinessRepository,
  PrismaSettingRepository,
  PrismaUserRepository,
} from "./prisma-repositories.js";
import type {
  AssetRepository,
  CommentRepository,
  MenuItemRepository,
  MemoryRepository,
  PageRepository,
  ReadinessRepository,
  SettingRepository,
  UserRepository,
} from "./repositories.js";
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
  RuntimeSettingsService,
  SettingService,
  UserService,
} from "./services.js";
import type { StorageAdapter } from "@i-remember/storage";

function logApiRequest(req: IncomingMessage, res: ServerResponse, startedAt: number) {
  const url = new URL(req.url || "/", "http://i-remember.local");
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: "info",
      component: "api",
      event: "http_request",
      method: req.method || "GET",
      path: url.pathname,
      status: res.statusCode,
      durationMs: Date.now() - startedAt,
      contentLength: req.headers["content-length"] || "",
    }),
  );
}

export type ApiDependencies = {
  memories?: MemoryRepository;
  users?: UserRepository;
  assets?: AssetRepository;
  comments?: CommentRepository;
  pages?: PageRepository;
  menuItems?: MenuItemRepository;
  settings?: SettingRepository;
  readiness?: ReadinessRepository;
  storage?: StorageAdapter;
};

export function createApiV1Router(dependencies: ApiDependencies = {}) {
  const memoryRepository = dependencies.memories || new PrismaMemoryRepository();
  const userRepository = dependencies.users || new PrismaUserRepository();
  const assetRepository = dependencies.assets || new PrismaAssetRepository();
  const commentRepository = dependencies.comments || new PrismaCommentRepository();
  const pageRepository = dependencies.pages || new PrismaPageRepository();
  const menuItemRepository = dependencies.menuItems || new PrismaMenuItemRepository();
  const settingRepository = dependencies.settings || new PrismaSettingRepository();
  const readinessRepository = dependencies.readiness || new PrismaReadinessRepository();
  const runtimeSettingsService = new RuntimeSettingsService(settingRepository);
  const memoryService = new MemoryService(memoryRepository, runtimeSettingsService);
  const userService = new UserService(userRepository);
  const assetService = new AssetService(assetRepository, dependencies.storage);
  const commentService = new CommentService(commentRepository);
  const pageService = new PageService(pageRepository);
  const menuItemService = new MenuItemService(menuItemRepository);
  const publicContentService = new PublicContentService(
    menuItemRepository,
    pageRepository,
    memoryRepository,
  );
  const settingService = new SettingService(runtimeSettingsService);
  const readinessService = new ReadinessService(readinessRepository);
  const dashboardService = new DashboardService(memoryRepository, userRepository, assetRepository, runtimeSettingsService);
  const agentService = new AgentService(memoryService);
  const authService = new AuthService(userRepository);
  const memories = new MemoryController(memoryService);
  const dashboard = new DashboardController(dashboardService);
  const search = new SearchController(memoryService);
  const agent = new AgentController(agentService);
  const users = new UserController(userService);
  const assets = new AssetController(assetService);
  const comments = new CommentController(commentService);
  const pages = new PageController(pageService);
  const menuItems = new MenuItemController(menuItemService);
  const publicContent = new PublicContentController(publicContentService);
  const settings = new SettingController(settingService);
  const readiness = new ReadinessController(readinessService);
  const auth = new AuthController(authService);
  const router = new Router(req => validateSession(req, userRepository));

  router.add("GET", "/api/v1/memories", (context) => memories.list(context));
  router.add("GET", "/api/v1/public/random", (context) => memories.random(context));
  router.add("POST", "/api/v1/memories", (context) => memories.create(context));
  router.add("GET", "/api/v1/memories/:id", (context) => memories.get(context));
  router.add("POST", "/api/v1/memories/:id/view", (context) => memories.view(context));
  router.add("PATCH", "/api/v1/memories/:id", (context) => memories.update(context));
  router.add("DELETE", "/api/v1/memories/:id", (context) => memories.archive(context));
  router.add("GET", "/api/v1/search", (context) => search.search(context));
  router.add("POST", "/api/v1/agent", (context) => agent.answer(context));
  router.add("GET", "/api/v1/traffic", trafficReport);
  router.add("POST", "/api/v1/traffic/visit", recordVisit);
  router.add("GET", "/api/v1/dashboard", (context) => dashboard.summary(context));
  router.add("GET", "/api/v1/users", (context) => users.list(context));
  router.add("GET", "/api/v1/comments", (context) => comments.list(context));
  router.add("POST", "/api/v1/comments", (context) => comments.create(context));
  router.add("PATCH", "/api/v1/comments/:id", (context) => comments.update(context));
  router.add("DELETE", "/api/v1/comments/:id", (context) => comments.archive(context));
  router.add("GET", "/api/v1/pages", (context) => pages.list(context));
  router.add("POST", "/api/v1/pages", (context) => pages.create(context));
  router.add("GET", "/api/v1/pages/:slug", (context) => pages.get(context));
  router.add("PATCH", "/api/v1/pages/:slug", (context) => pages.update(context));
  router.add("DELETE", "/api/v1/pages/:slug", (context) => pages.archive(context));
  router.add("GET", "/api/v1/menu-items", (context) => menuItems.list(context));
  router.add("POST", "/api/v1/menu-items", (context) => menuItems.create(context));
  router.add("POST", "/api/v1/menu-items/reorder", (context) => menuItems.reorder(context));
  router.add("PATCH", "/api/v1/menu-items/:id", (context) => menuItems.update(context));
  router.add("DELETE", "/api/v1/menu-items/:id", (context) => menuItems.delete(context));
  router.add("GET", "/api/v1/public/menu", (context) => publicContent.menu(context));
  router.add("GET", "/api/v1/public/menu-target/:id", (context) =>
    publicContent.menuTarget(context),
  );
  router.add("GET", "/api/v1/public/settings", () => settings.publicSettings());
  router.add("GET", "/api/v1/settings", (context) => settings.list(context));
  router.add("PUT", "/api/v1/settings", (context) => settings.update(context));
  router.add("GET", "/api/v1/assets", (context) => assets.list(context));
  router.add("POST", "/api/v1/assets", (context) => assets.upload(context));
  router.add("POST", "/api/v1/assets/register", (context) => assets.register(context));
  router.add("POST", "/api/v1/assets/reconcile", (context) => assets.reconcile(context));
  router.add("GET", "/api/v1/media/:id", (context) => assets.detail(context));
  router.add("DELETE", "/api/v1/media/:id", (context) => assets.delete(context));
  router.add("GET", "/api/v1/assets/:key*", (context) => assets.getUrl(context));
  router.add("GET", "/api/v1/auth/status", (context) => auth.status(context));
  router.add("POST", "/api/v1/auth/setup", (context) => auth.setup(context));
  router.add("POST", "/api/v1/auth/login", (context) => auth.login(context));
  router.add("GET", "/api/v1/auth/account", (context) => auth.account(context));
  router.add("PATCH", "/api/v1/auth/account", (context) => auth.updateAccount(context));
  router.add("POST", "/api/v1/auth/2fa/setup", (context) => auth.setupTwoFactor(context));
  router.add("POST", "/api/v1/auth/2fa/enable", (context) => auth.enableTwoFactor(context));
  router.add("POST", "/api/v1/auth/2fa/disable", (context) => auth.disableTwoFactor(context));
  router.add("GET", "/readyz", (context) => readiness.status(context));

  return router;
}

export function createApiV1Middleware(dependencies: ApiDependencies = {}) {
  const router = createApiV1Router(dependencies);

  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const startedAt = Date.now();
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.once("finish", () => logApiRequest(req, res, startedAt));
    handleErrors(res, () => router.handle(req, res)).then((handled) => {
      if (!handled) next();
    });
  };
}
