import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

const htmlPaths = ["index.html", "fr.html", "legal.html", "admin.html"];

for (const path of htmlPaths) {
  const html = await read(path);
  const viewport = html.match(/<meta\s+name=["']viewport["']\s+content=["']([^"']+)["']/i);

  assert(viewport, `${path}: missing viewport meta tag`);
  assert.match(viewport[1], /width=device-width/, `${path}: viewport must use the device width`);
  assert.match(
    viewport[1],
    /initial-scale=1(?:\.0)?/,
    `${path}: viewport must define initial scale`,
  );
  assert.match(
    viewport[1],
    /viewport-fit=cover/,
    `${path}: viewport must opt into iPhone safe areas`,
  );
  assert.doesNotMatch(
    viewport[1],
    /(?:maximum-scale|user-scalable)/,
    `${path}: viewport must not disable user zoom`,
  );

  assert.match(html, /name=["']theme-color["']/, `${path}: missing theme-color`);
  assert.match(html, /rel=["']manifest["']/, `${path}: missing web app manifest`);
}

const manifest = JSON.parse(await read("public/manifest.webmanifest"));
assert.equal(manifest.display, "standalone");
assert.equal(manifest.theme_color, "#08090b");
assert.equal(manifest.background_color, "#08090b");
assert.ok(manifest.name);
assert.ok(manifest.short_name);
assert.ok(
  manifest.icons.some((icon) => icon.sizes === "192x192"),
  "manifest: missing 192x192 icon",
);
assert.ok(
  manifest.icons.some((icon) => icon.sizes === "512x512"),
  "manifest: missing 512x512 icon",
);

for (const path of ["src/components/ui/input.jsx", "src/components/ui/textarea.jsx"]) {
  const source = await read(path);
  assert.match(source, /text-base/, `${path}: form controls must stay at least 16px`);
  assert.doesNotMatch(
    source,
    /(?:^|[\s"'`])(?:text-xs|text-sm)(?=$|[\s"'`])/m,
    `${path}: form controls must not use mobile text below 16px`,
  );
}

const select = await read("src/components/ui/select.jsx");
const selectTriggerClasses = select.match(
  /data-slot="select-trigger"[\s\S]*?className=\{cn\(\s*([`"])([\s\S]*?)\1/,
)?.[2];
const selectItemClasses = select.match(
  /data-slot="select-item"[\s\S]*?className=\{cn\(\s*([`"])([\s\S]*?)\1/,
)?.[2];
assert(selectTriggerClasses, "select: missing trigger classes");
assert(selectItemClasses, "select: missing item classes");
for (const [name, classes] of [
  ["trigger", selectTriggerClasses],
  ["item", selectItemClasses],
]) {
  assert.match(classes, /(?:^|\s)text-base(?:\s|$)/);
  assert.doesNotMatch(
    classes,
    /(?:^|\s)(?:text-xs|text-sm)(?:\s|$)/,
    `select: ${name} must not use mobile text below 16px`,
  );
}

const adminCss = await read("apps/admin/src/admin.css");
assert.match(adminCss, /^:root\s*\{[^}]*overscroll-behavior-y:\s*none\s*;/m);
assert.doesNotMatch(adminCss, /^(?:html|body|:root)\s*\{[^}]*overflow(?:-y)?:\s*(?:hidden|clip)/m);
assert.match(adminCss, /--admin-visual-viewport-height/);
assert.match(adminCss, /env\(safe-area-inset-top/);
assert.match(adminCss, /env\(safe-area-inset-bottom/);
assert.match(adminCss, /font-size:\s*16px/);
assert.match(adminCss, /min-height:\s*44px/);
assert.match(
  adminCss,
  /\.admin-settings-tabs \[data-slot="tabs-trigger"\]\s*\{[^}]*min-height:\s*44px/s,
  "admin settings tabs: touch targets must be at least 44px high",
);
assert.match(adminCss, /-webkit-overflow-scrolling:\s*touch/);

const adminApp = await read("apps/admin/src/AdminApp.jsx");
assert.match(adminApp, /window\.visualViewport/);
assert.match(adminApp, /useBodyScrollLock/);
assert.match(adminApp, /useDialogFocusTrap/);
assert.match(adminApp, /removeEventListener/);

const publicRuntime = await read("public/js/revival-runtime.js");
assert.match(publicRuntime, /window\.visualViewport/);
assert.match(publicRuntime, /safe-area-inset-bottom/);
assert.match(publicRuntime, /min-height:\s*44px/);
assert.match(publicRuntime, /role["']?,\s*["']dialog/);
assert.match(publicRuntime, /prefers-reduced-motion/);
assert.match(publicRuntime, /installImeCompositionSupport/);
assert.match(publicRuntime, /data-revival-composing/);
assert.match(publicRuntime, /revival-search-open/);
assert.match(publicRuntime, /r\.offsetTop=D\.matchMedia/);
assert.doesNotMatch(publicRuntime, /\.tutorials\{display:none!important/);
assert.doesNotMatch(
  publicRuntime,
  /dispatchMouseFromTouch/,
  "public runtime: touch input must not be converted to duplicate mouse events",
);

const mobileFixes = await read("public/css/mobile-fixes.css");
// On macOS the compositor can move the whole page while scrollY stays zero.
assert.match(
  mobileFixes.split("@media")[0],
  /^html\s*\{[^}]*overscroll-behavior-y:\s*none\s*;/m,
  "The public viewport must suppress vertical bounce at every screen size",
);
assert.match(
  mobileFixes,
  /\.revival-menu-body\s*\{[^}]*overflow:\s*auto\b/,
  "Long memories must scroll inside the reader",
);
assert.match(mobileFixes, /@media\s*\(max-width:\s*760px\)/);
assert.match(mobileFixes, /header-fade-percent-text[\s\S]*?display:\s*none\s*!important/);
assert.match(mobileFixes, /header-fade-container[\s\S]*?height:\s*44px\s*!important/);
assert.match(mobileFixes, /header-fade-container[\s\S]*?transform:\s*scale\(0\.72\)\s*!important/);
assert.match(mobileFixes, /preloader-text-line-1 \.font-italic[\s\S]*?white-space:\s*nowrap/);
assert.match(mobileFixes, /text-wrap:\s*balance/);
assert.match(mobileFixes, /@media\s*\(max-width:\s*760px\)\s*and\s*\(min-height:\s*501px\)/);
assert.match(
  mobileFixes,
  /bottom:\s*calc\(28px\s*\+\s*env\(safe-area-inset-bottom\)\)\s*!important/,
);
assert.match(mobileFixes, /nav-search-wrapper[\s\S]*?transform:\s*translateX\(-50%\)/);
assert.match(mobileFixes, /nav-add-wrapper[\s\S]*?right:\s*0\s*!important/);
assert.doesNotMatch(
  mobileFixes,
  /html body \.nav\s*\{[^}]*display\s*:/,
  "mobile CSS must preserve the intro's hidden nav state",
);
assert.match(mobileFixes, /mask-image:\s*radial-gradient/);
assert.match(
  mobileFixes,
  /\.post-2d-center-wrapper\s*\{[^}]*overflow-y:\s*auto\s*!important/,
  "Tall memory cards must still scroll on small screens",
);
assert.match(mobileFixes, /post-2d-close-btn/);
assert.match(publicRuntime, /visibilitychange/);
assert.match(publicRuntime, /sound.isMute/);
assert.match(publicRuntime, /songqiMarkdown/);
for (const path of ["index.html", "fr.html"]) {
  const source = await read(path);
  const payload = JSON.parse(source.match(/var DEFAULT_POSTS = ([\s\S]*?);\n/)?.[1]);
  assert.deepEqual(payload.data.posts, [], "Source HTML must not distribute sample memories");
}
assert.match(await read("index.html"), />Tell a<br\/>/);
assert.match(await read("index.html"), />See all <span class="font-italic">memories<\/span>/);
assert.match(publicRuntime, /shareMemory:\s*'Tell a<br\/>/);
assert.match(publicRuntime, /lookMemory:\s*'See all <span class="font-italic">memories<\/span>'/);
console.log("Mobile layout, original audio, Markdown and empty source-data guardrails passed.");
