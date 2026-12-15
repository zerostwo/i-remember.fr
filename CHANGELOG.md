# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Adjust square photo framing per memory in the admin, with touch, mouse and
  keyboard controls. Keep full photos and other uses of the same file intact.
- Default an undated memory to the site's local calendar day on first publication.

- Play music inside a memory with a tilted star field that responds to bass
  accents, midrange and treble. New audio covers use the same star positions.

- Expand a Traffic session to follow pages, memory opens, returns and time
  visible per step. Search by memory title and review events in Los Angeles time.

- Inspect origin traffic by IP, client, source and location in the admin.
  Separate AI requests, page loads and reported memory opens. Review all activity from a source
  or IP. Records include full IPs and have no automatic expiry. Review proxy and privacy settings before deploying.

- Explore the archive by original year, year added and publication visibility.
  Open matching records, visitor submissions or frequently opened memories
  directly from the dashboard. Edit missing original dates in the list.
- Pin filtered views, reopen recent work and search memories, pages, media
  and actions from a collapsible sidebar. Restore filters and scroll position
  when returning from an editor.
- Search files by their name or the titles that use them. Preview Live Photos,
  audio and video in place, select files across pages in gallery order and
  retry failed uploads individually. Browse with small derived thumbnails.
- Check desktop and phone cards, read the full text and confirm visibility
  before publishing. Only offer share links for accessible memories.
- Reorder footer links by dragging or using buttons, inspect page links,
  filter files by use and type together, and preview the homepage search title.
- Resume an unfinished public submission in the same browser, including its
  writing, consent choice, uploaded attachments and crop positions.

### Fixed

- Keep the public galaxy and admin sidebar steady at vertical scroll boundaries
  while preserving normal scrolling, zoom and gallery controls.
- Align the account menu, label Dashboard shortcuts and tighten the Traffic
  and Memory editor layouts on desktop and mobile.

- Keep the galaxy and direct memory links usable with WebP covers and missing
  images. Hide previous search feedback during submission and clarify upload
  limits without changing the submission steps.
- Preserve newer Page edits across concurrent sessions and keep managed footer
  links tappable beside the globe on portrait phones.
- Keep private location labels and coordinates out of public responses and embedded
  memory data. Load card excerpts for discovery and full text when a memory opens.
- Page large searches in batches of up to 200 selectable stars. Hide submission
  controls when contributions are closed, including on the intro screen.
- Resolve old public IDs in the owner editor. Serve shared localized submission
  terms with the configured owner and optional public contact.
- Serve static files without a first-owner database check and update Prisma and
  its transitive dependencies.


- Enforce closed anonymous uploads while retaining authenticated owner uploads;
  remove persistent image buffers so deleted previews disappear immediately.
- Revoke previous sessions after a password change and validate saved timezones.
- Initialize search photo particles and consume search pages beyond 200 results;
  discard stale footer navigation responses without changing the galaxy styling.
- Hide all navigation entries for a Page when requested; fetch Page list summaries
  in bounded queries and load full Markdown only for editing or export.
- Include disposable PostgreSQL and complete media regression checks in the default
  test command and CI, covering the review's missed edge cases.

- Remove the persistent Live Photo instructions from the public upload circle
  while retaining Live Photo upload and playback support.

- Give managed Pages one authoritative editor: opening a Page mirror from Memories
  redirects to Pages, and direct mirror mutations return a conflict.
- Allow published Unlisted memories through direct/current/previous links and view
  counting while excluding them from public search, galaxy, and random selection.
- Keep independent media records and Memory/Page references. Detaching keeps a file
  reusable; guarded deletion refuses referenced files and removes unused media
  families together. Inventory completed historical files from Attachments.
- Upload media directly in Page writing and add/remove the footer link with the
  page save. Draft/archived Pages stay hidden from public navigation.
- Put publication state and visibility above writing on phones, collapse advanced
  fields/previews, and size the body editor to its content.
- Show search progress, result counts, failures and a direct result link without
  replacing the galaxy. Ignore outdated search responses and attach the request
  adapter to the bundled jQuery instance on production and slow initial loads.
  Route button and Enter submissions through that same request/feedback flow.
- Query memories/media in bounded pages and search on the server. A PostgreSQL
  generated search document preserves accent, Unicode and separator normalization;
  full-content editor fetches and complete backup exports remain explicit.

- Resolve full-photo previews and Live Photo playback/downloads for existing
  public uploads in the admin library while retaining their card crops.
- Make admin media usable with image/video/audio previews, ownership-aware
  attachment removal, explicit upload destinations and progress, reusable media,
  cover ordering, and preserved filenames.
- Give Pages a dedicated draft editor, Markdown preview and media insertion;
  preserve unsaved work across admin navigation. Save Page content, its public
  memory and renamed footer targets atomically, without duplicate creation on
  failed edits. Clear optional summaries correctly.
- Put writing before publishing settings, open memories/pages directly from
  lists and search, and replace the placeholder backup metric with real counts.

- Version the production media module by its content so CDN caches cannot mix
  old media factories with new memory-gallery code after an upgrade.

- Recognize Apple's Live Photo pairing tag with Debian's ExifTool naming, and
  verify pairing, audio and privacy inside the release image before publishing.

- Wait for shared media modules before direct-memory initialization, and preserve
  playback promise failures so blocked autoplay can offer a working play action.

- Limit search indexing to the homepage: exclude memories and uploaded media with
  noindex headers, prevent public-page image indexing, remove memory sitemap
  entries and stop promoting uploaded photos or stories in SEO metadata.

- Homepage natural intro completion and fast-forward share one initialization
  guard; repeated calls no longer duplicate particle shaders or crop controls.

- Touchscreen galaxy selection resolves the memory at the tap position immediately,
  without requiring a prior hover; drags and pinches cannot turn into accidental opens.

### Changed

- Use the shared publishing toolbar in the Memory editor. Drafts save
  automatically, publishing requires confirmation, and live edits take
  effect on **Save changes**.
- Preview files in Attachments or while writing. An existing file can be
  attached to another memory or used to start a new one.
- Give the Page editor, Navigation and Settings a shared action toolbar. Private
  Page drafts save automatically. Publishing and archiving require confirmation,
  and live edits take effect on Save changes.
- Memory and managed-page bodies no longer have fixed character limits or silent
  truncation. Public submissions preserve paragraphs; content requests have a
  separate configurable 16 MiB transport budget.

- Audio plays inline inside the memory cover with a soft, music-reactive stardust field and
  compact transport controls below it, keeping the story visible.
- Direct memory links skip the homepage introduction and artificial startup delay.

### Added

- Apple Live Photo uploads as one HEIC/JPEG + MOV pair or `.livp`/ZIP, in public
  submissions and admin editing. Inline playback keeps recorded sound, plays once
  on opening and returns to the key picture; replay and Apple Photos pair downloads
  are available on the card. Blocked autoplay exposes an explicit play action.
- Rebuild Live Photo photo/video metadata with fresh pairing identifiers and key
  time tracks, removing location, capture dates, camera details and sensor data.
  New ordinary public/admin image uploads also strip embedded metadata, including
  the public crop source. Existing uploaded files are unchanged.

- Site setting for cross-memory arrows, swipes and keyboard shortcuts, disabled
  by default to encourage galaxy exploration; in-memory photo navigation remains available.

- MP3/M4A/WAV/OGG/FLAC audio memories in public and admin flows, with 100 MB /
  10 minute limits, chunked upload progress, MP3 conversion, stardust covers
  and a real-frequency reactive monochrome player with reduced-motion support.

- Photo/video albums with circular crop composition, independent crops, drag/touch
  reordering, animated GIFs, complete-photo viewing, and video playback.
- MP4/MOV/WebM uploads with 500 MB / 10 minute defaults, configurable limits,
  H.264/AAC conversion and posters; FFmpeg/ffprobe in the single Docker image.
- Chunked video transfers, asynchronous conversion status, expiry and cleanup;
  actual transfer and conversion progress in public and admin upload flows.
- Clockwise upload progress in the existing particle circle, with percentage
  and stage text inside the circle, including uploads added during composition.
- Short random public IDs, editable IDs with redirects preserving earlier links,
  optional sharing controls, and separate editable site name/homepage title.
- Touch/tablet/hybrid gesture guidance and animated random-memory navigation.

- Added editable search descriptions and owner names, server-rendered public
  metadata and structured data, public-only sitemaps, and crawler directives.
- Replaced the outdated README with current feature/deployment documentation,
  real-page screenshots, and a domain/search-engine launch guide.

- Added an installable standalone web app manifest, iPhone home-screen icons,
  theme/status-bar metadata, and automated mobile UX guardrails.
- Added the approved Figma V2 admin experience with responsive navigation,
  a keyboard-accessible Spotlight search, first-run setup, login, Dashboard,
  content management, and Site, Account, Security, and Backup settings.
- Added saveable site title, canonical URL, and timezone settings across the
  admin UI, shared contracts, API defaults, and one-image deployment config.
- Added a four-phase `songqi.org` launch plan covering clean-room debranding,
  the approved-admin design gate, workspace consolidation, and production
  cutover verification.
- Added persistent Memory view counts and one-level grouped Footer Menu items.
- Added an atomic PostgreSQL first-administrator claim, global setup
  throttling, and admin setup UI.
- Added database-aware public readiness, request-size/origin safeguards, trusted
  proxy peer handling, and per-client authentication/submission limits.
- Added checksum-verified PostgreSQL/assets/auth-secret backup and empty-volume
  restore commands plus fresh-volume, restart, backup, and restore smoke tests.

### Changed

- Restored touch activation of the memory close button while keeping photo taps
  and text scrolling native; suppress duplicated compatibility mouse events.

- Replaced browser video chrome with thin-line playback, seek, volume and full-screen
  controls that fade during playback and support keyboard and touch input.
- Removed inner gallery-arrow circles, aligned their SVG chevrons with outer memory
  arrows on desktop, and adapted arrows/dots to local image brightness.

- Softened both ends of the particle upload-progress arc, including its circular
  seam and indeterminate processing animation, while preserving the original motion.

- New public albums accept six photos/videos combined; older larger albums remain
  readable. Gallery dots replace numeric counts, and photo arrows appear on
  hover/focus. Public date/location display is hidden while saved data is retained.
- Long memories and managed pages share inline Read more excerpts and a consistent
  dark reading overlay without duplicated automatically generated headings.
- Homepage memory excerpts no longer populate search snippets; memory-detail
  indexing and discovery links remain available.
- Consolidated build/test orchestration, retained one Dockerfile, cached dependency
  installation separately from source edits, and narrowed runtime package copies.
- Refreshed README, screenshots, architecture and migration documentation; marked
  the superseded July launch plan as historical.

- Updated sharp and pinned repaired fast-uri, Prisma deepmerge-ts, and mysql2
  dependencies so the release passes the high-severity advisory gate.

- Raised mobile form, button, navigation, and modal typography and touch targets
  to iOS-friendly 16 px and 44 px minimums, lazy-loaded admin attachment
  thumbnails, and reduced the bundled ambient audio transfer size.
- Removed the installation-token requirement from first-owner setup and lowered
  the administrator password minimum to eight characters.
- Moved all admin implementation and v1 adapter sources into the
  `apps/admin` package boundary, and removed hidden Comments, Theme, and
  standalone Backup destinations from the launch navigation.
- Reduced the production image by installing only runtime dependencies after
  the monorepo build instead of copying the full development dependency tree.
- Pinned the production Node and PostgreSQL runtimes, bound Compose to loopback,
  required immutable release tags, and made pull requests exercise the complete
  one-image container lifecycle before merge.
- Made anonymous submission and Umami tracking opt-in on fresh installations,
  and removed the legacy FRM footer seed from new databases.
- Moved Memory editing to `/admin/memory/editor`, made long-form expansion
  automatic, and split Settings into Site, Account, and Security tabs.
- Made published Pages create and maintain their linked long-form Memory.

### Fixed

- Removed the remaining unused dataset AJAX interception after deployment checks
  caught a dangling reference affecting public search. Added live-network adapter
  regression checks for search, autocomplete and related counts.

- Fixed wide-screen empty-search caret sizing, balanced Chinese/English excerpt
  lengths, decoded escaped entities, and kept Read more visible after truncation.
- Centered complete upload errors with narrow-screen wrapping; prevented incidental
  background clicks from dismissing submission and retained full-resolution media.
- Stabilized touch pinch zoom through pauses, reversals and finger lifts; hid phone
  footer controls while a memory is open and restored them on close.
- Aligned Add a memory/full-photo close controls with the responsive logo and
  preserved actual-open view counting through gallery and random navigation.

- Fixed duplicate touch/mouse map movement on phones, overlapping mobile search
  and tutorial controls, and Chinese IME composition leaving raw pinyin
  characters in public contenteditable fields.
- Increased the admin Settings tab hit areas to the 44 px mobile touch minimum.
- Restored a visible Save icon for the mobile Settings top-bar action.
- Fixed iOS Safari input zoom, safe-area overlap, virtual-keyboard occlusion,
  modal scroll/focus handling, and unintended horizontal overflow across the
  public and admin experiences.
- Kept every real public Memory visible in the home galaxy and search when the
  UI display language changes, instead of treating language as a content filter.
- Assigned stable internal legacy IDs from each Memory public ID so direct
  Memory routes cannot collide with a different home-galaxy entry.
- Removed Untitled placeholder memories from the public galaxy and replaced the
  static fade value with recent published-memory activity.
- Restricted public Memory detail routes to language-free `/memory/:id`, fixed
  admin editor deep links, and made runtime Settings drive both public and admin
  behavior without stale compatibility fallbacks.
- Sanitized and rebuilt forwarding headers at the one-image boundary so trusted
  reverse proxies can preserve visitor-specific limits without accepting spoofed
  forwarding chains.
- Made type checking generate Prisma Client first so clean CI installations do
  not race database generation against package type checks.
- Moved 2FA password confirmation into the Security workflow and made all
  archive footer controls managed menu records.

### Removed

- Unused split-container Dockerfiles, duplicate admin HTML entry, unused React
  iframe galaxy wrapper and session-storage data override, obsolete app icons,
  and a duplicate API test wrapper.
- The shadcn generator CLI and 231 lockfile package entries; retained the used
  state variants locally with their upstream MIT license. Existing UI primitives,
  active galaxy assets, media tooling and PostgreSQL migration history remain.

## [0.1.5] - 2026-07-10

### Fixed

- Fixed public memory picture upload previews by keeping `/uploads/tmp/*` on
  the public upload handler instead of proxying those temporary images to the
  v1 asset API.

## [0.1.4] - 2026-07-10

### Added

- Added persistent single-image runtime logs under
  `/var/opt/i-remember.fr/logs/` for startup, app/API/web requests, and
  PostgreSQL.

### Fixed

- Fixed fresh one-image deployments so `/` redirects to `/admin/setup` while no
  admin user exists.
- Fixed admin Memory saves and attachment uploads by omitting immutable public
  memory IDs from v1 patch requests.
- Fixed admin error messages so backend validation details are shown instead of
  generic `Request failed: 400` text.
- Added structured v1 API and web proxy request logs so failed admin operations
  can be diagnosed from container logs and persisted log files.

## [0.1.3] - 2026-07-09

### Added

- Added official one-image, one-volume Docker deployment for
  `zerostwo/i-remember.fr` with an internal PostgreSQL runtime.
- Added durable admin Page metadata editing and v1 page metadata sync.
- Added local v1 asset serving from the API service and web/admin proxying for
  non-legacy upload URLs.

### Fixed

- Fixed Docker/local deployments where v1 upload URLs could point to files in
  the API asset volume that no HTTP service was serving.

## [0.1.2] - 2026-07-08

### Fixed

- Moved the Credits side-panel close control into the same top-left panel chrome
  used by Terms.

## [0.1.1] - 2026-07-08

### Added

- Seeded the managed footer menu with Donate, Terms, Credits, and Language on
  fresh self-hosted deployments.
- Added structured server logs for public requests, submissions, uploads, and
  searches.

### Changed

- Made anonymous public submissions searchable immediately by default.

### Fixed

- Fixed public language switching so it preserves the current route and updates
  UI text in-session.
- Improved desktop side panels and mobile header, search, footer, and touch
  affordances.

## [0.1.0] - 2026-07-08

### Added

- Added an explicit app version, `/version` endpoint, and release notes.
- Aligned the container defaults with the public install command: port `7890`,
  data directory `/var/opt/i-remember.fr`, and DockerHub image
  `zerostwo/i-remember.fr`.
- Added GitHub Actions publishing to DockerHub on `main` pushes and `v*` tags.
