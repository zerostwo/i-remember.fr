import { useEffect, useRef, useState } from "react";
import { Dialog } from "radix-ui";
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  CircleDotDashed,
  CirclePlay,
  Download,
  Expand,
  File,
  Files,
  Image,
  NotebookText,
  SquarePen,
  Video,
  X,
} from "lucide-react";
import { Button } from "@i-remember/ui";
import { Modal } from "./WorkspaceDialog.jsx";
import {
  assetName,
  galleryFromAssets,
  kinds,
  mediaKind,
  mediaThumbnailUrl,
} from "./media-model.js";
import { v1AssetPreviewUrls } from "./v1-assets.js";
import { cropFrame, cropStyle } from "../../../packages/content/src/card-crop.js";

const icons = { image: Image, video: Video, audio: AudioLines, live: CircleDotDashed, file: File };
function durationLabel(seconds) {
  return Number.isFinite(seconds) && seconds > 0
    ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
    : "";
}

export function MediaThumbnail({ asset, cover, order, card = false }) {
  const kind = mediaKind(asset);
  const Icon = icons[kind];
  const frame =
    card && (kind === "image" || kind === "live") && cropFrame(asset.metadata?.cardCrop);
  const src = frame ? v1AssetPreviewUrls(asset).preview : mediaThumbnailUrl(asset, { card });
  const [failed, setFailed] = useState(null);
  return (
    <span className={`admin-media-thumb is-${kind}`} aria-hidden="true">
      {src && failed !== src ? (
        <img
          src={src}
          style={
            frame ? { position: "absolute", maxWidth: "none", ...cropStyle(frame) } : undefined
          }
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
        />
      ) : (
        <Icon size={32} strokeWidth={1.25} />
      )}
      {kind !== "image" && (
        <span className="admin-media-kind">
          <Icon size={15} />
          {kind === "live" ? "Live" : durationLabel(asset.metadata?.duration) || kinds[kind]}
        </span>
      )}
      {cover && <span className="media-cover">Cover</span>}
      {order !== undefined && (
        <span className="media-order" data-selected={Boolean(order)}>
          {order || ""}
        </span>
      )}
    </span>
  );
}

function MediaPlayer({ asset }) {
  const kind = mediaKind(asset);
  const [error, setError] = useState(false);
  const [livePlaying, setLivePlaying] = useState(false);
  const { preview, video } = v1AssetPreviewUrls(asset);
  if (error || kind === "file")
    return (
      <div className="media-unavailable">
        <File size={24} />
        <p>
          {error
            ? "Preview unavailable. You can still download the original file."
            : "No preview for this file type."}
        </p>
      </div>
    );
  if (kind === "audio")
    return (
      <div className="media-audio">
        <AudioLines size={48} strokeWidth={1} />
        <audio src={preview} controls preload="metadata" onError={() => setError(true)} />
      </div>
    );
  if (kind === "video" || livePlaying)
    return (
      <video
        src={livePlaying ? video : preview}
        poster={asset.metadata?.posterUrl}
        controls
        playsInline
        preload="metadata"
        autoPlay={livePlaying}
        onEnded={() => setLivePlaying(false)}
        onError={() => setError(true)}
      />
    );
  return (
    <>
      <img src={preview} alt={assetName(asset)} onError={() => setError(true)} />
      {kind === "live" && (
        <>
          <span className="admin-media-kind">
            <CircleDotDashed size={16} />
            Live
          </span>
          <button className="media-play-live" type="button" onClick={() => setLivePlaying(true)}>
            <CirclePlay size={20} />
            {asset.metadata.hasAudio ? "Play with sound" : "Play Live Photo"}
          </button>
        </>
      )}
    </>
  );
}

function DownloadButton({ asset }) {
  return (
    <Button asChild variant="outline">
      <a href={v1AssetPreviewUrls(asset).download} download target="_blank" rel="noreferrer">
        <Download size={17} />
        {mediaKind(asset) === "live" ? "Download photo + MOV" : "Download"}
      </a>
    </Button>
  );
}

export function MediaPreview({ asset, onClose, children }) {
  return (
    <Modal
      open
      className="editorial-media-dialog media-picker-preview"
      title={assetName(asset)}
      description={kinds[mediaKind(asset)]}
      onClose={onClose}
    >
      <div className="media-stage">
        <MediaPlayer asset={asset} />
      </div>
      <div className="media-preview-actions">
        {children}
        <DownloadButton asset={asset} />
      </div>
    </Modal>
  );
}

// A single focus-trapped surface on small screens. Returning closes only this sheet.
export function MediaSheet({ title, onClose, className = "", children }) {
  const previousFocus = useRef(null);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="media-backdrop" />
        <Dialog.Content
          className={"i-remember-admin dark admin-editorial media-sheet " + className}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            previousFocus.current = document.activeElement;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (previousFocus.current?.isConnected)
              previousFocus.current.focus({ preventScroll: true });
          }}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const statusNames = {
  NORMAL: "Published",
  PENDING: "Draft",
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
  REJECTED: "Rejected",
};
function dateLabel(value, timezone) {
  const date = new Date(value);
  if (!Number.isFinite(date.valueOf())) return "Unknown";
  const opts = { year: "numeric", month: "short", day: "numeric" };
  try {
    return date.toLocaleDateString("en-US", { ...opts, timeZone: timezone });
  } catch {
    return date.toLocaleDateString("en-US", { ...opts, timeZone: "UTC" });
  }
}

export function MediaInspector({
  id,
  mobile,
  onClose,
  loadMedia,
  deleteMedia,
  onUseInMemory,
  openOwner,
  busy,
  timezone,
}) {
  const [detail, setDetail] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [showFull, setShowFull] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeButton = useRef(null);
  const origin = useRef(null);
  useEffect(() => {
    if (mobile) return;
    if (document.activeElement?.matches(".media-open")) origin.current = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (origin.current?.isConnected && document.activeElement === document.body)
        origin.current.focus({ preventScroll: true });
    };
  }, [mobile]);
  useEffect(() => {
    let active = true;
    setError("");
    loadMedia(id)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [id, loadMedia, attempt]);

  async function remove() {
    if (busy || deleting || !detail?.canDelete || detail.usage.length) return;
    setDeleting(true);
    try {
      await deleteMedia(id);
      onClose(true);
    } catch (err) {
      setError(err.message);
      setConfirmDelete(false);
      setDetail(null);
    } finally {
      setDeleting(false);
    }
  }
  const close = () => {
    if (!deleting) onClose();
  };
  const kind = detail && mediaKind(detail);
  const format =
    detail &&
    (kind === "live"
      ? "Live Photo" + (detail.metadata?.hasAudio ? " with sound" : "")
      : [
          kinds[kind],
          detail.type?.split("/")[1]?.toUpperCase(),
          durationLabel(detail.metadata?.duration),
        ]
          .filter(Boolean)
          .join(" · "));
  const usage = detail?.usage;
  const inspector = (
    <aside
      className="media-inspector"
      aria-label="File details"
      onKeyDown={(event) => {
        if (!mobile && !showFull && event.key === "Escape") close();
      }}
    >
      <header>
        {mobile ? (
          <button type="button" onClick={close}>
            <ChevronLeft size={21} /> Media library
          </button>
        ) : (
          <>
            <h3>File details</h3>
            <button type="button" ref={closeButton} aria-label="Close file details" onClick={close}>
              <X size={18} />
            </button>
          </>
        )}
        {mobile && detail && (
          <button type="button" aria-label="Expand preview" onClick={() => setShowFull(true)}>
            <Expand size={18} />
          </button>
        )}
      </header>
      {error ? (
        <p className="media-error" role="alert">
          {error}{" "}
          <Button type="button" variant="ghost" onClick={() => setAttempt(attempt + 1)}>
            Retry
          </Button>
        </p>
      ) : !detail ? (
        <p role="status">Checking file usage…</p>
      ) : (
        <>
          <div className="media-stage">{!showFull && <MediaPlayer asset={detail} />}</div>
          <div className="media-file-heading">
            <strong>{mobile ? usage[0]?.title || assetName(detail) : assetName(detail)}</strong>
            {!mobile && (
              <button type="button" aria-label="Expand preview" onClick={() => setShowFull(true)}>
                <Expand size={18} />
              </button>
            )}
          </div>
          {mobile ? usage[0]?.title && <p>{assetName(detail)}</p> : <p>{format}</p>}
          <dl>
            {mobile && (
              <div>
                <dt>Format</dt>
                <dd>{format}</dd>
              </div>
            )}
            <div>
              <dt>Added</dt>
              <dd>{dateLabel(detail.createdAt, timezone)}</dd>
            </div>
          </dl>
          <section className="media-references">
            <h3>
              {usage.length
                ? `Used in ${usage.length} ${usage.length === 1 ? "place" : "places"}`
                : "Unused file"}
            </h3>
            {usage.map((item) => (
              <button
                type="button"
                key={item.kind + item.id}
                className="media-owner-link"
                onClick={() => openOwner(item)}
              >
                {item.kind === "page" ? <Files size={17} /> : <NotebookText size={17} />}
                <span>
                  {item.title || item.id}
                  <small>
                    {item.kind === "page" ? "Page" : "Memory"} ·{" "}
                    {statusNames[item.status] || item.status}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
            {!usage.length &&
              detail.canDelete &&
              deleteMedia &&
              (confirmDelete ? (
                <div className="media-delete-confirm">
                  <p>Permanently delete this file and its stored versions?</p>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={busy || deleting}
                    onClick={remove}
                  >
                    {deleting ? "Deleting…" : "Delete file"}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  className="media-delete"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete unused file
                </Button>
              ))}
          </section>
          <div className="media-inspector-actions">
            <Button
              type="button"
              disabled={busy || deleting}
              onClick={() => onUseInMemory(galleryFromAssets([detail]))}
            >
              <SquarePen size={17} /> Use in new memory
            </Button>
            <DownloadButton asset={detail} />
          </div>
          {showFull && <MediaPreview asset={detail} onClose={() => setShowFull(false)} />}
        </>
      )}
    </aside>
  );
  return mobile ? (
    <MediaSheet title="File details" onClose={close}>
      {inspector}
    </MediaSheet>
  ) : (
    inspector
  );
}
