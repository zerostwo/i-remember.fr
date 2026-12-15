import { randomUuid } from "./random-id.js";
import { useContext, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DropdownMenu } from "radix-ui";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  Ellipsis,
  ExternalLink,
  Globe,
  Link2,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Settings2,
  X,
} from "lucide-react";
import { MemoryDateDialog, dateLabel } from "./MemoryDateDialog.jsx";
import { audience } from "./memory-filters.js";
import { Button, Input } from "@i-remember/ui";
import { MemoryCard } from "../../../packages/content/src/MemoryCard.jsx";
import { ToolbarTarget } from "./EditorialLayout.jsx";
import { EditorAttachments, MediaThumbnail } from "./MediaWorkspace.jsx";
import { Modal } from "./WorkspaceDialog.jsx";
import { DocumentTitle, WritingField } from "./workspace.jsx";
import "./memory-editor.css";

const statuses = {
  published: "Published",
  pending: "Draft",
  archived: "Archived",
  rejected: "Rejected",
};
const visibilityDescriptions = {
  PUBLIC: "Visible in the galaxy and search.",
  UNLISTED: "Anyone with the link can read it. Hidden from the galaxy and search.",
  PRIVATE: "Only you can read it in admin.",
};
const transitions = {
  published: "Publish memory",
  pending: "Move to draft",
  archived: "Archive memory",
};

function EditorMenu({
  busy,
  record,
  status,
  requestTransition,
  showPublishing,
  showDate,
  showPreview,
}) {
  const [trigger, setTrigger] = useState(null);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button ref={setTrigger} className="row-more" type="button" aria-label="Memory actions">
          <Ellipsis size={20} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={trigger?.closest(".i-remember-admin")}>
        <DropdownMenu.Content
          className="admin-memory-actions"
          align="end"
          sideOffset={6}
          collisionPadding={12}
        >
          <DropdownMenu.Item onSelect={showPreview}>Preview memory</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={showDate}>Memory date</DropdownMenu.Item>
          <DropdownMenu.Item onSelect={showPublishing}>Publishing options</DropdownMenu.Item>
          {status === "published" && record.visibility !== "PRIVATE" && (
            <DropdownMenu.Item asChild>
              <a href={record.publicUrl} target="_blank" rel="noreferrer">
                Open on site
              </a>
            </DropdownMenu.Item>
          )}
          {record && (
            <>
              {status !== "pending" && (
                <DropdownMenu.Item disabled={busy} onSelect={() => requestTransition("pending")}>
                  {status === "published" ? "Move to draft…" : "Restore draft…"}
                </DropdownMenu.Item>
              )}
              {status !== "published" && status !== "pending" && (
                <DropdownMenu.Item disabled={busy} onSelect={() => requestTransition("published")}>
                  Publish…
                </DropdownMenu.Item>
              )}
              {status !== "archived" && (
                <DropdownMenu.Item disabled={busy} onSelect={() => requestTransition("archived")}>
                  Archive memory…
                </DropdownMenu.Item>
              )}
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const audienceIcons = { PUBLIC: Globe, PRIVATE: LockKeyhole, UNLISTED: Link2 };
export function MemoryEditor({
  memory,
  siteSettings,
  initialAttachment,
  fromMedia,
  saveMemory,
  savingMemory,
  reportDirty,
  onUploadingChange,
  assets,
  queryMedia,
  uploadEditorFile,
  navigationPending,
  navigate,
  editMemory,
}) {
  const toolbar = useContext(ToolbarTarget);
  const [section] = useState(() => new URLSearchParams(location.search).get("section"));
  const [preview, setPreview] = useState(section === "preview");
  const [expanded, setExpanded] = useState(false);
  const [publishing, setPublishing] = useState(section === "settings");
  const [dateDialog, setDateDialog] = useState(false);
  const inspector = useRef(null);
  const writing = useRef(null);
  const warning = useRef(null);
  const [record, setRecord] = useState(memory);
  const [draftKey] = useState(() => (memory ? undefined : randomUuid()));
  const [draft, setDraft] = useState(() => ({
    title: memory?.title || "",
    bodyMarkdown: memory?.bodyMarkdown || "",
    author: memory?.author ?? (siteSettings.ownerName || "Songqi Duan"),
    locationName: memory?.locationName || "",
    memoryDate: memory?.memoryDate || "",
    visibility: memory?.visibility || "PUBLIC",
    attachments: memory?.attachments || [initialAttachment].flat().filter(Boolean),
  }));
  const [baseline, setBaseline] = useState(!memory && initialAttachment ? null : draft);
  const [error, setError] = useState(null);
  const [validationMessage, setValidationMessage] = useState("");
  const [intent, setIntent] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [publishAudience, setPublishAudience] = useState("PUBLIC");
  const [savedMessage, setSavedMessage] = useState("");
  const editing = useRef(draft);
  const inFlight = useRef(false);
  const startedWithAttachment = useRef(!memory && Boolean(initialAttachment));
  const status = record?.status || "pending";
  const dirty = draft !== baseline;
  const AudienceIcon = audienceIcons[draft.visibility];
  const publicId = draft.linkId ?? record?.publicId ?? "";
  const idValid =
    publicId === (record?.publicId || "") || /^[A-Za-z][A-Za-z0-9-]{3,31}$/.test(publicId);
  const hasText = Boolean(draft.title.trim() || draft.bodyMarkdown.trim());
  useEffect(() => {
    if (startedWithAttachment.current) reportDirty(true);
    if (section === "settings") {
      inspector.current?.scrollIntoView({ block: "start" });
    }
    return () => onUploadingChange(false);
  }, [reportDirty, onUploadingChange, section]);
  useEffect(() => {
    if (error || validationMessage) warning.current?.scrollIntoView({ block: "nearest" });
  }, [error, validationMessage]);

  function showPublishing() {
    setExpanded(false);
    setPublishing(true);
    requestAnimationFrame(() => {
      inspector.current?.scrollIntoView({ block: "start" });
      inspector.current?.querySelector("select")?.focus({ preventScroll: true });
    });
  }

  function showPreview() {
    setPreview(true);
    requestAnimationFrame(() => {
      writing.current?.scrollIntoView({ block: "start" });
      writing.current
        ?.querySelector(".admin-writing-header [aria-pressed=true]")
        ?.focus({ preventScroll: true });
    });
  }

  function update(fields) {
    const next = { ...editing.current, ...fields };
    editing.current = next;
    setDraft(next);
    setError((current) => (current?.code === "memory_changed" ? current : null));
    setValidationMessage("");
    reportDirty(true);
  }

  function validate(nextStatus) {
    let message = "";
    if (!idValid)
      message =
        "In Advanced, enter a public ID of 4–32 letters, numbers or hyphens, starting with a letter.";
    else if (!hasText || (nextStatus === "published" && !draft.title.trim()))
      message = "Enter a title for this memory.";
    else if (nextStatus === "published" && !draft.bodyMarkdown.trim())
      message = "Write some content before publishing this memory.";
    setValidationMessage(message);
    return !message;
  }

  async function persist(nextStatus, automatic = false) {
    if (inFlight.current || uploading || (!automatic && !validate(nextStatus))) return;
    const snapshot = editing.current;
    inFlight.current = true;
    setError(null);
    try {
      const saved = await saveMemory(record, {
        ...snapshot,
        draftKey,
        status: nextStatus,
        metadata: record?.metadata,
        source: record?.source,
        attachmentsDirty: snapshot.attachments !== baseline?.attachments,
      });
      // Use the relation IDs assigned by the server on subsequent gallery edits.
      const canonical = {
        ...snapshot,
        memoryDate: saved.memoryDate,
        attachments: saved.attachments,
      };
      const current = editing.current;
      const next =
        current === snapshot
          ? canonical
          : {
              ...current,
              memoryDate:
                current.memoryDate === snapshot.memoryDate ? saved.memoryDate : current.memoryDate,
              attachments:
                current.attachments === snapshot.attachments
                  ? saved.attachments
                  : current.attachments,
            };
      editing.current = next;
      setRecord(saved);
      setBaseline(canonical);
      setDraft(next);
      setSavedMessage(nextStatus === status && nextStatus !== "pending" ? "Changes saved" : "");
      reportDirty(next !== canonical);
    } catch (cause) {
      setError({
        message: cause.message,
        code: cause.code,
        recordId: cause.recordId,
        attemptedStatus: nextStatus,
      });
    } finally {
      inFlight.current = false;
    }
  }

  const autosave = useEffectEvent(() => persist("pending", true));
  useEffect(() => {
    if (
      status !== "pending" ||
      !dirty ||
      !hasText ||
      !idValid ||
      savingMemory ||
      uploading ||
      intent ||
      navigationPending ||
      error
    )
      return;
    const timer = setTimeout(autosave, 900);
    return () => clearTimeout(timer);
  }, [
    draft,
    status,
    dirty,
    hasText,
    idValid,
    savingMemory,
    uploading,
    intent,
    navigationPending,
    error,
  ]);

  function requestTransition(nextStatus) {
    if (!inFlight.current && !uploading && validate(nextStatus)) {
      setPublishAudience(draft.visibility);
      setIntent(nextStatus);
    }
  }
  const busy = uploading || savingMemory;
  const publish = status === "pending";
  const usePublicationDate = publish && !record?.metadata?.previouslyPublished;
  const dateHelp =
    usePublicationDate && !draft.memoryDate
      ? `Defaults to the day you publish (${siteSettings.timezone}).`
      : "Only you can see this date.";
  const statusText = uploading
    ? "Uploading…"
    : savingMemory
      ? "Saving…"
      : error || validationMessage
        ? "Needs attention"
        : dirty
          ? "Edited"
          : !record
            ? "New draft"
            : publish
              ? "Draft saved"
              : savedMessage || statuses[status];

  const statusLabel = (
    <span role="status" className="editorial-status">
      {publish && record && !busy && !dirty && !validationMessage && !error && (
        <CloudCheck size={17} />
      )}
      {statusText}
    </span>
  );

  return (
    <>
      {toolbar &&
        createPortal(
          <>
            <div className="editorial-crumb memory-crumb">
              <button type="button" onClick={() => navigate(fromMedia ? "attachments" : "memory")}>
                <ArrowLeft size={18} />
                <ChevronLeft size={22} />
                {fromMedia ? "Media library" : "Memories"}
              </button>
              <ChevronRight size={15} />
              <strong>{draft.title.trim() || "New memory"}</strong>
            </div>
            <div className="editorial-actions memory-toolbar">
              {statusLabel}
              <EditorMenu
                {...{ busy, record, status, requestTransition, showPublishing, showPreview }}
                showDate={() => setDateDialog(true)}
              />
              <Button
                type="submit"
                form="memory-editor-form"
                disabled={busy || (!publish && !dirty)}
              >
                {publish ? "Publish…" : "Save changes"}
              </Button>
            </div>
          </>,
          toolbar,
        )}
      <h1 className="sr-only">{record ? "Edit memory" : "New memory"}</h1>
      <div className="memory-mobile-status">
        {statusLabel}
        <button
          type="button"
          aria-label={"Memory date, " + dateLabel(draft.memoryDate)}
          onClick={() => setDateDialog(true)}
        >
          {dateLabel(draft.memoryDate)}
          <ChevronRight size={16} />
        </button>
      </div>
      {dateDialog && (
        <MemoryDateDialog
          local
          usePublicationDate={usePublicationDate}
          value={draft.memoryDate}
          title="Memory date"
          onClose={() => setDateDialog(false)}
          onSave={(memoryDate) => update({ memoryDate })}
        />
      )}
      {(error || validationMessage) && (
        <div className="editorial-error" role="alert" ref={warning}>
          {error?.message || validationMessage}
          {error?.code === "memory_changed" ? (
            <button type="button" onClick={() => editMemory(error.recordId || record.id)}>
              Reopen saved memory…
            </button>
          ) : (
            error?.attemptedStatus === "pending" &&
            publish &&
            dirty &&
            hasText &&
            idValid && (
              <button type="button" onClick={() => persist("pending")}>
                Retry draft save
              </button>
            )
          )}
        </div>
      )}
      <form
        id="memory-editor-form"
        className={"editorial-page memory-editor" + (expanded ? " is-expanded" : "")}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (publish) requestTransition("published");
          else if (dirty) void persist(status);
        }}
      >
        <section className="editorial-document" ref={writing}>
          <WritingField
            label="Memory content"
            preview={preview}
            onPreviewChange={setPreview}
            toolbarAction={
              <button
                type="button"
                className="memory-expand"
                aria-label={expanded ? "Show publishing options" : "Expand writing area"}
                title={expanded ? "Show publishing options" : "Expand writing area"}
                aria-pressed={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </button>
            }
            card={<MemoryCard memory={{ ...record, ...draft }} settings={siteSettings} />}
            value={draft.bodyMarkdown}
            previewTitle={draft.title}
            onChange={(bodyMarkdown) => update({ bodyMarkdown })}
            titleField={
              <DocumentTitle
                className="editorial-title"
                aria-label="Title"
                placeholder="Memory title"
                value={draft.title}
                maxLength={180}
                onChange={(event) => update({ title: event.target.value })}
              />
            }
          />
          <EditorAttachments
            attachments={draft.attachments}
            assets={assets}
            queryMedia={queryMedia}
            onUpload={uploadEditorFile}
            disabled={savingMemory}
            onChange={(attachments) => update({ attachments })}
            onBusy={(value) => {
              setUploading(value);
              onUploadingChange(value);
            }}
          />
        </section>

        <button
          type="button"
          className="mobile-inspector-toggle"
          aria-expanded={publishing}
          aria-controls="memory-publishing"
          onClick={() => (publishing ? setPublishing(false) : showPublishing())}
        >
          <Settings2 size={18} />
          Publishing options <span>{audience[draft.visibility]}</span>
          {publishing ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        <aside
          className={"editorial-inspector" + (publishing ? " is-open" : "")}
          id="memory-publishing"
          ref={inspector}
        >
          <div className="inspector-row">
            <h2>Publishing</h2>
            <span className="sr-only">Status</span>{" "}
            <span className={"archive-status is-" + status}>{statuses[status]}</span>
          </div>
          <div className="inspector-field memory-date-field">
            <span>Memory date</span>
            <div>
              <button
                type="button"
                aria-label={"Memory date, " + dateLabel(draft.memoryDate)}
                onClick={() => setDateDialog(true)}
              >
                <CalendarDays size={17} />
                {dateLabel(draft.memoryDate)}
              </button>
              {draft.memoryDate && (
                <button
                  type="button"
                  aria-label="Clear memory date"
                  onClick={() => update({ memoryDate: "" })}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <p>{dateHelp}</p>
          </div>
          <label className="inspector-field memory-audience">
            {publish ? "Visibility after publishing" : "Visibility"}
            <span className="memory-select">
              <AudienceIcon size={17} />
              <select
                aria-label="Visibility"
                value={draft.visibility}
                onChange={(event) => update({ visibility: event.target.value })}
              >
                {Object.entries(audience).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </span>
            <span className="audience-help">
              {publish && !hasText && dirty
                ? "Add a title or write some text to save this draft."
                : publish || status === "published"
                  ? visibilityDescriptions[draft.visibility]
                  : "Hidden from visitors."}
            </span>
          </label>
          <details className="editorial-advanced">
            <summary>
              Advanced <ChevronRight size={16} />
            </summary>
            <label className="admin-workspace-field">
              Author display name
              <Input
                value={draft.author}
                maxLength={120}
                onChange={(event) => update({ author: event.target.value })}
              />
            </label>
            <label className="admin-workspace-field">
              Public ID
              <Input
                value={publicId}
                autoCapitalize="none"
                spellCheck={false}
                maxLength={32}
                placeholder="Generated automatically"
                onChange={(event) => update({ linkId: event.target.value })}
              />
            </label>
            <p className="admin-field-help">Old links keep working after a change.</p>
            <label className="admin-workspace-field">
              Location
              <Input
                value={draft.locationName}
                maxLength={160}
                onChange={(event) => update({ locationName: event.target.value })}
              />
            </label>
          </details>
          <div className="memory-links">
            <button type="button" className="editorial-public-link" onClick={showPreview}>
              Preview memory <ArrowUpRight size={15} />
            </button>
            {status === "published" && record.visibility !== "PRIVATE" && (
              <a
                className="editorial-public-link"
                href={record.publicUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open on site <ExternalLink size={14} />
              </a>
            )}
          </div>
        </aside>
      </form>
      <Modal
        className="editorial-confirm-dialog"
        open={Boolean(intent)}
        onClose={() => setIntent(null)}
        title={transitions[intent] || ""}
        description={
          intent === "published"
            ? visibilityDescriptions[publishAudience]
            : intent === "archived"
              ? "Save your changes and archive this memory. You can restore it from the editor."
              : "Save your changes as a private draft."
        }
      >
        {intent === "published" && (
          <div className="publish-review">
            {draft.attachments[0] && <MediaThumbnail asset={draft.attachments[0]} card />}
            <strong>{draft.title}</strong>
            {usePublicationDate && !draft.memoryDate && (
              <p className="admin-field-help">{dateHelp}</p>
            )}
            <label>
              Visibility
              <select
                value={publishAudience}
                onChange={(event) => setPublishAudience(event.target.value)}
              >
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="PRIVATE">Private</option>
              </select>
            </label>
          </div>
        )}
        <div className="editorial-confirm">
          <Button type="button" variant="outline" onClick={() => setIntent(null)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              const next = intent;
              if (next === "published" && publishAudience !== draft.visibility)
                update({ visibility: publishAudience });
              setIntent(null);
              void persist(next);
            }}
          >
            {transitions[intent]}
          </Button>
        </div>
      </Modal>
    </>
  );
}
