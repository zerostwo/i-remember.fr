import { memoryPreview } from "./markdown.js";
import { cropFrame, cropStyle, originalPhotoUrl } from "./card-crop.js";

function escapeHtml(value = "") {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

export function publicCardDocument(memory = {}, settings = {}) {
  const preview = memoryPreview(memory);
  const image = memory.attachments?.find((item) => /^(image|video|audio)\//.test(item.type));
  const frame = image?.type?.startsWith("image/") && cropFrame(image.metadata?.cardCrop);
  const imageUrl = frame
    ? originalPhotoUrl(image.url)
    : (/^(video|audio)\//.test(image?.type || "") ? image?.metadata?.posterUrl : image?.url) ||
      `/uploads/posts/${encodeURIComponent(memory.metadata?.imageKey || "revival-upload")}/resized.jpg`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/css/main.css">
<link rel="stylesheet" href="/css/mobile-fixes.css">
<style>
/* Only the preview host position changes; the card uses its public layout. */
html,body{margin:0;width:100%;height:100%;overflow:auto;background:#000}
html body .post-2d{display:block;position:relative;height:100%}
html body .post-2d .post-2d-center-wrapper{opacity:1;top:0!important;max-height:100%!important}
html body .post-2d .post-2d-close-btn{position:absolute!important;top:6px!important;right:6px!important}
.post-2d-img img{display:block;width:100%;height:100%;object-fit:cover}
${
  frame
    ? `.post-2d-img{overflow:hidden}.post-2d-img img{position:absolute;max-width:none;${Object.entries(
        cropStyle(frame),
      )
        .map(([key, value]) => key + ":" + value)
        .join(";")}}`
    : ""
}
.post-2d-center-wrapper{width:948px;height:600px;left:0;transform:none}
.post-2d-img{width:600px}
.post-2d-content{position:relative}
</style></head><body${settings.memorySharing ? ' data-memory-sharing="true"' : ""}>
<article class="post-2d" aria-label="Memory card">
<div class="post-2d-center-wrapper">
<div class="post-2d-img">${imageUrl ? `<img src="${escapeHtml(imageUrl)}" alt="">` : ""}</div>
<div class="post-2d-content-wrapper scroll-wrapper">
<div class="post-2d-content scroll-move-container">
<div class="post-2d-message-wrapper"><div class="post-2d-message-prefix">I remember, </div><div class="post-2d-message">${escapeHtml(preview.text)}${preview.truncated ? "…" : ""}</div>${preview.longForm ? '<span class="revival-memory-explore">Read more</span>' : ""}</div>
<div class="post-2d-name">${escapeHtml(memory.author || memory.authorName || "I Remember")}</div>
<div class="post-2d-share-container"><span class="post-2d-share-text">Share on:</span>
<span class="post-2d-share-btn post-2d-share-btn-facebook ui-asset"></span><span class="post-2d-share-btn post-2d-share-btn-twitter ui-asset"></span><span class="post-2d-share-btn post-2d-share-btn-gplus ui-asset"></span></div>
</div>
<div class="post-2d-content-top"><span class="post-2d-close-btn circle-btn circle-btn-symbol-close" aria-hidden="true"><span class="circle-btn-icon-wrapper"><span class="circle-btn-icon"></span></span></span></div>
</div></div></article></body></html>`;
}
