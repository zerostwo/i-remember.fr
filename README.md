# Songqi — a home for memories

A self-hosted personal archive for stories, photos, Live Photos, video and audio. Visitors explore a three-dimensional galaxy, search for a memory, or read a story by its permanent link. The owner can also invite anonymous submissions. [Visit Songqi Duan’s archive · 段松岐](https://songqi.org)

![The memory galaxy with search and submission controls](docs/images/galaxy.webp)

Unfinished public submissions resume in the same browser after a refresh or a
return visit. The browser saves the text, contact fields, consent choice and
composition of completed uploads. Publishing successfully or confirming
that you want to discard it clears the draft.

## Manage your archive

The dashboard groups memories by their original date or by when you added
them. Choose a year or a visibility group to see its entries. **Missing dates**
opens memories you can date without changing their publication status. Lifetime
opens include repeat views. The dashboard excludes archived and rejected entries
and the public copies of managed pages.

![The dashboard with yearly activity, visibility and media counts](docs/images/admin.webp)

Pin a filtered view for later or reopen a recent draft from the sidebar.
**Command-K** or **Control-K** searches memories, pages, files and actions.
Drafts save automatically. Use **Publish** to make a draft live and **Save
changes** to update a published entry.

**Memory date** is private. Choose the original day, or leave a draft undated
to use the day of first publication in the site's configured time zone.
Editing an older published memory leaves a missing date blank.

### Inspect traffic

**Traffic → Sessions** shows visits in Los Angeles time. Expand a session to
see the entry source, each page or memory, how the visitor got there, and
how long the tab was visible on that page. Search by title or path to find
the full journey. A dash means the duration is unknown.

**Requests** keeps the original server log, including AI clients that never
execute JavaScript. Browser labels and IP addresses cannot identify a person.
Memory opens are separate events and should not be added to page loads.

Choose **All time** or expand a row to see all activity from that source or IP.
The server keeps the full log, including IPs, indefinitely. Review the
[proxy, location and retention settings](docs/deployment.md#traffic-analytics)
before enabling public access. Umami remains independent.

### Reuse media

Search by filename or by the title of a memory or page. Open a file to preview
it and see where it is used. Follow a reference to edit the story, then return
to the same file. Select files in gallery order when adding them to a memory.
The first item is the cover. Removing a file from a gallery keeps it in the
library. Only unused managed files can be permanently deleted.

In the Memory editor, choose **Crop photo** under Media. Drag the photo or
use the arrow keys, adjust the zoom, then choose **Apply crop**. Drafts save
automatically. For a published memory, choose **Save changes**. Each card has
its own framing. Opening a photo still shows the complete image.

![The media library with a photo used in a memory and a page](docs/images/media-library.webp)

### Publish a page

Choose **Pages → New page** to write in Markdown. Turn on **Show in footer**
and confirm **Publish**. Use **Navigation** to change labels, ordering and
groups. Archiving a page withdraws it from public view.

![The Page editor with writing and publishing controls](docs/images/admin-workspace.jpg)

## Self-host with Docker Compose

The Linux amd64 image runs the web app, private API and PostgreSQL 15. One persistent volume holds the database, uploads and generated authentication secret.

1. Clone the repository and prepare the environment file.

   ```sh
   git clone https://github.com/zerostwo/i-remember.fr.git
   cd i-remember.fr
   cp .env.example .env
   ```

2. Set `TAG` in `.env` to a published immutable `sha-…` tag. Set `I_REMEMBER_CANONICAL_URL` to your domain. [Published image tags](https://hub.docker.com/r/zerostwo/i-remember.fr/tags)

3. Start the app and check readiness.

   ```sh
   docker compose config --quiet
   docker compose pull app
   docker compose up -d --no-build app
   curl --fail http://127.0.0.1:7892/readyz
   ```

4. Create the owner account before exposing the site through HTTPS. In **Settings → Site**, set your public identity, contact and submission preferences. [Local owner setup](http://127.0.0.1:7892/admin/setup)

Keep the data volume across updates and back it up before each release. [Production deployment, backup and restore](docs/deployment.md)

## Develop locally

Use Node.js 22, pnpm 10.17.1 and a local PostgreSQL database. Set `DATABASE_URL`, a local `AUTH_SECRET`, and `API_TRUST_PROXY=true` for the supplied loopback web proxy.

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev
```

Run `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm test` before release. The full suite uses PostgreSQL tools, FFmpeg, ExifTool and libheif. [Build and verification workflow](.github/workflows/docker.yml)

## Further reading

- [Media formats, upload limits and Apple Photos import](docs/media.md)
- [Architecture](docs/architecture.md) · [HTTP API](apps/api/README.md)
- [Homepage discovery and memory privacy](docs/seo.md) · [Changelog](CHANGELOG.md)
- [License and third-party asset rights](LICENSE)
