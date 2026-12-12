# Admin design review · December 12, 2026

[View the frames](index.html) · [Editable design](songqi-admin.fig)

The owner approved these frames for implementation on December 12, 2026. The frames use sample values, titles and photos. They contain no exports of private memories. The frame viewer switches between static designs. For screenshots of the working admin, see the [project README](../../README.md#manage-your-archive).

## Three ways through the archive

1. **Resume a draft.** Open a recent memory in the sidebar or search by title with Command-K or Control-K. The palette groups memories, pages, media and destinations. Arrow keys change the selection, Enter opens it, and Escape returns focus. Typing a new query cancels the previous one. Keep the collapsed sidebar preference, icon labels and tooltips. Keep settings, the public site and account actions at the bottom. The avatar opens a menu with a separate Sign out action.
2. **Restore an original date.** Open a year, a status segment or Missing dates on the dashboard. Returning from the editor restores the Memories view, including filters, position and sort. Pin frequently used filters. Add date edits only the original date, with explicit save for a live memory. Never infer an unknown date from an upload or import.
3. **Find and reuse a file.** Search by filename or associated title, filter by type or usage and inspect a file in place. Open an associated story, then return to the same selection. Choose multiple assets in order and review the cover before attaching them. A page inserts images inline and links other media. A memory retains its gallery order.

## What the numbers mean

| Display        | Definition and destination                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Memories       | Active original memories only. The example has 128 published and 58 drafts. Exclude managed page mirrors, archived and rejected records.                                 |
| From visitors  | A subset of active memories identified by submission provenance. Author display names alone cannot identify the source.                                                  |
| Lifetime opens | Sum of recorded memory opens for the active set. Link to the most opened memories. The existing counters do not identify unique visitors or the day a view occurred.     |
| Memory date    | Group the original calendar dates by year, without a timezone shift. The sample has 122 published and 52 drafts with dates, plus 6 published and 6 drafts without dates. |
| Date added     | Group creation timestamps in the site timezone. Count imported entries when they entered this archive.                                                                   |
| Visibility     | Split the 128 published memories into 97 public, 21 unlisted and 10 private. Only public entries with a valid identity and content belong in discovery.                  |
| Media library  | Count each asset once. Classify Live Photos before photos and count the photo and MOV together. Show other file types when present. Unused files can belong to any type. |

Aggregate the entire eligible collection on the server. A first page of results cannot support these totals. Use the same predicates in the detail lists. Keep valid zero counts distinct from loading and errors. Offer accessible text values for charts, arrow-key navigation between years and a touch year selector with a separate action to open matching entries.

## Publishing and media behavior

- Keep draft autosave, explicit publication, and Save changes for live content. Preserve conflict detection, unsaved changes prompts and the authoritative page editor.
- Use one inspector on desktop and a single full-width detail view on phones. Keep the filename visible in details even when a related title makes the grid easier to scan. Use a file-type icon if no poster exists. Load full media only when previewing it.
- Preserve audio, video, GIF animation and paired Live Photo downloads. Only offer playback with sound if the asset has audio. Let failed uploads retry independently. Keep finished files and clearly separate uploading from server processing.
- Detaching a file only removes a reference. Allow confirmed deletion only for a managed file whose current reference count is zero, including drafts and pages. Check references again on the server at deletion.
- Keep controls reachable by keyboard and touch. On short screens, scroll the middle of the sidebar independently of the account row. Preserve selected files through filtering and pagination. Keep the action bar clear of the phone keyboard and safe area.

## Design sources

The [approved V2](https://www.figma.com/design/cFsmOQaPKot04xwNci0vyt/?node-id=18-60), the [November study](../admin-design-study-2026-11.html) and the current editorial controls informed the design. The eye mark comes from the site's existing artwork. Type uses Inter and Lora. The design file contains editable text, groups and geometry, with embedded images for photos, icons and the visibility ring. Frames are exported from a local OpenPencil readback. Native Figma import has not been verified.

[Lucide icons](https://lucide.dev/) · [License](lucide-license.txt)

Sample images from [Lorem Picsum](https://picsum.photos/) and [Unsplash](https://unsplash.com/license) stand in for the personal media. The titles and media formats are illustrative.

- [Tina Rataj](https://unsplash.com/photos/pwaaqfoMibI)
- [Andrew Ridley](https://unsplash.com/photos/Kt5hRENuotI)
- [sergee bee](https://unsplash.com/photos/bIQiMWxX_WU)
- [Karl Fredrickson](https://unsplash.com/photos/TYIzeCiZ_60)
- [Kevin Young](https://unsplash.com/photos/-icmOdYWXuQ)
- [Charlie Foster](https://unsplash.com/photos/A88emaZe7d8)
- [Nicola Perantoni](https://unsplash.com/photos/irUQaBK3ydI)
- [Tirza van Dijk](https://unsplash.com/photos/Tn4Su6l4j_s)
- [Forrest Cavale](https://unsplash.com/photos/qfmd9bu7IgA)
- [Ales Krivec](https://unsplash.com/photos/DgtRKZOOE0w)
- [Gonzalo Poblete](https://unsplash.com/photos/C1tnzdAmPE8)
- [Samuel Zeller](https://unsplash.com/photos/9RqA6tnT0gA)
