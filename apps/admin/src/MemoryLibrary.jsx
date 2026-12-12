import { useEffect, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  Ellipsis,
  Eye,
  Globe,
  Link2,
  LockKeyhole,
  Pin,
  Plus,
  SlidersHorizontal,
  X,
  FileText,
  Film,
  Image,
  Music2,
  NotebookPen,
  RefreshCw,
  Search,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button, Input } from "@i-remember/ui";
import { memoryDate } from "./dates.js";
import { mediaKind, mediaThumbnailUrl } from "./media-model.js";

import { EditorialLayout } from "./EditorialLayout.jsx";
import { Modal } from "./WorkspaceDialog.jsx";
import { MemoryDateDialog, dateLabel } from "./MemoryDateDialog.jsx";
import {
  audience,
  states,
  sorts,
  memoryFilters,
  memoryQuery,
  memoryPin,
  memoryRequest,
  pageSize,
} from "./memory-filters.js";
import "./memory-library.css";

function countLabel(count, singular, plural = singular + "s") {
  return count + " " + (count === 1 ? singular : plural);
}

function Cover({ memory }) {
  const asset = memory.attachments[0];
  const kind = asset && mediaKind(asset);
  const Icon =
    memory.source === "page"
      ? FileText
      : { audio: Music2, video: Film, live: Image, image: Image }[kind] || NotebookPen;
  const src = asset && mediaThumbnailUrl(asset);
  return (
    <span className="memory-thumb" aria-hidden="true">
      <Icon size={18} />
      {src?.startsWith("/uploads/") && (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          onError={(event) => (event.target.hidden = true)}
        />
      )}
    </span>
  );
}

function Actions({ memory, open, copy }) {
  const [trigger, setTrigger] = useState(null);
  const shareable =
    memory.status === "published" && ["PUBLIC", "UNLISTED"].includes(memory.visibility);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          className="row-more"
          type="button"
          ref={setTrigger}
          aria-label={"Actions for " + (memory.title || memory.excerpt)}
        >
          <Ellipsis size={19} />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={trigger?.closest(".i-remember-admin")}>
        <DropdownMenu.Content
          className="admin-memory-actions"
          align="end"
          sideOffset={4}
          collisionPadding={12}
        >
          <DropdownMenu.Item onSelect={() => open(memory)}>
            {memory.source === "page" ? "Edit page" : "Edit"}
          </DropdownMenu.Item>
          {memory.source !== "page" && (
            <>
              <DropdownMenu.Item onSelect={() => open(memory, "preview")}>
                Preview
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => open(memory, "settings")}>
                Publishing
              </DropdownMenu.Item>
            </>
          )}
          {shareable && (
            <>
              <DropdownMenu.Item onSelect={() => copy(memory.publicUrl)}>
                Copy share link
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild>
                <a href={memory.publicUrl} target="_blank" rel="noreferrer">
                  Open public
                </a>
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const visibilityIcons = { PUBLIC: Globe, UNLISTED: Link2, PRIVATE: LockKeyhole };

function editedLabel(value, timeZone) {
  const elapsed = Date.now() - Date.parse(value);
  const minutes = Math.floor(elapsed / 60000);
  if (minutes >= 0 && minutes < 1) return "just now";
  if (minutes >= 1 && minutes < 60) return countLabel(minutes, "minute") + " ago";
  if (minutes >= 60 && minutes < 1440) return countLabel(Math.floor(minutes / 60), "hour") + " ago";
  if (minutes >= 1440 && minutes < 7 * 1440)
    return countLabel(Math.floor(minutes / 1440), "day") + " ago";
  try {
    return new Date(value).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone,
    });
  } catch {
    return memoryDate(value, timeZone);
  }
}

function FilterSelect({ value, name, options, onChange }) {
  const entries = Array.isArray(options) ? options : Object.entries(options);
  return (
    <label className="memory-select">
      <select aria-label={name} value={value} onChange={(event) => onChange(event.target.value)}>
        {entries.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </label>
  );
}

function ExtraFilters({ list, onApply, onClose }) {
  const [active, setActive] = useState(list.active);
  const [long, setLong] = useState(list.long);
  const [memoryYear, setMemoryYear] = useState(list.memoryYear);
  const [addedYear, setAddedYear] = useState(list.addedYear);
  function apply(event) {
    event.preventDefault();
    onApply({
      active,
      long,
      memoryYear,
      addedYear,
      ...(active && ["archived", "rejected"].includes(list.status) && { status: "all" }),
    });
    onClose();
  }
  const missing = memoryYear === "missing";
  return (
    <Modal
      open
      title="Filters"
      description="Choose when the memory happened or when it was added."
      className="editorial-confirm-dialog memory-filter-dialog"
      onClose={onClose}
    >
      <form onSubmit={apply}>
        <div className="memory-extra-filters">
          <label className="admin-workspace-field">
            Memory year
            <Input
              inputMode="numeric"
              pattern="(?!0000)[0-9]{4}"
              placeholder="Any year"
              maxLength={4}
              disabled={missing}
              value={missing ? "" : memoryYear}
              onChange={(e) => setMemoryYear(e.target.value)}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={missing}
              onChange={(e) => setMemoryYear(e.target.checked ? "missing" : "")}
            />{" "}
            Missing dates
          </label>
          <label className="admin-workspace-field">
            Year added
            <Input
              inputMode="numeric"
              pattern="(?!0000)[0-9]{4}"
              placeholder="Any year"
              maxLength={4}
              value={addedYear}
              onChange={(e) => setAddedYear(e.target.value)}
            />
          </label>
          <label>
            <input type="checkbox" checked={long} onChange={(e) => setLong(e.target.checked)} />{" "}
            Long form
          </label>
          <label>
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />{" "}
            Active memories only
          </label>
          <p>Active memories include drafts and published memories. Managed pages are excluded.</p>
        </div>
        <div className="editorial-confirm">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Apply filters</Button>
        </div>
      </form>
    </Modal>
  );
}

function ListFilters({ list, change, pins, togglePin, refresh, pending }) {
  const [more, setMore] = useState(false);
  const pin = memoryPin(list);
  const pinned = pins.some((p) => p.query === pin.query);
  const { q, status, visibility, visitors, sort, memoryYear, addedYear, long, active } = list;
  const chips = [
    [memoryYear === "missing" ? "Missing dates" : memoryYear, { memoryYear: "" }],
    [addedYear && "Added " + addedYear, { addedYear: "" }],
    [long && "Long form", { long: false }],
    [active && "Active memories", { active: false }],
  ].filter(([label]) => label);
  return (
    <>
      <div className="memory-filter-controls">
        <label className="admin-workspace-search">
          <Search size={17} />
          <Input
            type="search"
            aria-label="Search memories"
            placeholder="Search titles, text or authors"
            value={q}
            onChange={(event) => change({ q: event.target.value })}
          />
        </label>
        <FilterSelect
          value={status}
          name="Publication status"
          options={states}
          onChange={(status) =>
            change({ status, active: active && !["archived", "rejected"].includes(status) })
          }
        />
        <FilterSelect
          value={visibility}
          name="Visibility"
          options={{ all: "All visibility", ...audience }}
          onChange={(visibility) => change({ visibility })}
        />
        <FilterSelect
          value={visitors}
          name="Author type"
          options={[
            ["", "All authors"],
            ["1", "Visitors"],
            ["0", "Non-visitors"],
          ]}
          onChange={(visitors) => change({ visitors })}
        />
        <div className="memory-sort">
          <ArrowDownWideNarrow size={16} aria-hidden="true" />
          <FilterSelect
            value={sort}
            name="Sort memories"
            options={sorts}
            onChange={(sort) => change({ sort })}
          />
        </div>
      </div>
      <div className="memory-filter-actions">
        {chips.map(([label, patch]) => (
          <button
            type="button"
            key={label}
            className="memory-filter-chip"
            aria-label={"Remove " + label + " filter"}
            onClick={() => change(patch)}
          >
            {label === "Missing dates" ? (
              <CalendarClock size={17} />
            ) : patch.addedYear === "" || patch.memoryYear === "" ? (
              <CalendarDays size={17} />
            ) : null}
            {label}
            <X size={15} />
          </button>
        ))}
        {pin.query && (
          <>
            <button
              type="button"
              aria-pressed={pinned}
              aria-label={pinned ? "Unpin view" : "Pin view"}
              onClick={() => togglePin(pin)}
            >
              <Pin size={16} />
              {pinned ? "Pinned" : "Pin view"}
            </button>
            <button type="button" onClick={() => change(memoryFilters())}>
              Clear filters
            </button>
          </>
        )}
        <button type="button" className="more-memory-filters" onClick={() => setMore(true)}>
          <SlidersHorizontal size={16} />
          Filters
        </button>
        <button
          type="button"
          disabled={pending}
          aria-label="Refresh views"
          title="Refresh opens, including repeat visits"
          onClick={refresh}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      {more && <ExtraFilters list={list} onApply={change} onClose={() => setMore(false)} />}
    </>
  );
}

function MemoryRow({ memory, timeZone, open, copy, editDate }) {
  const title = memory.title || memory.excerpt;
  const isPage = memory.source === "page";
  const Visibility = memory.status === "published" && visibilityIcons[memory.visibility];
  const dated = Boolean(memory.memoryDate);
  return (
    <div className="archive-row">
      <button
        type="button"
        className="archive-item"
        data-memory-id={memory.id}
        onClick={() => open(memory)}
      >
        <Cover memory={memory} />
        <span className="memory-name">
          <strong>{title}</strong>
          <small>
            {isPage
              ? "Page · "
              : memory.source === "public-submission"
                ? memory.author + " · "
                : ""}
            Edited{" "}
            <time dateTime={memory.updatedAt} title={memoryDate(memory.updatedAt, timeZone)}>
              {editedLabel(memory.updatedAt, timeZone)}
            </time>
          </small>
        </span>
      </button>
      {isPage ? (
        <span className="archive-date">—</span>
      ) : (
        <button
          className="archive-date"
          type="button"
          aria-label={(dated ? "Edit date for " : "Add date for ") + title}
          onClick={() => editDate(memory)}
        >
          {dated ? (
            <>
              <CalendarDays size={16} />
              <time dateTime={memory.memoryDate}>{dateLabel(memory.memoryDate)}</time>
            </>
          ) : (
            <>
              <CalendarPlus size={16} />
              Add date
            </>
          )}
        </button>
      )}
      <span className={"archive-status is-" + memory.status}>{states[memory.status]}</span>
      <span className="archive-visibility">
        {Visibility ? (
          <>
            <Visibility size={16} />
            {audience[memory.visibility]}
          </>
        ) : (
          "—"
        )}
      </span>
      <span className="archive-opens" aria-label={countLabel(memory.viewCount, "open")}>
        <Eye size={15} />
        {memory.viewCount.toLocaleString()}
      </span>
      <Actions memory={memory} open={open} copy={copy} />
    </div>
  );
}

export function MemoryView({
  data,
  editMemory,
  createMemory,
  fetchRows,
  saveMemoryDate,
  memoryPins,
  toggleMemoryPin,
  listContext,
  locationRef,
}) {
  const [list, setList] = useState(() => memoryFilters(location.search));
  const [editDate, setEditDate] = useState(null);
  const [result, setResult] = useState({ rows: [], total: 0 });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(true);
  const [revision, setRevision] = useState(0);
  const restore = useRef(history.state?.row || null);
  const rows = useRef(null);
  const { page, memoryYear } = list;
  const pageCount = Math.max(1, Math.ceil(result.total / pageSize));
  function change(patch) {
    restore.current = null;
    setMessage("");
    setList((current) => ({ ...current, page: 1, ...patch }));
    if (patch.page) window.scrollTo(0, 0);
  }
  function open(memory, section) {
    const state = { ...history.state, row: { id: memory.id, y: window.scrollY } };
    history.replaceState(state, "", location.href);
    listContext.current = { path: location.pathname + location.search, state };
    editMemory(memory.id, section);
  }
  async function copy(path) {
    try {
      await navigator.clipboard.writeText(
        new URL(path, data.settings.canonicalUrl || location.origin).href,
      );
      setMessage("Share link copied.");
    } catch {
      setMessage("Could not copy the link. Open the public page to copy its address.");
    }
  }
  useEffect(() => {
    const { q, page } = list;
    const path = "/admin/memory" + memoryQuery(list);
    const state = { route: "memory", row: restore.current };
    history.replaceState(state, "", path);
    locationRef.current = location.href;
    listContext.current = { path, state };
    const controller = new AbortController();
    setPending(true);
    setError("");
    const timer = setTimeout(
      async () => {
        try {
          const response = await fetchRows(memoryRequest(list), controller.signal);
          if (controller.signal.aborted) return;
          const last = Math.max(1, Math.ceil(response.total / pageSize));
          if (page > last) {
            setList((current) => ({ ...current, page: last }));
            return;
          }
          setResult(response);
        } catch (cause) {
          if (!controller.signal.aborted) setError(cause.message);
        }
        if (!controller.signal.aborted) setPending(false);
      },
      q ? 180 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [list, revision, listContext, locationRef, fetchRows]);
  useEffect(() => {
    if (pending || error || !restore.current) return;
    const { id, y } = restore.current;
    restore.current = null;
    const button = rows.current?.querySelector('[data-memory-id="' + CSS.escape(id) + '"]');
    window.scrollTo(0, y);
    if (button) {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "nearest" });
    } else setMessage("This memory is no longer on this page. Your filters are unchanged.");
  }, [result, pending, error]);
  const total = countLabel(result.total, "memory", "memories");
  const description = pending
    ? "Loading…"
    : error
      ? "Could not load memories"
      : total + (memoryYear === "missing" ? " without a date" : "");
  return (
    <EditorialLayout
      title="Memories"
      description={description}
      action={
        <Button type="button" onClick={() => createMemory()}>
          <Plus size={17} />
          New memory
        </Button>
      }
    >
      <section className="memory-library">
        <ListFilters
          {...{ list, change, pending }}
          pins={memoryPins}
          togglePin={toggleMemoryPin}
          refresh={() => setRevision((v) => v + 1)}
        />
        {error && <p role="alert">{error}</p>}
        {message && (
          <p className="library-notice" role="status">
            {message}
          </p>
        )}
        <div ref={rows} inert={pending} aria-busy={pending} className="archive-rows">
          <div className="archive-row archive-head" aria-hidden="true">
            <span>Memory</span>
            <span>Memory date</span>
            <span>Status</span>
            <span>Visibility</span>
            <span className="archive-opens">Opens</span>
          </div>
          {!error && !pending && !result.rows.length && (
            <p className="p-5">No matching memories.</p>
          )}
          {!error &&
            result.rows.map((memory) => (
              <MemoryRow
                key={memory.id}
                memory={memory}
                timeZone={data.settings.timezone}
                open={open}
                copy={copy}
                editDate={setEditDate}
              />
            ))}
        </div>
        {!error && (
          <div className="library-footer">
            <span aria-live="polite">
              {pending ? "Loading…" : total + " · " + page + " / " + pageCount}
            </span>
            {pageCount > 1 && (
              <>
                <Button
                  variant="outline"
                  disabled={pending || page <= 1}
                  onClick={() => change({ page: page - 1 })}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={pending || page >= pageCount}
                  onClick={() => change({ page: page + 1 })}
                >
                  Next
                </Button>
              </>
            )}
          </div>
        )}
        {editDate && (
          <MemoryDateDialog
            value={editDate.memoryDate}
            title={editDate.title || "Memory date"}
            onClose={() => setEditDate(null)}
            onSave={async (date) => {
              await saveMemoryDate(editDate, date);
              setMessage(date ? "Memory date saved." : "Memory date cleared.");
              setRevision((v) => v + 1);
            }}
          />
        )}
      </section>
    </EditorialLayout>
  );
}
