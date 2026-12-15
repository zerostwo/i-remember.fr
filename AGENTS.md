# Prototype Instructions

Run the local server yourself and open the preview in the in-app browser. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

On 2026-11-19 the owner requested an Apple-inspired admin design language with consistent controls, clear hierarchy and concise workflows. Present the visual direction for review before a broad admin redesign.

Current backend/product decisions:

- Preserve the archive's core memory-galaxy and anonymous submission interaction
  model, but do not preserve the original site's brand skin or protected
  materials. The owner has no written authorization for the original site, so
  public-facing code, copy, identity, legal text, logos, media, and visual assets
  must be replaced with a clean-room `songqi.org` personal-blog treatment.
- For the production architecture refactor requested on 2026-07-08, keep the
  one-image pnpm/turbo, TypeScript API, PostgreSQL/Prisma, and verification
  requirements. Its old exact-visual-preservation constraint is superseded only
  where the current clean-room debranding decision requires replacement.
- Use the admin-configured default language for `/`, missing `ln`, and bare `/memory/:id` routes; the initial default is English.
- Preserve French support and add full Chinese support at `/zh`; public memory
  pages remain on `/memory/:id` and use `ln` only for display language.
- Because the project is still early, do not preserve previous legacy compatibility; remove compatibility fallbacks as production PostgreSQL/Prisma paths become available.
- Expose first-pass AI agent support through HTTP APIs, not MCP.
- Keep Facebook and Instagram API modernization out of scope until explicitly requested.
- Publish one Docker image only; do not split publishing into separate `web`, `admin`, and `api` images. DockerHub image name and tag must still come from `DOCKERHUB_IMAGE` and `TAG`.
- For the admin experience, create and confirm Figma UI designs first; only build the clickable responsive backend prototype after the UI is approved.
- Use the approved Figma V2 file
  `cFsmOQaPKot04xwNci0vyt` (`i-remember.fr Admin Refresh 2026-07-26`,
  starting at node `18:60`) as the admin implementation source of truth.
- Keep the admin experience concise, elegant, calm, and low-noise. Simplify
  navigation labels, route structure, information hierarchy, form density, and
  table presentation; avoid generic dashboard ornament. Treat the public
  clean-room redesign as a separate implementation stage from the admin
  redesign.
- Treat the admin as the private control surface for a single-owner personal blog
  at `songqi.org`, not as a generic multi-tenant SaaS dashboard.
- On desktop, use a page-aware top bar: the current page title and its short
  description occupy the left side, and the page's primary action occupies the
  right side. On Dashboard this means `Dashboard` plus its supporting text on
  the left and `New Memory` on the right; do not reserve that space for a
  persistent search input.
- Put global admin search in the sidebar and expose it as a centered Spotlight-
  style command palette with `Command-K` / `Control-K`. Search is an overlay,
  not a standalone route. It should be immediately interruptible, keyboard
  navigable, dismissible with Escape, and honor reduced-motion preferences.
- Give every sidebar destination a clear Lucide icon and support a compact,
  icon-only collapsed state with tooltips. Preserve the active destination and
  user-controlled collapsed state across navigation.
- The future admin should cover common personal-blog management modules while preserving anonymous public memory submission, and should include first-class support for self-hosted Umami tracking.
- The launch admin information architecture is: login, dashboard, content
  management with Memory/Page/Attachment/Navigation sections, and one Settings
  destination. Settings contains Site, Account, Security, and Backup tabs;
  Backup is not a standalone sidebar route. Hide Comment until public comments
  work end to end, and hide Theme until it has real editable settings. Label the
  existing Menu capability as Navigation in the UI. Blog posts are folded into
  Memory; long-form Memory entries use a Read more affordance instead of a
  separate Posts module.
- The admin Menu section manages the public home page's original lower-right footer navigation, not the admin sidebar. Menu items can target editable pages, memories, searches, or external URLs.
- Editable menu pages and Memory content use Markdown. Published pages are mirrored into long-form Memory entries so footer clicks can use the same search-like discovery and Read more card behavior as normal memories.
- After UI direction is accepted, admin prototypes should be wired to real backend data and tested end to end before being treated as deliverable.
- The public intro/loading screen should support click/tap fast-forward so repeat visits can quickly see both intro message groups and enter the app.
- Public language switching should stay on the current route path: switching updates `ln` language text only for display, and route path (including `/memory/:id`) is preserved.
- Public and admin language controls are UI language only; they must not choose content collections, menu records, or admin list data. Backend/admin content uses the site default language from System Settings.
- Public memory URLs must be language-free `/memory/:id` routes using non-sequential random alphanumeric public IDs; legacy numeric memory URLs must not resolve memory content.
- Each memory may occupy only one map coordinate; deduplicate memory identity before passing posts into the legacy map/search rendering flow.
- Never cycle a short memory list to populate extra star positions. Preserve each
  memory's grid ownership while exploring, searching, and returning to the map;
  recycled particle meshes must not create duplicate or stale clickable memories.
- Anonymous and admin-created memories publish immediately by default; do not require moderation unless an admin explicitly sets a non-published status.
- Anonymous `New Memory` creation remains a first-class public workflow for
  `songqi.org` and should preserve the current archive sequence and immediate-
  publish behavior, including its existing name/email/terms interaction, while
  replacing the original operator identity and legal/privacy copy.
- Public memory particles/search results must come only from real current memories. Empty memory datasets must not fall back to bundled legacy sample posts or interactive phantom points.
- Preserve the public search, add-memory, exploration, and opened-memory task
  sequence and reachability, but do not treat the original site's pixel
  positions, dimensions, trade dress, or assets as a contract. The new
  clean-room `songqi.org` design is the visual source of truth.
- Treat a memory as map-interactive only when it has a real identity and non-empty content and is currently public and published; never create or render Untitled placeholder memories.
- Compute the public fade percentage from recent real published-memory activity rather than keeping the archive's static 13% value.
- Keep `/admin/memory` as a list-only route and use `/admin/memory/editor?id=<public-id>` for editing; determine long-form behavior automatically from content exceeding the public card preview length.
- Footer Menu owns all public lower-right items, including built-ins; it supports one configurable `GROUP` level whose children can target pages, memories, searches, or external URLs, but children cannot contain another group.
- Settings uses separate Site, Account, Security, and Backup tabs; 2FA identity
  confirmation belongs to Security and must not reuse hidden state from the
  Account form.
- Settings may contain only controls that can actually be changed and saved.
  Environment/runtime facts such as process boundaries, trust-proxy state, or
  security-boundary descriptions belong in deployment documentation or a
  clearly read-only status surface, not among editable settings. Do not show
  inert `Runtime behavior` or `Security boundary` setting cards.
- First-owner setup does not use an installation or bootstrap token. Keep it
  reachable only while the user table is empty, retain global setup rate
  limiting, and complete owner creation before exposing a fresh instance to
  untrusted traffic. Admin passwords must accept values of at least eight
  characters, including `981211@Dd`.
- Do not commit generated QA artifacts, imported data snapshots, runtime database directories, SQLite files, or `db/`; SQLite runtime and migration paths are removed and must not be reintroduced.
- After modifying this repository, create a clean ccc-style Conventional Commit before handing work back.
- On 2026-09-07, the owner approved completing the public clean-room redesign
  directly in the established concise dark `songqi.org` direction because the
  Product Design `get-context` skill/tool is unavailable. This approval waives
  that prerequisite for the current audit-fix task. Preserve the galaxy,
  search, anonymous photo/name/email/terms submission sequence, immediate
  publication, and long-form reading; replace the restored public code/assets.
- On 2026-09-06, the owner clarified that the original full-screen three-dimensional
  memory galaxy visual effect and public interaction model must be preserved.
  Do not replace it with a flat constellation, split hero, or a card-list homepage.
  Keep orbit/drag/zoom, memory selection, overlay search, and the staged submission
  flow. Clean-room identity changes and defect fixes must work within that experience.

- Latest owner instruction on 2026-09-06 supersedes the public clean-room redesign
  and earlier redesign waivers: preserve the original public visual style one to
  one, including its typography, layout, three-dimensional galaxy, transitions,
  interactions, original background music and sound effects. Modernize internal
  code and improve efficiency without changing the desktop appearance. Fix mobile
  compatibility with responsive adaptations. Do not substitute a newly drawn
  galaxy or redesign the homepage. Existing admin direction remains unchanged.
- During the current repair and review, use English for all public and admin UI
  previews and verification. Keep English as the site default; retain other
  language support for later use, without presenting the Chinese UI for now.
- Owner feedback on 2026-09-06: keep the original mobile globe, search, and add
  controls on one visual center line, with hit targets aligned to the rendered
  graphics. Align footer labels and the sound icon while preserving the original
  visual assets. Default-language public URLs must be clean (`/` and
  `/memory/:id`), without a redundant `?ln=en`; retain non-default language support.
- Owner feedback on 2026-09-06: remove rectangular white focus outlines from
  public search and staged memory-entry fields; preserve their original caret
  and focus treatment. Fit the complete desktop memory card and close control
  between the header/footer without changing the original typography. Remove
  the public Language switcher, while retaining translation and language-route
  support. Keep the approved admin style and ensure its pages are consistent.
- Owner feedback on 2026-09-10: position `songqi.org` as a personal and shared
  memory keepsake, not an Alzheimer's campaign. Public intro, persistent header,
  metadata/share copy, and post-submission thanks should invite the owner and
  visitors to preserve beautiful moments they may otherwise forget, while
  retaining the original visual style and memory-galaxy interaction.
- Owner feedback on 2026-09-10: on portrait mobile only, place the globe, search,
  and add controls as a horizontal row inside the lower black footer region.
  Keep their rendered graphics aligned with their hit targets and preserve the
  desktop vertical placement.
- Owner feedback on 2026-09-10: simplify the mobile header fade indicator to the
  numeric percentage only, without its circle or `FADE FROM MEMORIES` label.
  Match its rendered height and top alignment to the `I remember,` logo while
  preserving the complete desktop indicator.
- Owner feedback on 2026-09-10: never show the persistent search/add footer
  controls during either intro screen. Capitalize the entry choices as `Tell a
  memory` and `See all memories`. On mobile, balance the opening copy across
  natural lines and keep `I remember` together rather than splitting the phrase.
- Owner feedback on 2026-09-11: the admin should feel visually consistent with
  the public home page, and all admin settings tabs should share a simpler,
  consistent presentation. Evaluate mobile workflows as touch interactions,
  including discoverable actions, scrolling, keyboards, and complete task
  completion; desktop mouse clicks and responsive CSS checks alone do not
  establish mobile usability. The degree of visual convergence is still to be
  selected; this feedback does not approve a replacement design or change the
  public galaxy experience.
- On 2026-09-11 the owner authorized fixing the findings in
  `docs/admin-design-review-2026-09-11.md` directly. For this repair, proceed
  with the proposed visual convergence and touch improvements without another
  Figma approval or the unavailable Product Design get-context prerequisite.
  Keep the current admin information architecture and public galaxy intact;
  use neutral dark surfaces, serif page headings, restrained borders, consistent
  settings layouts, and discoverable touch actions. Validate against a local
  PostgreSQL/API and browser interactions before delivery.
- Owner instruction on 2026-09-14: keep README current with curated real-page
  screenshots and Docker Compose instructions. Optimize the public deployment
  at songqi.org for discovery by Songqi Duan and 段松岐. Keep owner identity,
  site description, and canonical origin editable in Settings > Site for other
  self-hosters. Preserve the public visual experience; ship server-rendered SEO
  metadata and public-only crawl discovery. README screenshots are intentional
  documentation assets, distinct from disposable QA artifacts.

- Owner feedback on 2026-10-13: center complete upload error messages, including
  the icon, and wrap them on narrow screens. Support high-resolution camera
  photos such as 7840 x 5184 within explicit byte/pixel limits. Preserve the
  complete photo in opened memories rather than destructively cropping it to
  a square; keep the existing galaxy appearance and staged submission flow.

- Owner feedback on 2026-10-13: opened memory cards must adapt their photo area
  and overall dimensions to the photo's natural aspect ratio instead of padding
  photos into squares. Preserve the established visual style and click-to-enlarge
  behavior, without a visible View full photo label or tooltip.

- Latest owner decision on 2026-10-13 supersedes aspect-ratio-adaptive cards:
  use a square crop chosen during upload for the memory card; clicking opens
  the complete photo. Support drag and zoom in composition, and up to 10 photos
  per memory with independent crops and gallery navigation. Keep the existing
  archive style and omit visible View full photo instructions.

- Owner request on 2026-10-13: opened memories support animated random-memory
  navigation while retaining the galaxy style. Use vertical swipes for memories
  and horizontal swipes for photos within a memory. Count actual memory opens
  (not photo changes, prefetches, or server-rendered metadata reads), and expose
  per-memory view totals and sorting in the admin.

- Owner feedback on 2026-10-13: keep the photo composition viewport and its
  controls circular in the original archive style. Incidental background clicks
  during upload, composition, or writing must not close the Add a memory flow.
  Preserve GIF animation through composition, cropped cards, and full-photo
  viewing. Replace the Another memory text action with matching circular arrows
  on both sides of the opened card, and avoid an automatic white focus ring on
  the full-photo close control while retaining keyboard focus feedback.

- Owner feedback on 2026-10-15: use `Songqi Duan | 段松岐` consistently as the
  songqi.org site name and homepage search title. Do not append the owner names
  again to the homepage title or prefix the description with them. Use a poetic
  description about keeping moments that may one day be forgotten. Preserve
  editable Site settings and the existing public visual experience.

- Owner request on 2026-10-15: deploy the upload/GIF/navigation and SEO repairs
  while preserving production data and enabled Umami settings. New memory
  links should be short and nonsequential; allow admins to customize IDs and
  preserve previously shared links when IDs change. Keep map ownership and
  view totals attached to the same memory.
- Owner decision on 2026-10-15: show a visual proposal for the next admin/login
  redesign before implementation. The layout plan in
  `docs/admin-layout-plan-2026-10-15.md` is not yet approved. Keep the current
  admin layout for the functional short-link release.

- Owner feedback on 2026-10-15: show six centered photo thumbnails per row in
  composition (retain the ten-photo limit), support drag reordering on desktop
  and touch, align the circular preview with desktop Back/Confirm controls,
  and keep the zoom bar visually small. Hide the header description and fade
  indicator while adding a memory; place its cancel button at the same upper
  right screen position as the full-photo close button. Provide a working
  favicon. Short/custom and original memory IDs must work together in discovery,
  random navigation, view counting, and crawl listings.

- Latest owner feedback on 2026-10-15: cap new public submissions at six photos,
  preserving full access to existing larger albums. Thumbnails must be true
  circles. Keep a single add button after the last thumbnail (alone when empty,
  hidden at six); show removal at each thumbnail's upper right on hover/focus
  and persistently on touch. Remove the composition counter and reset action.
  Use a crisp monochrome favicon that echoes the site's serif and galaxy style.

- Owner feedback on 2026-10-15: narrow-screen search text and its icon must
  share a centerline. Keep the visible footer globe/navigation usable during
  search. Support real touch gestures and switching between mouse and touch;
  viewport resizing alone does not establish touch compatibility.

- Owner feedback on 2026-10-15: vertically center the upper-right Add a memory
  close button with the rendered I remember logo. Keep the full-photo close
  control at the same position, including responsive logo scaling.

- Owner feedback on 2026-10-15: provide touch gesture guidance in the same thin-line
  icon style as the mouse tutorial, including tablets and hybrid input switching.
  Managed footer pages such as About and long memories need a unified, uncluttered
  reading surface without placeholder image columns or overlapping memory cards.
- Owner request on 2026-10-15: implement video upload and playback alongside photos
  in this release, preserving the galaxy and staged anonymous submission flow.

- Owner decision on 2026-10-17 supersedes the shared site-name/title setting:
  use `I remember,` as the preferred search site name, keep the homepage title
  `Songqi Duan | 段松岐` and description `A quiet place for the moments we might
  one day forget.` Separate editable site name from homepage title. Exclude
  homepage memory content from search snippets without blocking its links or
  memory-detail indexing; preserve the public visual experience.

- Owner feedback on 2026-10-17: sharing on public memory cards is optional and
  disabled by default, controlled in Site settings. Keep outer memory navigation,
  reveal photo arrows only on image hover or keyboard focus, and replace numeric
  photo counts with small interactive dots. Show publication date and an optional
  manually entered location as quiet metadata below the author; omit missing
  locations. Preserve the galaxy, typography, card layout, and touch swipes.

- Owner refinement on 2026-10-17: memory-card dates and locations need a more
  intentional hierarchy. Use a fine divider and compact labelled columns below
  the author, consistent with the existing serif card. Left/right memory buttons
  must animate horizontally in their indicated direction; preserve vertical
  memory swipes and horizontal photo swipes with motion matching each gesture.

- Latest owner decision on 2026-10-17: do not display publication date or location
  on public memory cards or their admin preview for now. Preserve saved data.
  Retain the simplified gallery controls and horizontal arrow-button transitions,
  and deploy the current release to songqi.org.

- Owner feedback on 2026-10-17: on phones, hide the footer globe/search/add
  controls while a memory is open and restore them on close. Use the recovered
  space for the photo and scrollable text, with memory navigation clear of the
  content. Preserve desktop appearance. Galaxy pinch zoom must remain stable
  through pauses, reversals, and lifting either finger; never leave an empty sky.

- Owner feedback on 2026-10-18: default video uploads to 500 MB and ten minutes
  for both public and admin workflows, including server validation and conversion.
  Match the initial wide-screen search caret to the search placeholder. Long text
  uses an inline `Read more` directly after an ellipsis, with comparable excerpt
  density across languages. Unify expanded memory and managed-page reading with
  the archive's black surfaces, serif typography and circular close controls;
  avoid repeating generated excerpt titles above the complete text.

- Owner feedback on 2026-10-18: show real photo/video upload progress. Latest
  refinement: illuminate progress around the existing particle circle, with the
  percentage and stage inside it; do not add a separate rectangular status box
  or linear bar. Preserve the circle's original texture and motion. Distinguish
  network upload from actual server transcoding and finishing; return to the
  composition view when uploads finish, including appended files.

- Owner request on 2026-10-18: keep README and CHANGELOG aligned with shipped
  features and simplify unused code, dependencies and build paths while preserving
  all current public/admin functionality, interactions and visual behavior.

- Owner feedback on 2026-10-18: soften the upload ring's progress boundary.
  Feather both ends of the illuminated arc into the original particles, including
  the twelve-o'clock seam, instead of using a sharp radial cutoff.

- Owner feedback on 2026-10-18: modernize opened-video playback with quiet,
  thin-line controls that fit the existing dark archive style. Remove circles
  from the inner photo-navigation arrows and match their visual centerline to
  the outer memory arrows on desktop. Make gallery dots adapt between black and
  white to the brightness of the image behind them, preserving gallery gestures.

- Owner request on 2026-10-19: support MP3 and other audio attachments in public
  and admin memories, with music-reactive visuals that fit the established galaxy,
  monochrome particle texture, circular motifs and restrained playback controls.

- Owner feedback on 2026-10-19: audio must play inline within its memory card,
  keeping the story visible; do not open a fullscreen audio gallery. Keep the
  visualizer and playback controls inside the cover and remove the oversized
  separate listening presentation. Direct `/memory/:id` links must skip the
  introduction and display the requested memory as soon as its assets are ready.

- Owner feedback on 2026-10-19: remove the audio particle ring. Use a horizontal
  cosmic-particle waveform that vibrates with the music, keeping inline playback
  and quiet transport controls below the particles.

- Owner feedback on 2026-10-19: the horizontal particle-waveform revision was
  also rejected visually. Do not treat that proposal as an approved design;
  retain inline audio and the existing galaxy while refining the visual effect.

- Owner-selected audio direction on 2026-10-19: stardust gently gathers and
  disperses with the music, with no fixed waveform silhouette. This supersedes
  the earlier ring and horizontal waveform directions. Keep playback inline;
  selection of this direction does not establish approval of the final polish.

- Owner feedback on 2026-10-19: make cross-memory navigation an admin Site
  setting, disabled by default so visitors discover memories through the galaxy.
  When disabled, hide outer memory arrows and disable cross-memory swipe and
  keyboard shortcuts; retain photo navigation within each memory and view counts.

- Owner feedback on 2026-10-19: touchscreen galaxy memories should open with a
  normal light tap, without requiring a long press or prior hover. Keep dragging
  and pinch zoom distinct from memory selection and preserve desktop behavior.

- Owner request on 2026-10-20: memory body text has no fixed word or character
  limit in public submissions or admin editing. Preserve complete long-form
  content and paragraphs; card excerpts still use Read more. Transport capacity
  protection must reject oversized requests explicitly, never silently truncate.

- Owner decision on 2026-10-20: search engines may index the website homepage
  and its configured identity only. Uploaded photos/media and individual memories
  must not appear in search results. This supersedes earlier memory-detail indexing
  and sitemap discovery decisions. Apply noindex to media responses and memory
  pages, noimageindex to public pages, and keep only the homepage in the sitemap.
  Preserve normal visitor access and the galaxy experience.

- Owner request on 2026-10-25: preserve Apple Live Photos as one attachment,
  including their recorded sound. Opening a memory plays the Live Photo once
  with sound, then returns to its actual key picture. If browser autoplay is
  blocked, expose an explicit play action. Downloads must remain a valid photo
  and MOV pair for Apple Photos import. Strip location, capture dates, device
  information and other source metadata from both components; generate fresh
  pairing identifiers and retain only required playback/pairing information.
  Never retain unsanitized Live Photo source files after processing.

- Owner feedback on 2026-10-25: the admin's layout, operation flow, media
  previews, attachment management and Page authoring do not yet feel usable.
  Audit them through actual browser operation and fix the observed problems.
  Prioritize a coherent writing/publishing hierarchy, working photo/audio/video
  previews, reusable media with clear ownership, and complete Page creation,
  editing and save flows. Keep the established public galaxy unchanged.

- Owner instruction on 2026-10-29: fix all seven findings from the current
  project review. Give managed Pages one authoritative editor; support Unlisted
  direct links without discovery; retain independent media records and usage
  tracking; allow Page media uploads and simpler publication/navigation; bring
  mobile publication controls closer to writing and collapse advanced fields;
  add quiet search-result feedback within the existing galaxy; replace repeated
  full-collection loading with bounded queries and pagination. This authorizes
  these focused workflow/layout repairs in the current visual style.

- Owner feedback on 2026-10-29: remove the persistent Live Photo instructions
  from the public upload circle; retain Live Photo upload support. Galaxy
  discovery should balance exploration with findability, and decorative bright
  particles should not be confused with clickable memories. A specific new
  distribution or guidance design has not yet been selected.

- Latest owner feedback on 2026-10-29: the dispersed-memory, halo and camera-guide
  prototype does not match the intended appearance and is not approved for
  production. Keep it only on `codex/galaxy-discovery-prototype`; preserve the
  existing public galaxy on the main line. For this release, publish only the
  removal of the persistent Live Photo upload instructions (`2e1b363`), retaining
  Live Photo functionality. Do not ship the prototype or other pending changes.

- Owner instruction on 2026-11-04: repair the nine findings from the current
  review and close the test coverage gaps, preserving the existing galaxy
  visuals and interactions. Validate the complete local release before delivery.

- On 2026-11-18, the owner requested that the review fixes preserve the current
  galaxy appearance and interactions and receive a complete local test run.

- On 2026-11-19, the owner selected `duan@songqi.org` as the current public
  contact for submission corrections and removals on `songqi.org`. Keep it
  editable in Settings → Site.

- On 2026-11-19, the owner selected the supplied gold-and-white eyes on a black
  background as the site favicon for browser tabs and search results. Use the
  artwork with the lower-right watermark removed.

- On 2026-11-19 the owner approved the November admin design study for the
  Page editor, Navigation and Settings. Use its shared toolbar, quiet grouped
  controls and writing surface. Autosave private drafts, publish explicitly,
  and use Save changes for live content and settings. Validate desktop and
  mobile touch workflows locally and preserve the public galaxy.

- On 2026-11-19 the owner extended the approved November admin design to
  the Memory editor and Attachments. Use the same distinction between
  saving a private draft, publishing it, and saving changes to a published
  memory. Make upload, preview and reuse accessible on desktop and touch.

- On 2026-12-01 the owner requested consistent Back and Confirm positions
  across mobile submission steps, a compact, touch-friendly consent row, and
  preservation of the writing draft when going back to adjust media.

- On 2026-12-01 the owner requested that unfinished public submissions survive
  refreshing or closing the browser. Clear the saved draft after confirmed
  publication or explicit abandonment.

- Owner feedback on 2026-12-01: keep the gold-and-white eyes recognizable in
  browser tabs, with smooth curves and a dark tile with transparent rounded corners.


- On 2026-12-08 the owner requested an editable original memory date. Use the
  old blog’s calendar date when importing or matching a log entry. Keep it
  separate from system timestamps, leave unknown dates blank, and show it in
  the admin. Imported logs must start as unpublished drafts.

- On 2026-12-12 the owner requested the findings of the December UI review
  be fixed together for desktop and mobile touch. Extend the approved editorial
  controls to the dashboard and content lists, prioritize writing and visibility,
  preserve list context, and keep the public galaxy and submission sequence.

- On 2026-12-12 the owner requested a Codex-inspired sidebar, a dashboard
  that visualizes data instead of listing entries, and a more useful media
  library tailored to a personal memory archive. Review the new visual
  direction before implementing the broad admin redesign.

- On 2026-12-12 the owner approved the December admin designs in
  `docs/admin-design-study-2026-12/` for implementation across desktop
  and phone. Use the approved frames with real archive and media data.
  Retain the public galaxy, private drafts and explicit publishing.

- On 2026-12-14 the owner requested built-in admin traffic analytics for
  browser visits and AI agents, including source, IP address, country,
  region, device and browser. Keep requests visible even without client-side
  JavaScript and distinguish inferred client types from verified identities.

- Owner clarification on 2026-12-14: keep traffic records indefinitely by
  default. Allow the owner to trace which memories were requested or opened
  and when, by source or IP, including browsing within the galaxy.

- Owner feedback on 2026-12-14: make Traffic session-first, with a clear
  chronological path from the homepage into memories and back, navigation
  actions and visible time per page. Show analytics timestamps in Los Angeles
  time, including daylight saving transitions. Keep the raw request log available.

- On 2026-12-14 the owner requested that the inline music visualization
  match the site's galaxy and respond to the actual music. Keep the story
  readable during playback. The new motion study awaits visual review.

- On 2026-12-15 the owner requested a stable public viewport during vertical
  scrolling on the homepage, in the galaxy and with a memory open. Preserve
  mouse movement, wheel and double-click zoom, photo browsing and scrolling
  within long content.

- On 2026-12-15 the owner requested a stable admin shell at scroll boundaries,
  preserving normal list and editor scrolling. Align the account menu to its
  trigger, make Dashboard actions recognizable, compact Traffic without losing
  detail and unify the Memory editor's Media and Publishing sections.
- On first publication, use the publication day for a missing Memory date.
  Keep explicitly chosen dates and leave existing records untouched. Allow the
  owner to frame each card photo independently and preserve full originals.
