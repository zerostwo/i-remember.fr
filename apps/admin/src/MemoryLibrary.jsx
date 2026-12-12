import { useEffect, useRef, useState } from "react";
import {
  Ellipsis,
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
import { mediaKind } from "./MediaWorkspace.jsx";

const states = { all: "All", pending: "Draft", published: "Published", archived: "Archived" };
const audience = { PUBLIC: "Public", PRIVATE: "Private", UNLISTED: "Unlisted" };
const sorts = {
  newest: "Newest first",
  updated_desc: "Last edited",
  views_desc: "Most views",
  views_asc: "Fewest views",
};
const pageSize = 25;
function countLabel(count, singular, plural = singular + "s") {
  return count + " " + (count === 1 ? singular : plural);
}

function initialList() {
  const params = new URLSearchParams(location.search);
  return {
    page: Math.min(40001, Math.max(1, parseInt(params.get("page"), 10) || 1)),
    status: Object.hasOwn(states, params.get("status")) ? params.get("status") : "all",
    sort: Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "newest",
    long: params.get("long") === "1",
    visitors: params.get("visitors") === "1",
    q: params.get("q") || "",
  };
}

function Cover({ memory }) {
  const asset = memory.attachments[0];
  const kind = asset && mediaKind(asset);
  const Icon =
    memory.source === "page"
      ? FileText
      : { audio: Music2, video: Film, live: Image, image: Image }[kind] || NotebookPen;
  const src = kind === "image" || kind === "live" ? asset.url : asset?.metadata?.posterUrl;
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

function Title({ memory }) {
  return (
    <span className="memory-name">
      <strong>{memory.title || memory.excerpt}</strong>
      <small>
        {memory.source === "page" ? "Page" : memory.author}
        {memory.attachments.length > 0 &&
          " · " +
            (memory.attachments.length > 1
              ? memory.attachments.length + " files"
              : mediaKind(memory.attachments[0]))}
        {memory.excerpt && memory.excerpt !== memory.title && " · " + memory.excerpt}
      </small>
    </span>
  );
}

function State({ memory }) {
  const live = memory.status === "published";
  return (
    <span className={"memory-state is-" + memory.status}>
      {states[memory.status] || "Rejected"}
      {live && <small>{audience[memory.visibility]}</small>}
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

export function MemoryView({ data, editMemory, fetchRows, listContext, locationRef }) {
  const [list, setList] = useState(initialList);
  const [result, setResult] = useState({ rows: [], total: 0 });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(true);
  const [revision, setRevision] = useState(0);
  const restore = useRef(history.state?.row || null);
  const rows = useRef(null);
  const { page, sort, q, status, long, visitors } = list;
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
    const { page, sort, q, status, long, visitors } = list;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (page > 1) params.set("page", page);
    if (status !== "all") params.set("status", status);
    if (sort !== "newest") params.set("sort", sort);
    if (long) params.set("long", "1");
    if (visitors) params.set("visitors", "1");
    const path = "/admin/memory" + (params.size ? "?" + params : "");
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
          const response = await fetchRows(
            {
              status: status === "published" ? "NORMAL" : status.toUpperCase(),
              q: q.trim(),
              limit: pageSize,
              offset: (page - 1) * pageSize,
              sort,
              longForm: long,
              submissions: visitors,
            },
            controller.signal,
          );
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
  return (
    <section className="memory-library">
      <div className="library-tools">
        <div className="library-states" role="group" aria-label="Publication status">
          {Object.entries(states).map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={value === status}
              onClick={() => change({ status: value })}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="admin-workspace-search">
          <Search size={16} />
          <Input
            type="search"
            aria-label="Search memories"
            placeholder="Search memories"
            value={q}
            onChange={(event) => change({ q: event.target.value })}
          />
        </label>
      </div>
      <div className="library-options">
        <label>
          <input type="checkbox" checked={long} onChange={() => change({ long: !long })} />
          Long form
        </label>
        <label>
          <input
            type="checkbox"
            checked={visitors}
            onChange={() => change({ visitors: !visitors })}
          />
          Visitors
        </label>
        <select
          aria-label="Sort memories"
          value={sort}
          onChange={(e) => change({ sort: e.target.value })}
        >
          {Object.entries(sorts).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending}
          aria-label="Refresh views"
          title="Views count opens, including repeat visits"
          onClick={() => setRevision((x) => x + 1)}
        >
          <RefreshCw size={15} />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && (
        <p className="library-notice" role="status">
          {message}
        </p>
      )}
      <div ref={rows} inert={pending} aria-busy={pending} className="library-rows">
        {!error && !pending && !result.rows.length && <p className="p-5">No matching memories.</p>}
        {result.rows.map((memory) => (
          <div className="library-row" key={memory.id}>
            <button
              type="button"
              data-memory-id={memory.id}
              className="library-item"
              onClick={() => open(memory)}
            >
              <Cover memory={memory} />
              <Title memory={memory} />
              <State memory={memory} />
              <span className="memory-time">
                {memory.memoryDate && (
                  <time dateTime={memory.memoryDate}>Memory · {memory.memoryDate}</time>
                )}
                <small>Edited {memoryDate(memory.updatedAt, data.settings.timezone)}</small>
              </span>
              <span className="memory-views">{countLabel(memory.viewCount, "view")}</span>
            </button>
            <Actions memory={memory} open={open} copy={copy} />
          </div>
        ))}
      </div>
      <div className="library-footer">
        <span aria-live="polite">
          {pending
            ? "Loading…"
            : countLabel(result.total, "memory", "memories") + " · " + page + " / " + pageCount}
        </span>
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
      </div>
    </section>
  );
}

const shelves = [
  [
    "Continue writing",
    { status: "PENDING", sort: "updated_desc" },
    "?status=pending&sort=updated_desc",
  ],
  [
    "Recently edited · Published",
    { status: "NORMAL", sort: "updated_desc" },
    "?status=published&sort=updated_desc",
  ],
  ["Visitor submissions", { submissions: true }, "?visitors=1"],
  ["Most viewed", { status: "NORMAL", sort: "views_desc" }, "?status=published&sort=views_desc"],
];

export function DashboardView({ data, fetchRows, editMemory, openList }) {
  const [groups, setGroups] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(shelves.map(([, filter]) => fetchRows({ ...filter, limit: 5 }, controller.signal)))
      .then((results) => {
        if (!controller.signal.aborted) setGroups(results);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause.message);
      });
    return () => controller.abort();
  }, [fetchRows]);
  if (error) return <p role="alert">{error}</p>;
  return (
    <div className="writing-home">
      {shelves.map(([label, , query], index) => {
        const group = groups[index];
        const items = group?.rows.filter((item) => index !== 3 || item.viewCount).slice(0, 3);
        return (
          <section key={label}>
            <header>
              <h2>{label}</h2>
              <button onClick={() => openList(query)}>View all</button>
            </header>
            {items?.map((item) => (
              <button key={item.id} className="shelf-entry" onClick={() => editMemory(item.id)}>
                <Cover memory={item} />
                <Title memory={item} />
                <small>
                  {index === 3
                    ? countLabel(item.viewCount, "view")
                    : memoryDate(
                        index < 2 ? item.updatedAt : item.createdAt,
                        data.settings.timezone,
                      )}
                </small>
              </button>
            ))}
            {!items?.length && (
              <p>
                {!group
                  ? "Loading…"
                  : [
                      "No unfinished drafts.",
                      "No published memories.",
                      "No visitor submissions.",
                      "No views yet.",
                    ][index]}
              </p>
            )}
          </section>
        );
      })}
      <p>
        {countLabel(data.counts.pendingMemory, "draft")} · {data.counts.publishedMemory} published ·{" "}
        {countLabel(data.counts.attachments, "file")}
      </p>
    </div>
  );
}
