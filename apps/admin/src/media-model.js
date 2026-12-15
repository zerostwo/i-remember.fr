import {
  groupLivePhotos,
  isLivePhotoFile,
} from "../../../packages/content/src/live-photo-upload.js";
import { v1AssetIdentity, v1LibraryAttachment } from "./v1-assets.js";

// Matches the admin API limit. A Live Photo pair occupies one gallery slot.
export const maxAttachments = 24;
export const kinds = {
  image: "Photo",
  live: "Live Photo",
  video: "Video",
  audio: "Audio",
  file: "File",
};
export const sorts = {
  created_desc: "Newest first",
  created_asc: "Oldest first",
  name_asc: "Filename",
};
export const defaults = { q: "", kind: "all", usage: "all", sort: "created_desc" };

export function mediaKind(asset = {}) {
  if (asset.metadata?.livePhoto) return "live";
  const type = (asset.type || asset.mimeType || "").split("/")[0];
  return ["image", "video", "audio"].includes(type) ? type : "file";
}
export function assetName(asset = {}) {
  return (
    asset.metadata?.filename ||
    asset.metadata?.originalName ||
    (asset.url || asset.resizedUrl || asset.imageKey || "Attachment").split("/").pop()
  );
}

// Older memory attachments predate the library's derived thumbnail field.
export function mediaThumbnailUrl(asset, { card = false } = {}) {
  if (!["image", "live"].includes(mediaKind(asset))) return asset.metadata?.posterUrl;
  // Public submissions already have a square card file. The library thumbnail
  // is a separate center crop and can omit the subject the author picked.
  if (card && asset.metadata?.crop && asset.url) return asset.url;
  if (asset.metadata?.thumbnailUrl) return asset.metadata.thumbnailUrl;
  const identity = v1AssetIdentity(asset);
  if (/^\/uploads\/posts\/revival-[a-z0-9-]+$/i.test(identity)) return identity + "/thumb.jpg";
  if (/^\/uploads\/admin\/[a-z0-9._-]+\.(jpe?g|png|gif|webp)$/i.test(identity))
    return identity + "?thumbnail=1";
  return asset.resizedUrl;
}

export function readMediaFilters(search) {
  const p = new URLSearchParams(search);
  return {
    q: (p.get("q") || "").slice(0, 200),
    kind: Object.hasOwn(kinds, p.get("kind")) ? p.get("kind") : defaults.kind,
    usage: p.get("unused") === "true" ? "unused" : p.get("used") === "true" ? "used" : "all",
    sort: Object.hasOwn(sorts, p.get("sort")) ? p.get("sort") : defaults.sort,
  };
}
export function mediaParams({ q, kind, usage, sort }) {
  return {
    ...(q.trim() && { q: q.trim() }),
    ...(kind !== defaults.kind && { kind }),
    ...(usage !== defaults.usage && { [usage]: "true" }),
    ...(sort !== defaults.sort && { sort }),
  };
}

// The library returns media records. A saved memory owns separate attachment IDs.
export function galleryFromAssets(records, existing = []) {
  const result = existing.slice();
  const identities = new Set(existing.map(v1AssetIdentity));
  for (const record of records) {
    const key = v1AssetIdentity(record);
    if (identities.has(key)) continue;
    identities.add(key);
    const attachment = v1LibraryAttachment(record);
    delete attachment.metadata.thumbnailUrl;
    result.push(attachment);
  }
  return orderGallery(result);
}
export function orderGallery(items) {
  return items.map((item, order) => ({ ...item, metadata: { ...item.metadata, order } }));
}

// Pair stills with MOVs before queuing. A malformed pair must not block unrelated files.
export function prepareUploads(files) {
  const groups = new Map();
  for (const file of files) {
    const stem = file.name.replace(/\.[^.]+$/, "").toLowerCase();
    if (!groups.has(stem)) groups.set(stem, []);
    groups.get(stem).push(file);
  }
  const skipped = new Set();
  const queue = [];
  for (const file of files) {
    if (skipped.has(file)) continue;
    const group = groups.get(file.name.replace(/\.[^.]+$/, "").toLowerCase());
    const pair = group.filter((f) => /\.(jpe?g|heic|heif|mov)$/i.test(f.name));
    const candidates =
      pair.includes(file) &&
      pair.some((f) => /\.mov$/i.test(f.name)) &&
      pair.some((f) => !/\.mov$/i.test(f.name))
        ? pair
        : [file];
    for (const candidate of candidates) skipped.add(candidate);
    const name = candidates.map((f) => f.name).join(" + ");
    try {
      const [upload] = groupLivePhotos(candidates);
      queue.push({
        file: upload,
        name,
        kind: isLivePhotoFile(upload) ? "live" : mediaKind(upload),
        phase: "queued",
      });
    } catch (err) {
      queue.push({ name, kind: "live", phase: "failed", error: err.message });
    }
  }
  return queue;
}
