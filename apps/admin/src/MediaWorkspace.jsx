import { useEffect, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  ChevronDown,
  ChevronLeft,
  Expand,
  Images,
  LayoutGrid,
  List,
  Paperclip,
  Search,
  SlidersHorizontal,
  SquareCheck,
  SquarePen,
  X,
} from "lucide-react";
import { Button, Input } from "@i-remember/ui";
import { v1AssetIdentity } from "./v1-assets.js";
import { EditorialLayout } from "./EditorialLayout.jsx";
import { MediaGallery } from "./MediaGallery.jsx";
import { MediaInspector, MediaPreview, MediaSheet, MediaThumbnail } from "./MediaPreview.jsx";
import { UploadButton, UploadHelp, UploadQueue, useUploads } from "./MediaUploads.jsx";
import {
  assetName,
  defaults,
  galleryFromAssets,
  kinds,
  maxAttachments,
  mediaKind,
  mediaParams,
  readMediaFilters,
  sorts,
} from "./media-model.js";
import "./media.css";

export { mediaKind, assetName, MediaThumbnail };

const empty = { assets: [], total: 0, cursor: null, loading: true, error: "" };

function useMediaPage(queryMedia, filters, revision, restore) {
  const [result, setResult] = useState(empty);
  const request = useRef(null);
  async function load(cursor) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResult((current) => ({ ...current, loading: true, error: "" }));
    try {
      const rows = [];
      let payload;
      const needed = cursor ? 0 : restore.current?.count || 0;
      let after = cursor;
      do {
        payload = await queryMedia(
          {
            ...mediaParams(filters),
            limit: Math.min(200, Math.max(40, needed - rows.length)),
            ...(after ? { cursor: after } : {}),
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        rows.push(...payload.data);
        after = payload.pagination.nextCursor;
      } while (after && rows.length < needed && payload.data.length);
      setResult((current) => ({
        assets: cursor ? [...current.assets, ...rows] : rows,
        total: payload.pagination.total,
        cursor: after,
        loading: false,
        error: "",
      }));
    } catch (error) {
      if (!controller.signal.aborted) {
        setResult((current) => ({ ...current, loading: false, error: error.message }));
      }
    }
  }
  useEffect(() => {
    setResult(empty);
    const timer = setTimeout(() => load(null), filters.q.trim() ? 180 : 0);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [queryMedia, filters, revision]);
  return { ...result, more: () => load(result.cursor) };
}

function fileCount(n) {
  return n + (n === 1 ? " file" : " files");
}

function MediaSelect({ label, options, value, onChange, className = "" }) {
  return (
    <label className={"media-select " + className}>
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(options).map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}
function LayoutButtons({ list, setList }) {
  return (
    <div className="media-view" role="group" aria-label="Media layout">
      <button
        type="button"
        aria-label="Grid view"
        aria-pressed={!list}
        onClick={() => setList(false)}
      >
        <LayoutGrid size={17} />
      </button>
      <button
        type="button"
        aria-label="List view"
        aria-pressed={list}
        onClick={() => setList(true)}
      >
        <List size={19} />
      </button>
    </div>
  );
}
function MediaToolbar({
  filters,
  change,
  picker,
  upload,
  count,
  list,
  setList,
  selecting,
  toggleSelect,
  mobile,
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="media-toolbar">
      <label className="media-search">
        <Search size={17} />
        <Input
          type="search"
          aria-label="Search media"
          placeholder="Search filenames or titles"
          value={filters.q}
          maxLength={200}
          onChange={(event) => change({ q: event.target.value })}
        />
      </label>
      {mobile && (
        <button
          type="button"
          className="media-filter-button"
          aria-label="Media filters"
          aria-expanded={expanded}
          data-filtered={filters.kind !== "all" || filters.usage !== "all"}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={19} />
        </button>
      )}
      {(!mobile || expanded) && (
        <div className="media-filters">
          <MediaSelect
            label="Media type"
            options={{
              all: "All types",
              image: "Photos",
              live: "Live Photos",
              video: "Videos",
              audio: "Audio",
              file: "Files",
            }}
            value={filters.kind}
            onChange={(kind) => change({ kind })}
          />
          <MediaSelect
            label="Usage"
            options={{ all: "Any usage", used: "In use", unused: "Unused" }}
            value={filters.usage}
            onChange={(usage) => change({ usage })}
          />
          {mobile && !picker && <LayoutButtons {...{ list, setList }} />}
        </div>
      )}
      {picker ? (
        !mobile && upload
      ) : (
        <>
          {mobile && <span>{count}</span>}
          <div className="media-sort">
            {!mobile && <ArrowDownWideNarrow size={17} />}
            <MediaSelect
              label="Sort media"
              options={sorts}
              value={filters.sort}
              onChange={(sort) => change({ sort })}
            />
          </div>
          <button
            type="button"
            className="media-multiselect"
            aria-pressed={selecting}
            onClick={toggleSelect}
          >
            {!mobile && <SquareCheck size={16} />}
            {selecting ? "Cancel" : "Select"}
          </button>
          {!mobile && <LayoutButtons {...{ list, setList }} />}
        </>
      )}
    </div>
  );
}

function MediaTile({
  asset,
  inspected,
  attached,
  selecting,
  order,
  cover,
  onClick,
  onPreview,
  disabled,
}) {
  const name = assetName(asset);
  const title = asset.usageTitle || name;
  const usage = asset.usageCount
    ? asset.usageCount + (asset.usageCount === 1 ? " use" : " uses")
    : "Unused";
  const action = attached ? "Already attached" : selecting ? "Select" : "Preview";
  return (
    <div className="media-tile" data-selected={inspected || Boolean(order)}>
      <button
        type="button"
        className="media-open"
        aria-label={`${action} ${name}${title !== name ? " · " + title : ""}`}
        title={name}
        aria-pressed={selecting ? Boolean(order) : inspected}
        disabled={attached || disabled}
        onClick={onClick}
      >
        <MediaThumbnail
          asset={asset}
          order={selecting && !attached ? order : undefined}
          cover={cover}
        />
        <span className="media-tile-info">
          <strong>{title}</strong>
          <small>{attached ? "Attached" : kinds[mediaKind(asset)] + " · " + usage}</small>
        </span>
      </button>
      {selecting && (
        <button
          type="button"
          className="media-preview-button"
          onClick={onPreview}
          aria-label={"Preview " + name}
        >
          <Expand size={15} />
        </button>
      )}
    </div>
  );
}

function SelectionBar({ chosen, setChosen, cover, picker, forPage, disabled, commit }) {
  const count = chosen.length;
  const ActionIcon = picker ? Paperclip : SquarePen;
  return (
    <footer className="media-selection">
      <div className="media-selected-thumbs">
        {chosen.map((asset) => (
          <button
            key={asset.id}
            type="button"
            aria-label={"Deselect " + assetName(asset)}
            onClick={() => setChosen((items) => items.filter((item) => item.id !== asset.id))}
          >
            <MediaThumbnail asset={asset} />
            <X size={14} />
          </button>
        ))}
      </div>
      <div className="media-selected-count">
        <span role="status">{count} selected</span>
        {cover && <small>First item sets the cover.</small>}
      </div>
      <button type="button" className="media-clear" disabled={!count} onClick={() => setChosen([])}>
        Clear
      </button>
      <Button type="button" disabled={disabled || !count} onClick={commit}>
        <ActionIcon size={17} />
        {picker
          ? (forPage ? "Insert " : "Attach ") + (count ? fileCount(count) : "files")
          : "Use in new memory"}
      </Button>
    </footer>
  );
}

// Only store IDs and view state in browser history. Recheck library records on return.
function useMediaRoute({
  picker,
  filters,
  inspected,
  list,
  chosen,
  selecting,
  mediaContext,
  locationRef,
  restore,
  library,
}) {
  function remember(y = window.scrollY) {
    if (picker || !mediaContext) return;
    const params = new URLSearchParams(mediaParams(filters));
    if (inspected) params.set("asset", inspected);
    if (list) params.set("view", "list");
    const path = "/admin/attachments" + (params.size ? "?" + params : "");
    const state = {
      route: "attachments",
      media: {
        y,
        count: library.assets.length,
        ids: chosen.map((asset) => asset.id),
        selecting,
      },
    };
    history.replaceState(state, "", path);
    locationRef.current = location.href;
    mediaContext.current = { path, state };
  }
  useEffect(() => {
    if (picker || (library.loading && restore.current)) return;
    const saved = restore.current;
    if (saved && !library.error) {
      restore.current = null;
      window.scrollTo(0, saved.y);
    }
    remember();
  }, [filters, inspected, list, chosen, selecting, library.loading]);
  return remember;
}

function Browser({
  assets,
  queryMedia,
  onUpload,
  onUploadingChange,
  loadMedia,
  deleteMedia,
  scanMedia,
  editMemory,
  editPage,
  onUseInMemory,
  mediaContext,
  locationRef,
  mediaSummary,
  timezone,
  picker = false,
  forPage = false,
  attached = [],
  onClose,
  onChoose,
  disabled,
}) {
  const restore = useRef(picker ? null : history.state?.media);
  const [filters, setFilters] = useState(() =>
    picker ? defaults : readMediaFilters(location.search),
  );
  const [list, setList] = useState(
    () => !picker && new URLSearchParams(location.search).get("view") === "list",
  );
  const [inspected, setInspected] = useState(() =>
    picker ? null : new URLSearchParams(location.search).get("asset"),
  );
  const [selecting, setSelecting] = useState(() => picker || Boolean(restore.current?.selecting));
  const [chosen, setChosen] = useState([]);
  const [preview, setPreview] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [readyOnly, setReadyOnly] = useState(null);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 899px)").matches);
  const library = useMediaPage(queryMedia, filters, assets, restore);
  const remember = useMediaRoute({
    picker,
    filters,
    inspected,
    list,
    chosen,
    selecting,
    mediaContext,
    locationRef,
    restore,
    library,
  });
  const attachedIds = new Set(attached.map(v1AssetIdentity));
  const cover = !forPage && !attached.length;
  const limit = forPage ? Infinity : maxAttachments - attached.length;
  const upload = useUploads({
    onUpload,
    onBusy: onUploadingChange,
    onFile: picker ? (asset) => setChosen((items) => [...items, asset]) : undefined,
    remaining: picker ? limit - chosen.length : Infinity,
  });
  const busy = scanning || upload.busy || disabled;
  const [initialIds] = useState(() => restore.current?.ids);
  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 899px)");
    const sync = () => setMobile(breakpoint.matches);
    breakpoint.addEventListener("change", sync);
    return () => breakpoint.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!initialIds?.length) return;
    let active = true;
    Promise.allSettled(initialIds.slice(0, maxAttachments).map((id) => loadMedia(id))).then(
      (results) => {
        if (!active) return;
        setChosen(
          results.filter((result) => result.status === "fulfilled").map((result) => result.value),
        );
        if (results.some((result) => result.status === "rejected"))
          setError("Some selected files are no longer available.");
      },
    );
    return () => {
      active = false;
    };
  }, [initialIds, loadMedia]);

  function change(patch) {
    restore.current = null;
    setFilters((current) => ({ ...current, ...patch }));
    setInspected(null);
    setReadyOnly(null);
    setError("");
  }

  function toggle(asset) {
    setError("");
    if (chosen.some((item) => item.id === asset.id)) {
      setChosen(chosen.filter((item) => item.id !== asset.id));
    } else if (chosen.length >= limit) {
      setError(
        `A memory can have up to ${maxAttachments} files. Deselect a file to choose another.`,
      );
    } else {
      setChosen([...chosen, asset]);
    }
  }

  function useInMemory(attachments) {
    remember();
    onUseInMemory(attachments);
  }

  async function scan() {
    setScanning(true);
    setError("");
    try {
      await scanMedia();
    } catch (err) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  }

  const rows = readyOnly || library.assets;
  const hasFilters = Object.keys(mediaParams(filters)).some((key) => key !== "sort");
  const count = readyOnly
    ? fileCount(rows.length)
    : library.loading && !rows.length
      ? "Loading…"
      : library.error
        ? ""
        : fileCount(library.total);
  const showMobileQueue = mobile && !picker && upload.open;
  const uploadButton = (
    <UploadButton
      label={mobile ? "Upload" : "Upload media"}
      variant={picker ? "outline" : "default"}
      inputLabel={
        forPage ? "Upload page media" : picker ? "Upload from picker" : "Choose media files"
      }
      className={picker ? "media-picker-upload" : "media-library-upload"}
      disabled={busy}
      onFiles={(files) => {
        setReadyOnly(null);
        setInspected(null);
        upload.start(files);
      }}
    />
  );

  const queue = (
    <UploadQueue
      upload={upload}
      inline={picker}
      onReady={
        picker
          ? null
          : (items) => {
              change(defaults);
              setReadyOnly(items);
              window.scrollTo(0, 0);
            }
      }
    />
  );

  const body = (
    <section
      className={picker ? "media-browser media-picker" : "media-browser media-library"}
      aria-label="Media library"
    >
      {picker && (
        <header className="media-picker-header">
          <h3>{forPage ? "Insert media" : "Add from library"}</h3>
          <button type="button" aria-label="Close picker" disabled={upload.busy} onClick={onClose}>
            <X size={20} />
          </button>
          {mobile && uploadButton}
        </header>
      )}
      <MediaToolbar
        {...{ filters, change, picker, list, setList, selecting, mobile, count }}
        upload={uploadButton}
        toggleSelect={() => {
          setInspected(null);
          setChosen([]);
          setSelecting(!selecting);
          setError("");
        }}
      />
      <div className="media-results">
        {showMobileQueue ? (
          <MediaSheet
            title="Uploads"
            onClose={() => upload.setOpen(false)}
            className="media-queue-sheet"
          >
            <header>
              <button type="button" onClick={() => upload.setOpen(false)}>
                <ChevronLeft size={22} /> Media library
              </button>
              {uploadButton}
            </header>
            {queue}
          </MediaSheet>
        ) : (
          queue
        )}
        {readyOnly && (
          <button type="button" className="media-reset" onClick={() => setReadyOnly(null)}>
            All files <X size={16} />
          </button>
        )}
        {error && (
          <p className="media-error" role="alert">
            {error}
          </p>
        )}
        <div className="media-columns" data-inspect={Boolean(inspected)}>
          <div>
            <div className={list ? "media-catalog media-list" : "media-catalog"}>
              {rows.map((asset) => {
                const order = chosen.findIndex((item) => item.id === asset.id) + 1;
                return (
                  <MediaTile
                    key={asset.id}
                    asset={asset}
                    inspected={asset.id === inspected}
                    attached={attachedIds.has(v1AssetIdentity(asset))}
                    disabled={picker && busy}
                    selecting={selecting}
                    order={order}
                    cover={cover && order === 1}
                    onClick={() => (selecting ? toggle(asset) : setInspected(asset.id))}
                    onPreview={() => setPreview(asset)}
                  />
                );
              })}
            </div>
            {!readyOnly && !library.loading && !library.error && !library.total && (
              <div className="admin-workspace-empty">
                <Images size={28} strokeWidth={1.5} />
                <h3>{hasFilters ? "No matching media" : "Your library is empty"}</h3>
                <p>
                  {hasFilters
                    ? "Try another search or media type."
                    : "Upload a file to use it in memories and pages."}
                </p>
                {hasFilters && (
                  <Button type="button" variant="outline" onClick={() => change(defaults)}>
                    Clear filters
                  </Button>
                )}
              </div>
            )}
            {!readyOnly && (
              <div className="media-pagination">
                {library.loading && <p role="status">Loading media…</p>}
                {library.error && (
                  <p className="media-error" role="alert">
                    {library.error}{" "}
                    <Button type="button" variant="ghost" onClick={library.more}>
                      Retry
                    </Button>
                  </p>
                )}
                {library.cursor && !library.error && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={library.loading}
                    onClick={library.more}
                  >
                    Load more media
                  </Button>
                )}
              </div>
            )}
          </div>
          {inspected && (
            <MediaInspector
              key={inspected}
              id={inspected}
              {...{ mobile, loadMedia, deleteMedia, busy, timezone }}
              onUseInMemory={useInMemory}
              openOwner={(item) => {
                remember();
                if (item.kind === "page") editPage(item.slug);
                else editMemory(item.id);
              }}
              onClose={(deleted) => {
                if (deleted) {
                  upload.clear();
                  setReadyOnly(null);
                }
                setInspected(null);
              }}
            />
          )}
        </div>
        <div className="media-library-utilities">
          <UploadHelp />
          {scanMedia && (
            <Button type="button" variant="ghost" disabled={busy} onClick={scan}>
              {scanning ? "Checking storage…" : "Find stored files"}
            </Button>
          )}
        </div>
      </div>
      {selecting && (
        <SelectionBar
          {...{ chosen, setChosen, cover, picker, forPage }}
          disabled={busy}
          commit={() => {
            if (picker) {
              onChoose(chosen);
              onClose();
            } else useInMemory(galleryFromAssets(chosen));
          }}
        />
      )}
      {preview && (
        <MediaPreview asset={preview} onClose={() => setPreview(null)}>
          {!attachedIds.has(v1AssetIdentity(preview)) && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                toggle(preview);
                setPreview(null);
              }}
            >
              {chosen.some((item) => item.id === preview.id) ? "Deselect" : "Select file"}
            </Button>
          )}
        </MediaPreview>
      )}
    </section>
  );
  return picker ? (
    <MediaSheet
      title={forPage ? "Insert media" : "Add from library"}
      className="media-picker-sheet"
      onClose={() => {
        if (!upload.busy) onClose();
      }}
    >
      {body}
    </MediaSheet>
  ) : (
    <EditorialLayout
      title="Media library"
      description={
        count +
        (!readyOnly && !hasFilters && count && mediaSummary?.total === library.total
          ? `  ·  ${mediaSummary.unused} unused`
          : "")
      }
      action={uploadButton}
    >
      {body}
    </EditorialLayout>
  );
}

export function MediaLibrary(props) {
  return <Browser {...props} />;
}

export function MediaPicker({ onSelect, onBusy, ...props }) {
  return (
    <Browser
      {...props}
      picker
      forPage={Boolean(onSelect)}
      onUploadingChange={onBusy}
      onChoose={onSelect ? (chosen) => chosen.forEach((asset) => onSelect(asset)) : props.onChoose}
    />
  );
}

export function EditorAttachments({
  attachments,
  assets,
  queryMedia,
  onUpload,
  onChange,
  onBusy,
  disabled,
}) {
  const [picking, setPicking] = useState(false);
  const latest = useRef(attachments);
  latest.current = attachments;
  function attach(records) {
    const next = galleryFromAssets(records, latest.current);
    latest.current = next;
    onChange(next);
  }
  const upload = useUploads({
    onUpload,
    onBusy,
    remaining: maxAttachments - attachments.length,
    onFile: (record) => attach([record]),
  });
  const locked = disabled || upload.busy;
  const full = attachments.length >= maxAttachments;
  return (
    <section className="admin-editor-media editorial-attachments" aria-label="Memory attachments">
      <div className="media-editor-heading">
        <h3>Media</h3>
        <span>{fileCount(attachments.length)}</span>
        <Button
          type="button"
          variant="outline"
          disabled={locked || full}
          onClick={() => setPicking(true)}
        >
          <Images size={17} />{" "}
          <span>
            <span className="media-from">From </span>library
          </span>
        </Button>
        <UploadButton
          label="Upload"
          inputLabel="Upload attachments"
          variant="outline"
          disabled={locked || full}
          onFiles={upload.start}
        />
      </div>
      <UploadQueue upload={upload} inline />
      {full && (
        <p className="admin-field-help">
          Remove an item to add another file. The library keeps the original.
        </p>
      )}
      {attachments.length ? (
        <MediaGallery {...{ attachments, onChange, locked }} />
      ) : (
        <UploadHelp />
      )}
      {picking && (
        <MediaPicker
          {...{ assets, queryMedia, onUpload, onBusy, disabled }}
          attached={attachments}
          onClose={() => setPicking(false)}
          onChoose={attach}
        />
      )}
    </section>
  );
}
