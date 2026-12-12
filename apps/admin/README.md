# Admin App

React workspace for the owner of a personal archive. See the [approved December design](../../docs/admin-design-study-2026-12/README.md).
The complete application, styles, API adapters, and adapter checks live in this
package; the root Vite build consumes `src/main.jsx` directly.

The main destinations are

- Dashboard
- Memories and the dedicated memory editor
- Pages
- Media library at `/admin/attachments`
- Navigation
- Settings with Site, Account, Security, and Backup tabs

Use Command-K or Control-K to search memories, pages, media and actions.
Pinned memory queries and the compact sidebar preference are stored in the
current browser. History entries retain filters and the return position.
The [dashboard API](../../docs/api.md) supplies full-archive counts and samples.
The original calendar date stays independent of the time zone used for
the date added.
Comments and Theme remain absent until they have end-to-end product behavior.

- Dev: `pnpm --filter @i-remember/admin dev`
- Build: `pnpm --filter @i-remember/admin build`
- Test: `pnpm --filter @i-remember/admin test`

The writing workspace separates content from publishing settings. Pages use
`/admin/pages/editor?slug=<key>` and autosave private drafts. Publishing requires confirmation.
The media library previews photos, videos, audio and Live Photos, shows where a
file is used, and removes individual memory references without deleting shared
storage. Editors can reuse media and change cover order; Page Markdown can insert
library photos or file links. Page publication and footer-key changes use a single
PostgreSQL transaction.

See `docs/admin-workspace-review-2026-10-25.md` for audit findings and validation.
Run `pnpm test:admin-workspace` with `I_REMEMBER_TEST_DATABASE_URL` pointing to a
migrated disposable test/review database for publication and shared-media checks.
