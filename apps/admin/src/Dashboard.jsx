import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  CalendarDays,
  ChevronRight,
  ChevronDown,
  CircleDotDashed,
  Eye,
  File,
  FilePenLine,
  Image,
  MessagesSquare,
  NotebookText,
  Video,
} from "lucide-react";
import { chartQuery, yearChart } from "./v1-dashboard.js";
import { draftQuery, missingQuery } from "./memory-filters.js";
import { mediaThumbnailUrl } from "./media-model.js";
import "./dashboard.css";

const number = (value) => value.toLocaleString("en-US");
const publishedQuery = "?active=1&status=published";

export function dashboardDate(timezone) {
  return new Date().toLocaleDateString("en-US", { dateStyle: "full", timeZone: timezone });
}

function Metrics({ archive, openList }) {
  const links = [
    [
      NotebookText,
      "Memories",
      archive.total,
      number(archive.published) + " published",
      "?active=1",
    ],
    [FilePenLine, "Drafts", archive.drafts, "Continue writing", draftQuery],
    [MessagesSquare, "From visitors", archive.visitors, "View submissions", "?active=1&visitors=1"],
    [Eye, "Lifetime opens", archive.opens, "Most opened", "?active=1&sort=views_desc"],
  ];
  return (
    <div className="archive-metrics">
      {links.map(([Icon, label, value, hint, query]) => (
        <button key={label} onClick={() => openList(query)}>
          <span>
            <Icon size={17} />
            {label}
          </span>
          <strong>
            {number(value)}
            <ChevronRight size={15} />
          </strong>
          <small>
            {hint}
            <ArrowRight size={13} />
          </small>
        </button>
      ))}
    </div>
  );
}

function Years({ archive, openList }) {
  const [added, setAdded] = useState(false);
  const [selectedYear, setSelectedYear] = useState(null);
  const [hover, setHover] = useState(null);
  const plot = useRef(null);
  const series = added ? archive.addedYears : archive.memoryYears;
  const { years, ticks, compact } = yearChart(series);
  const [scrollable, setScrollable] = useState(false);
  useLayoutEffect(() => {
    const node = plot.current;
    if (!node) return;
    const viewport = node.parentElement;
    const adjust = () => {
      setScrollable(viewport.scrollWidth > viewport.clientWidth);
      const selected = node.querySelector('[aria-pressed="true"]');
      viewport.scrollLeft = selected
        ? selected.offsetLeft - (viewport.clientWidth - selected.offsetWidth) / 2
        : viewport.scrollWidth;
    };
    adjust();
    const observer = new ResizeObserver(adjust);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [added, years.length]);
  const selection = years.find((item) => item.year === selectedYear);
  const show = years.find((item) => item.year === hover) ?? selection;
  const skip = Math.max(1, Math.ceil(years.length / 5));
  const openYear = (year, status) => openList(chartQuery(year, added, status));
  function move(e) {
    const items = [...plot.current.querySelectorAll("button:not(:disabled)")];
    const index = items.indexOf(e.target);
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[
      e.key
    ];
    if (next === undefined) return;
    e.preventDefault();
    setHover(null);
    items[Math.min(items.length - 1, Math.max(0, next))]?.focus();
  }
  return (
    <section className="archive-panel archive-years" onPointerLeave={() => setHover(null)}>
      <header>
        <h2>Memories by year</h2>
        <div className="year-mode" role="group" aria-label="Group by">
          {["Memory date", "Date added"].map((label, i) => (
            <button
              aria-pressed={added === !!i}
              key={label}
              onClick={() => {
                setSelectedYear(null);
                setHover(null);
                setAdded(!!i);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <div className="year-key">
        {show && <b>{show.year}</b>}
        {["Published", "Drafts"].map((label, i) => {
          const count = show?.[i ? "drafts" : "published"];
          const legend = (
            <>
              <i style={{ background: i ? "var(--gold)" : "var(--primary)" }} />
              {label}
              {show && " " + number(count)}
            </>
          );
          return count ? (
            <button key={label} onClick={() => openYear(show.year, i ? "pending" : "published")}>
              {legend}
            </button>
          ) : (
            <span key={label}>{legend}</span>
          );
        })}
      </div>
      {years.length ? (
        <div
          className="year-graph"
          style={{ "--axis": Math.max(3, number(ticks[0]).length + 1) + "ch" }}
        >
          <div className="year-lines" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t}>{number(t)}</span>
            ))}
          </div>
          <div className="year-window">
            <div
              className="year-bars"
              ref={plot}
              role="group"
              aria-label={compact ? "Years with entries" : "Years"}
              onKeyDown={move}
              style={{ "--buckets": years.length }}
            >
              {years.map((item, i) => {
                const { year, published, drafts } = item,
                  total = published + drafts;
                const sparse =
                  i === years.length - 1 ||
                  (i % skip === 0 && (i === 0 || years.length - i > skip / 2 + 1));
                return (
                  <button
                    key={year}
                    data-year={year}
                    disabled={!total}
                    aria-label={year + ", " + published + " published, " + drafts + " drafts"}
                    aria-pressed={selection?.year === year}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") setHover(total ? year : null);
                    }}
                    onFocus={() => setSelectedYear(year)}
                    onClick={(event) => {
                      if (event.nativeEvent.pointerType === "touch") setSelectedYear(year);
                      else openYear(year, event.target.dataset.status);
                    }}
                  >
                    <span
                      className="year-column"
                      style={{ height: (100 * total) / ticks[0] + "%" }}
                    >
                      {!!total && <b>{number(total)}</b>}
                      {!!drafts && (
                        <i
                          data-status="pending"
                          title={year + " · Drafts"}
                          style={{ flex: drafts, background: "var(--gold)" }}
                        />
                      )}
                      {!!published && (
                        <i
                          data-status="published"
                          title={year + " · Published"}
                          style={{ flex: published, background: "var(--primary)" }}
                        />
                      )}
                    </span>
                    <span className={sparse ? "year-tick sparse" : "year-tick"}>{year}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="year-empty">{archive.total ? "No memory dates yet" : "No memories yet"}</p>
      )}
      <footer>
        {selection ? (
          <button onClick={() => setSelectedYear(null)}>Clear year</button>
        ) : (
          <span className="year-summary">
            <CalendarDays size={15} />
            {number(added ? archive.total : archive.total - archive.missing)}{" "}
            {added ? "added" : "dated"}
            <span>memories</span>
            {series.length > 0 && (
              <label className={scrollable ? "year-jump overflowing" : "year-jump"}>
                <ChevronDown size={14} />
                <select
                  aria-label="Choose year"
                  value=""
                  onChange={(event) => {
                    const year = Number(event.target.value);
                    setHover(null);
                    setSelectedYear(year);
                    plot.current?.querySelector('[data-year="' + year + '"]')?.focus();
                  }}
                >
                  <option value="" disabled>
                    Choose year
                  </option>
                  {series.map((item) => (
                    <option key={item.year} value={item.year}>
                      {item.year} · {item.published + item.drafts}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </span>
        )}
        {selection ? (
          <button onClick={() => openYear(selection.year)}>
            Open {selection.year} <ArrowRight />
          </button>
        ) : (
          !added && (
            <button onClick={() => openList(missingQuery)}>
              Review {number(archive.missing)} missing {archive.missing === 1 ? "date" : "dates"}{" "}
              <ArrowRight />
            </button>
          )
        )}
      </footer>
    </section>
  );
}

function Visibility({ archive: { visibility, published }, openList }) {
  const rows = [
    ["Public", "var(--primary)"],
    ["Unlisted", "#84ccbc"],
    ["Private", "#b6a9e2"],
  ];
  let offset = 0;
  return (
    <section className="archive-panel visibility-panel">
      <header>
        <h2>Visibility</h2>
        <button aria-label="Open published memories" onClick={() => openList(publishedQuery)}>
          View published <ArrowRight size={14} />
        </button>
      </header>
      <div className="visibility-body">
        <button
          className="visibility-ring"
          title="View published memories"
          onClick={() => openList(publishedQuery)}
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {rows.map(([label, color]) => {
              const portion = published ? (visibility[label.toUpperCase()] * 100) / published : 0;
              const start = offset;
              offset += portion;
              const gap = portion === 100 ? 0 : Math.min(0.7, portion / 4);
              return (
                portion > 0 && (
                  <circle
                    key={label}
                    cx="50"
                    cy="50"
                    r="45"
                    fill="none"
                    pathLength="100"
                    strokeWidth="10"
                    stroke={color}
                    strokeDasharray={portion - gap + " 100"}
                    strokeDashoffset={-start}
                  />
                )
              );
            })}
            {!published && (
              <circle cx="50" cy="50" r="45" fill="none" strokeWidth="10" stroke="var(--border)" />
            )}
          </svg>
          <strong style={{ "--digits": number(published).length }}>{number(published)}</strong>
          Published
        </button>
        <div className="visibility-key">
          {rows.map(([label, color]) => {
            const count = visibility[label.toUpperCase()];
            return (
              <button
                key={label}
                onClick={() => openList(publishedQuery + "&visibility=" + label.toUpperCase())}
              >
                <i style={{ background: color }} />
                {label}
                <b>{number(count)}</b>
                <span>{published ? Math.round((count * 100) / published) : 0}%</span>
                <ChevronRight size={14} />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function MediaOverview({ media, openMedia }) {
  const tiles = [
    ["image", "Photos", Image],
    ["live", "Live Photos", CircleDotDashed],
    ["video", "Videos", Video],
    ["audio", "Audio", AudioLines],
    ["file", "Other files", File],
  ];
  return (
    <section className="archive-media">
      <header>
        <h2>
          <button onClick={() => openMedia("")}>
            Media library <ChevronRight size={17} />
          </button>
        </h2>
        <span>
          {number(media.total)} {media.total === 1 ? "file" : "files"}
        </span>
        <button onClick={() => openMedia("?unused=true")}>
          View {number(media.unused)} unused <ArrowRight size={14} />
        </button>
      </header>
      <div className="media-samples">
        {tiles.map(([kind, label, Icon]) => {
          const { count, sample } = media.kinds[kind];
          if (!count && kind === "file") return null;
          const src = sample && mediaThumbnailUrl(sample);
          return (
            <button key={kind} onClick={() => openMedia("?kind=" + kind)}>
              <span>
                <Icon size={32} />
                {src?.startsWith("/uploads/") && (
                  <img
                    key={src}
                    src={src}
                    alt=""
                    loading="lazy"
                    onError={(e) => {
                      e.target.hidden = true;
                    }}
                  />
                )}
              </span>
              <Icon size={17} />
              {label}
              <b>{number(count)}</b>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardView({ data, openList, openMedia }) {
  const archive = data.archive;
  if (!archive) return <p role="alert">Archive statistics unavailable.</p>;
  return (
    <div className="archive-dashboard">
      <p className="dashboard-date">{dashboardDate(data.settings.timezone)}</p>
      <Metrics archive={archive} openList={openList} />
      <div className="archive-charts">
        <Years archive={archive} openList={openList} />
        <Visibility archive={archive} openList={openList} />
      </div>
      <MediaOverview media={archive.media} openMedia={openMedia} />
    </div>
  );
}
