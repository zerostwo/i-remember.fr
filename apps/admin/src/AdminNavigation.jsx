import { useState, useEffect, useRef } from "react";
import { DropdownMenu, Tooltip } from "radix-ui";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  CornerDownLeft,
  FilePenLine,
  FileText,
  History,
  LogOut,
  NotebookText,
  PanelLeft,
  Pin,
  Search,
  Settings2,
  SquarePen,
  UserRound,
  X,
} from "lucide-react";
import { assetName, kinds, mediaKind, mediaThumbnailUrl } from "./media-model.js";
import { audience, states, draftQuery, missingQuery } from "./memory-filters.js";

function siteHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return "songqi.org";
  }
}
function age(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(value)) / 60000));
  if (!Number.isFinite(minutes)) return "";
  return minutes < 1
    ? "now"
    : minutes < 60
      ? minutes + "m"
      : minutes < 1440
        ? Math.floor(minutes / 60) + "h"
        : Math.floor(minutes / 1440) + "d";
}
function Thumbnail({ asset, Icon = NotebookText }) {
  const url = asset && mediaThumbnailUrl(asset);
  return (
    <span className="nav-thumbnail" aria-hidden="true">
      <Icon size={17} />
      {url?.startsWith("/uploads/") && (
        <img
          key={url}
          src={url}
          alt=""
          onError={(e) => {
            e.target.hidden = true;
          }}
        />
      )}
    </span>
  );
}
function NavItem({ compact, label, Icon, active, children, href, ...props }) {
  const Tag = href ? "a" : "button";
  const item = (
    <Tag
      className="workspace-item"
      {...(href ? { href, target: "_blank", rel: "noopener noreferrer" } : { type: "button" })}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      {...props}
    >
      <Icon size={18} />
      {!compact && (
        <>
          <span>{label}</span>
          {children}
        </>
      )}
    </Tag>
  );
  return compact ? (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{item}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="workspace-tip" side="right" sideOffset={6}>
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  ) : (
    item
  );
}

export function AdminSidebar({
  data,
  route,
  navigate,
  routes,
  openSearch,
  onLogout,
  createMemory,
  editMemory,
  pins,
  openList,
  collapsed: compact = false,
  toggleCollapsed,
  mobile = false,
  close,
}) {
  const [pinned, setPinned] = useState(true);
  const { archive, recent = [], settings } = data || {};
  const name = settings?.ownerName || settings?.account?.email || "Owner";
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const toggle = mobile ? "Close navigation" : compact ? "Expand sidebar" : "Collapse sidebar";
  return (
    <Tooltip.Provider delayDuration={250}>
      <aside
        className={[
          "workspace-nav",
          mobile ? "drawer-nav" : "admin-sidebar",
          compact ? "compact" : "",
        ].join(" ")}
        aria-label="Administration"
      >
        <div className="workspace-brand">
          {!compact && (
            <>
              <img src="/img/memory-eyes.svg" alt="" />
              <strong>{siteHost(settings?.canonicalUrl)}</strong>
            </>
          )}
          <button
            type="button"
            onClick={mobile ? close : toggleCollapsed}
            aria-label={toggle}
            title={toggle}
          >
            {mobile ? <X size={18} /> : <PanelLeft size={18} />}
          </button>
        </div>
        <nav aria-label="Workspace" className="workspace-scroll">
          <NavItem
            compact={compact}
            Icon={SquarePen}
            label="New memory"
            onClick={() => createMemory()}
          />
          <NavItem
            compact={compact}
            Icon={Search}
            label="Search"
            aria-keyshortcuts="Meta+K Control+K"
            onClick={(e) => openSearch(e.currentTarget)}
          >
            {!mobile && <kbd>⌘ K</kbd>}
          </NavItem>
          <div className="workspace-group">
            {!compact && <div className="workspace-caption">Workspace</div>}
            {routes
              .filter((r) => !r.hidden && r.id !== "settings")
              .map((r) => (
                <NavItem
                  key={r.id}
                  compact={compact}
                  Icon={r.icon}
                  label={r.label}
                  active={route === r.id}
                  onClick={() => navigate(r.id)}
                />
              ))}
          </div>
          {!compact && !!pins.length && (
            <div className="workspace-group">
              <button
                className="workspace-caption"
                type="button"
                onClick={() => setPinned(!pinned)}
                aria-expanded={pinned}
              >
                Pinned {pinned ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
              {pinned &&
                pins.map(({ query, label }) => {
                  const drafts = query === draftQuery;
                  const missing = query === missingQuery;
                  return (
                    <NavItem
                      key={query}
                      label={label}
                      title={label}
                      Icon={drafts ? FilePenLine : missing ? CalendarClock : Pin}
                      onClick={() => openList(query)}
                    >
                      <small>{drafts ? archive?.drafts : missing ? archive?.missing : null}</small>
                    </NavItem>
                  );
                })}
            </div>
          )}
          {!compact && !!recent.length && (
            <div className="workspace-group">
              <button
                className="workspace-caption"
                type="button"
                onClick={() => openList("?active=1&sort=updated_desc")}
              >
                Recently edited <History size={14} />
              </button>
              {recent.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="workspace-item recent-item"
                  title={m.title}
                  onClick={() => editMemory(m.id)}
                >
                  <Thumbnail asset={m.attachments[0]} />
                  <span>{m.title || m.excerpt || m.id}</span>
                  <time dateTime={m.updatedAt}>{age(m.updatedAt)}</time>
                </button>
              ))}
            </div>
          )}
        </nav>
        <footer>
          <NavItem compact={compact} Icon={ArrowUpRight} label="View site" href="/" />
          <NavItem
            compact={compact}
            Icon={Settings2}
            label="Settings"
            active={route === "settings"}
            onClick={() => navigate("settings")}
          />
          <hr />
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger
              className="workspace-item owner-menu"
              title={name}
              aria-label="Account menu"
            >
              <b>{initials}</b>
              {!compact && (
                <>
                  <span>{name}</span>
                  <ChevronsUpDown size={14} />
                </>
              )}
            </DropdownMenu.Trigger>
            <DropdownMenu.Content
              className="workspace-account"
              align={compact ? "end" : "center"}
              side={compact ? "right" : "top"}
              collisionPadding={8}
              sideOffset={6}
            >
              <DropdownMenu.Item onSelect={() => navigate("settings", "account")}>
                <UserRound size={16} />
                Account settings
              </DropdownMenu.Item>
              <DropdownMenu.Item onSelect={onLogout}>
                <LogOut size={16} />
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </footer>
      </aside>
    </Tooltip.Provider>
  );
}

function memorySubtitle(m) {
  const state = m.status === "published" ? audience[m.visibility] : states[m.status];
  const date =
    m.memoryDate &&
    new Date(m.memoryDate + "T00:00:00Z").toLocaleDateString("en-US", {
      dateStyle: "medium",
      timeZone: "UTC",
    });
  return [state, date].filter(Boolean).join("  ·  ");
}

export function Palette({
  panelRef,
  inputRef,
  close,
  data,
  navigate,
  routes,
  fetchRows,
  queryMedia,
  editMemory,
  editPage,
  createMemory,
  createPage,
  openList,
  openMedia,
}) {
  const [text, setText] = useState("");
  const [results, setResults] = useState(null);
  const [selected, setSelected] = useState(0);
  const query = text.trim();
  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const [memories, media] = await Promise.allSettled([
        fetchRows({ q: query, limit: 5, sort: "updated_desc" }, controller.signal),
        queryMedia({ q: query, limit: 5 }, controller.signal),
      ]);
      if (!controller.signal.aborted) {
        setSelected(0);
        setResults({ query, memories: memories.value?.rows, media: media.value?.data });
      }
    }, 160);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, fetchRows, queryMedia]);
  const matches = (label) => label.toLowerCase().includes(query.toLowerCase());
  const ready = query && results?.query === query;
  const groups = [];
  const commands = [
    { label: "New memory", Icon: SquarePen, run: () => createMemory() },
    { label: "New page", Icon: FilePenLine, run: createPage },
    ...routes
      .filter((r) => !r.hidden)
      .map((r) => ({ label: r.label, Icon: r.icon, run: () => navigate(r.id) })),
  ].filter((r) => matches(r.label));
  const memories = query ? (ready && results.memories) || [] : data?.recent || [];
  groups.push([
    query ? "Memories" : "Recently edited",
    memories
      .filter((m) => m.source !== "page")
      .map((m) => ({
        label: m.title || m.excerpt || m.id,
        detail: memorySubtitle(m),
        asset: m.attachments[0],
        action: m.status === "pending" ? "Resume" : "Edit",
        run: () => editMemory(m.id),
      })),
  ]);
  if (query)
    groups.push([
      "Pages",
      (data?.pages || [])
        .filter((page) => matches(page.title + " " + page.slug))
        .slice(0, 5)
        .map((page) => ({
          label: page.title,
          detail: page.slug,
          Icon: FileText,
          action: "Edit",
          run: () => editPage(page.slug),
        })),
    ]);
  if (ready && results.media)
    groups.push([
      "Media",
      results.media.map((asset) => ({
        label: assetName(asset),
        asset,
        Icon: FileText,
        detail:
          kinds[mediaKind(asset)] +
          "  ·  " +
          (asset.usageCount
            ? "Used in " + asset.usageCount + (asset.usageCount === 1 ? " place" : " places")
            : "Unused"),
        action: "Preview",
        run: () => openMedia("?asset=" + encodeURIComponent(asset.id)),
      })),
    ]);
  groups.push(["Actions", commands]);
  const options = groups.flatMap(([, rows]) => rows);
  function choose(item) {
    if (!item) return;
    close();
    item.run();
  }
  useEffect(() => {
    panelRef.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [selected, results, query, panelRef]);
  function keyDown(event) {
    if (event.nativeEvent.isComposing || !options.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      choose(options[selected]);
    } else if (["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      setSelected(
        (selected + (event.key === "ArrowUp" ? -1 : 1) + options.length) % options.length,
      );
    }
  }
  return (
    <div
      className="admin-spotlight-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="palette"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search admin"
      >
        <header>
          <Search size={22} />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Search memories, pages, media or actions"
            placeholder="Search memories, pages, media or actions…"
            aria-controls="palette-results"
            aria-expanded="true"
            autoComplete="off"
            maxLength={200}
            aria-activedescendant={options[selected] ? "palette-" + selected : undefined}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSelected(0);
            }}
            onKeyDown={keyDown}
          />
          <button aria-label="Close search" onClick={close}>
            Esc
          </button>
        </header>
        <div className="palette-scroll">
          <div role="status">
            {query && !ready
              ? "Searching…"
              : ready && (!results.media || !results.memories)
                ? "Some results could not be loaded."
                : !options.length
                  ? "No results found."
                  : ""}
          </div>
          <div id="palette-results" role="listbox" aria-label="Search results">
            {groups.map(
              ([title, rows]) =>
                rows.length > 0 && (
                  <div key={title} role="group" aria-label={title}>
                    <p>{title}</p>
                    {rows.map((item) => {
                      const index = options.indexOf(item);
                      return (
                        <button
                          key={index}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          id={"palette-" + index}
                          aria-selected={selected === index}
                          onPointerMove={(e) => {
                            if (e.pointerType === "mouse") setSelected(index);
                          }}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => choose(item)}
                        >
                          <Thumbnail asset={item.asset} Icon={item.Icon} />
                          <span>
                            {item.label}
                            {item.detail && <small>{item.detail}</small>}
                          </span>
                          <small>{item.action}</small>
                          {selected === index ? (
                            <CornerDownLeft size={14} />
                          ) : (
                            <ChevronRight size={14} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ),
            )}
          </div>
        </div>
        <footer>
          <span>↑ ↓ &nbsp; Move</span>
          <span>↵ &nbsp; Open</span>
          {query && (
            <button
              onClick={() => choose({ run: () => openList("?q=" + encodeURIComponent(query)) })}
            >
              All matching memories <ArrowRight size={13} />
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
