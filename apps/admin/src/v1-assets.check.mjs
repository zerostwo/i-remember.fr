import assert from "node:assert/strict";
import {
  defaults,
  galleryFromAssets,
  mediaKind,
  mediaParams,
  mediaThumbnailUrl,
  orderGallery,
  prepareUploads,
  readMediaFilters,
} from "./media-model.js";
import { mergeV1Assets, v1AssetUploadPayload, v1AssetPreviewUrls, v1AssetIdentity, v1LibraryAttachment } from "./v1-assets.js";

const merged = mergeV1Assets(
  {
    counts: { attachments: 1 },
    attachments: [
      { imageKey: "legacy", thumbUrl: "/uploads/legacy.jpg", resizedUrl: "/uploads/legacy.jpg" },
    ],
  },
  [
    {
      id: "a1",
      memoryId: "pub_1",
      url: "/uploads/admin/new-photo.jpg",
      type: "image/jpeg",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    { id: "duplicate", url: "/uploads/legacy.jpg", type: "image/jpeg" },
  ],
);

assert.equal(merged.attachments.length, 2);
assert.equal(merged.counts.attachments, 2);
assert.equal(merged.attachments[1].imageKey, "admin/new-photo.jpg");
assert.equal(merged.attachments[1].storageType, "v1");
assert.equal(merged.attachments[1].memoryId, "pub_1");

const upload = v1AssetUploadPayload(
  { name: "../new photo.JPG", type: "image/jpeg" },
  "ZmFrZQ==",
  "pub_1",
  123,
);
assert.deepEqual(upload, {
  key: "admin/123-new-photo.JPG",
  memoryId: "pub_1",
  contentBase64: "ZmFrZQ==",
  contentType: "image/jpeg",
  metadata: { filename: "../new photo.JPG" },
});

const shared = mergeV1Assets({ attachments: [], counts: {} }, [
  {
    id: "a",
    url: "/uploads/clip.mp4",
    type: "video/mp4",
    memoryId: "one",
    metadata: { duration: 3, posterUrl: "/uploads/poster.jpg" },
  },
  { id: "b", url: "/uploads/clip.mp4", type: "video/mp4", memoryId: "two" },
]);
assert.equal(shared.attachments.length, 1);
assert.deepEqual(shared.attachments[0].memoryIds, ["one", "two"]);
assert.equal(shared.attachments[0].metadata.duration, 3);
assert.equal(shared.attachments[0].type, "video/mp4");

const photo = { url: "/uploads/posts/revival-abc-123/crop-123.gif", type: "image/gif" };
assert.equal(v1AssetPreviewUrls(photo).preview, "/uploads/posts/revival-abc-123/full.jpg");
assert.equal(v1AssetPreviewUrls(photo).download, "/uploads/posts/revival-abc-123/full.jpg");
assert.equal(v1AssetIdentity(photo), v1AssetIdentity({ url: "/uploads/posts/revival-abc-123/full.jpg?v=2" }),
  "Different crops of the same stored file must not be attached twice via the picker");
assert.notEqual(v1AssetIdentity(photo), v1AssetIdentity({ url: "/uploads/posts/revival-other/full.jpg" }));
const libraryRecord = { ...photo, id: "media-record-1", metadata: { crop: { x: 4, y: 9 } } };
assert.deepEqual(v1LibraryAttachment(libraryRecord), {
  url: photo.url, type: photo.type, mediaId: libraryRecord.id, metadata: libraryRecord.metadata,
}, "Reusing an asset preserves its crop and keeps the media ID distinct from a memory attachment ID");
assert.deepEqual(v1AssetPreviewUrls({ ...photo, metadata: { livePhoto: true } }), {
  preview: "/uploads/posts/revival-abc-123/full.jpg",
  video: "/uploads/posts/revival-abc-123/video.mp4",
  download: "/uploads/posts/revival-abc-123/live-photo.zip",
});
assert.equal(v1AssetPreviewUrls({ url: "/uploads/admin/photo.png", type: "image/png" }).preview, "/uploads/admin/photo.png");
assert.equal(v1AssetPreviewUrls({ url: "/uploads/posts/revival-abc/video.mp4", type: "video/mp4" }).preview, "/uploads/posts/revival-abc/video.mp4");

assert.equal(mergeV1Assets({ counts: { attachments: 300 }, attachments: [{ url: "/uploads/admin/cached.jpg", resizedUrl: "/uploads/admin/cached.jpg" }] }, [{ id: "fresh", url: "/uploads/admin/fresh.jpg", type: "image/jpeg" }]).counts.attachments, 301, "A bounded cache must not replace the full library count");

assert.deepEqual(mediaParams(defaults), {});
const filtered = { q: "Eden & tide", kind: "live", usage: "unused", sort: "name_asc" };
assert.deepEqual(readMediaFilters("?" + new URLSearchParams(mediaParams(filtered))), filtered);
assert.deepEqual(readMediaFilters("?sort=views&kind=unknown&used=false"), defaults);

const live = {
  id: "live-record",
  type: "image/jpeg",
  url: "/uploads/posts/revival-d00df00d/full.jpg",
  metadata: { livePhoto: true, hasAudio: true, thumbnailUrl: "/preview.jpg" },
};
assert.equal(mediaKind(live), "live");
assert.equal(mediaThumbnailUrl(live), "/preview.jpg");
assert.equal(mediaThumbnailUrl(photo), "/uploads/posts/revival-abc-123/thumb.jpg");
assert.equal(mediaThumbnailUrl(libraryRecord), "/uploads/posts/revival-abc-123/thumb.jpg");
assert.equal(mediaThumbnailUrl(libraryRecord, { card: true }), photo.url);
assert.equal(mediaThumbnailUrl({ type: "image/png", url: "/uploads/admin/cover.png" }),
  "/uploads/admin/cover.png?thumbnail=1");
assert.equal(mediaThumbnailUrl({ type: "video/mp4", url: "/uploads/video.mp4" }), undefined);
const attached = galleryFromAssets([
  libraryRecord, live, { ...photo, url: "/uploads/posts/revival-abc-123/full.jpg" },
]);
assert.equal(attached.length, 2);
assert.equal(attached[0].id, undefined);
assert.equal(attached[0].mediaId, libraryRecord.id);
assert.deepEqual(attached[0].metadata.crop, libraryRecord.metadata.crop);
assert.deepEqual(attached[1].metadata, { livePhoto: true, hasAudio: true, order: 1 });
assert.equal(live.metadata.thumbnailUrl, "/preview.jpg");
const owned = { ...attached[0], id: "attachment-1" };
const reordered = orderGallery([attached[1], owned]);
assert.deepEqual(reordered.map(item => item.metadata.order), [0, 1]);
assert.equal(reordered[1].id, owned.id);
assert.deepEqual(galleryFromAssets([libraryRecord], reordered), reordered);

const files = [
  new File(["clip"], "pair.MOV", { type: "video/quicktime" }),
  new File(["single"], "incomplete.heic", { type: "image/heic" }),
  new File(["photo"], "Pair.jpg", { type: "image/jpeg" }),
  new File(["song"], "song.mp3", { type: "audio/mpeg" }),
];
const queue = prepareUploads(files);
assert.deepEqual(queue.map(item => item.phase), ["queued", "failed", "queued"]);
assert.deepEqual(queue.map(item => item.kind), ["live", "live", "audio"]);
assert.equal(queue[0].file.type, "application/x-songqi-live-photo");
assert.equal(queue[2].file, files[3]);
console.log("admin v1 media, gallery and upload checks passed");
