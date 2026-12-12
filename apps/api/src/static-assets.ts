import { createReadStream, realpathSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import type { ApiErrorResponse } from "@i-remember/types";
import sharp from "sharp";
import { adminImageKey } from "./media.js";

const contentTypes: Record<string, string> = {
  ".gif": "image/gif",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
};

function publicBaseUrl(value = process.env.STORAGE_PUBLIC_BASE_URL || "/uploads") {
  const normalized = `/${String(value || "/uploads").replace(/^\/+|\/+$/g, "")}`;
  return normalized === "/" ? "/uploads" : normalized;
}

function assetErrorBody(code: string, message: string): ApiErrorResponse {
  return { success: false, error: { code, message } };
}

function assetPath(reqUrl = "/", rootDir: string, baseUrl: string) {
  const url = new URL(reqUrl, "http://i-remember.local");
  let pathname = "";
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return { handled: true, forbidden: true };
  }

  if (!pathname.startsWith(`${baseUrl}/`)) return { handled: false };
  const key = pathname.slice(baseUrl.length + 1).replace(/\\/g, "/");
  const parts = key.split("/").filter(Boolean);
  if (!parts.length || parts.some((part) => part === "." || part === "..")) {
    return { handled: true, forbidden: true };
  }

  const root = resolve(rootDir);
  const filePath = resolve(root, join(...parts));
  if (filePath !== root && !filePath.startsWith(`${root}${sep}`)) {
    return { handled: true, forbidden: true };
  }
  const thumbnail = key.startsWith("admin/") && url.searchParams.get("thumbnail") === "1";
  if (thumbnail && !adminImageKey.test(key)) return { handled: true, forbidden: true };
  return { handled: true, filePath, thumbnail, key };
}

// One fixed size, shared across the grid and palette. Coalesce requests for
// the same file and keep a bounded in-memory cache, without disk sidecars.
const thumbnails = new Map<string, Promise<Buffer>>();
async function makeThumbnail(path: string) {
  const image = sharp(path, { limitInputPixels: 64000000 });
  const { format } = await image.metadata();
  if (!["jpeg", "png", "webp", "gif"].includes(format || "")) throw new Error("Unsupported image");
  return image
    .rotate()
    .resize(360, 360, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer();
}

function thumbnailBytes(path: string, revision: number) {
  const key = path + ":" + revision;
  const cached = thumbnails.get(key);
  if (cached) return cached;
  const bytes = makeThumbnail(path);
  if (thumbnails.size >= 96) thumbnails.delete(thumbnails.keys().next().value!);
  thumbnails.set(key, bytes);
  return bytes;
}

export function serveLocalAsset(
  req: IncomingMessage,
  res: ServerResponse,
  options: { rootDir?: string; publicBaseUrl?: string } = {},
) {
  const rootDir =
    options.rootDir || process.env.STORAGE_PATH || join(process.cwd(), ".revival-storage");
  const resolved = assetPath(req.url || "/", rootDir, publicBaseUrl(options.publicBaseUrl));
  if (!resolved.handled) return false;

  // Covers originals and all derivatives, including direct asset URLs.
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noimageindex");

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(assetErrorBody("method_not_allowed", "Method not allowed")));
    return true;
  }

  if (resolved.forbidden || !resolved.filePath) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(assetErrorBody("forbidden", "Asset path is forbidden")));
    return true;
  }

  let stat;
  try {
    stat = statSync(resolved.filePath, { throwIfNoEntry: false });
    if (
      stat &&
      resolved.thumbnail &&
      realpathSync(resolved.filePath) !== join(realpathSync(rootDir), resolved.key!)
    ) {
      res.statusCode = 403;
      res.end();
      return true;
    }
  } catch {
    // A concurrent deletion can remove the source before the path check.
    stat = undefined;
  }
  if (!stat?.isFile()) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(assetErrorBody("not_found", "Asset not found")));
    return true;
  }

  if (resolved.thumbnail) {
    thumbnailBytes(resolved.filePath, stat.mtimeMs).then(
      (bytes) => {
        res.setHeader("Content-Type", "image/webp");
        res.setHeader("Content-Length", String(bytes.length));
        res.setHeader("Cache-Control", "public, max-age=3600");
        res.end(req.method === "HEAD" ? undefined : bytes);
      },
      () => {
        res.statusCode = 415;
        res.end();
      },
    );
    return true;
  }

  res.statusCode = 200;
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.setHeader("Content-Length", String(stat.size));
  res.setHeader(
    "Content-Type",
    contentTypes[extname(resolved.filePath).toLowerCase()] || "application/octet-stream",
  );
  if (req.method === "HEAD") {
    res.end();
    return true;
  }
  createReadStream(resolved.filePath).pipe(res);
  return true;
}
