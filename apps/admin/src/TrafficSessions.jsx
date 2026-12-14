import { useEffect, useState } from "react";
import {
  ArrowDownRight,
  Bot,
  ChevronDown,
  Clock3,
  Globe,
  Monitor,
  Smartphone,
  Tablet,
  Waypoints,
} from "lucide-react";
import { Button } from "@i-remember/ui";
import "./traffic-sessions.css";

export const trafficZone = "America/Los_Angeles";
const time = new Intl.DateTimeFormat("en-US", {
  timeZone: trafficZone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const date = new Intl.DateTimeFormat("en-US", {
  timeZone: trafficZone,
  month: "short",
  day: "numeric",
  year: "numeric",
});
const zone = new Intl.DateTimeFormat("en-US", { timeZone: trafficZone, timeZoneName: "short" });
const countries = new Intl.DisplayNames(["en"], { type: "region" });
const locations = (r) =>
  [r.city, r.region, r.country && countries.of(r.country)].filter(Boolean).join(", ") ||
  "Location unknown";
const action = {
  entry: "Entry",
  reload: "Reload",
  resume: "Resumed",
  history: "Browser history",
  search: "Search result",
  link: "Internal link",
  galaxy: "Galaxy selection",
  menu: "Footer navigation",
  swipe: "Swiped to memory",
  arrow: "Navigation arrow",
  keyboard: "Keyboard navigation",
  close: "Closed memory",
  page: "Page request",
  open: "Memory opened",
  other: "Request",
  api: "API request",
  discovery: "Discovery request",
};
function duration(ms) {
  if (ms == null) return "—";
  if (ms < 1000) return "<1s";
  if (ms < 59950) return Math.round(ms / 100) / 10 + "s";
  const s = Math.round(ms / 1000);
  return [
    s >= 3600 && Math.floor(s / 3600) + "h",
    s >= 60 && (Math.floor(s / 60) % 60) + "m",
    (s % 60) + "s",
  ]
    .filter(Boolean)
    .join(" ");
}
function label(path, title) {
  if (/^\/(?:en|zh|fr)?\/?$/.test(path)) return "Home";
  return title || (path.endsWith("/legal") ? "Terms & privacy" : path);
}

function Journey({ request, row, refresh, onIp, onSource }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError("");
    setResult(null);
    const params = new URLSearchParams({ view: "sessions", session: row.id, page });
    request("/api/v1/traffic?" + params, { signal })
      .then((data) => {
        if (!signal.aborted) setResult(data);
      })
      .catch((err) => {
        if (!signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [request, row.id, page, refresh]);
  return (
    <div className="session-detail">
      <dl className="session-facts">
        <div>
          <dt>
            {row.ipSource === "visit"
              ? "Browser IP"
              : row.ipSource === "open"
                ? "Memory open IP"
                : "Request IP"}
          </dt>
          <dd>
            <button onClick={() => onIp(row.ip)}>
              {row.ip} <ArrowDownRight size={14} />
            </button>
          </dd>
        </div>
        <div>
          <dt>Estimated IP location</dt>
          <dd>{locations(row)}</dd>
        </div>
        <div>
          <dt>Entry source</dt>
          <dd>
            {row.source || row.referrer ? (
              <button onClick={() => onSource(row.source || row.referrer)}>
                {row.source || row.referrer} <ArrowDownRight size={14} />
              </button>
            ) : (
              "Direct / unknown"
            )}
          </dd>
        </div>
        <div>
          <dt>Device</dt>
          <dd>
            {[row.device, row.os, row.browser].filter(Boolean).join(" · ") ||
              row.agent ||
              "Unknown"}
          </dd>
        </div>
        {row.requestIp && row.requestIp !== row.ip && (
          <div className="session-entry-ip">
            <dt>Initial page request</dt>
            <dd>
              <button onClick={() => onIp(row.requestIp)}>
                {row.requestIp} <ArrowDownRight size={14} />
              </button>
              <small>
                {locations({
                  city: row.requestCity,
                  region: row.requestRegion,
                  country: row.requestCountry,
                })}
                {" · "}The page may have been prefetched or the network may have changed.
              </small>
            </dd>
          </div>
        )}
      </dl>
      <div className="journey-heading">
        <strong>Page history</strong>
        <span>
          <Clock3 size={14} />
          Visible time
        </span>
      </div>
      {row.visibleMs == null && (
        <p>
          Estimated from the IP and user agent after grouping requests less than 30 minutes apart.
          Time on page is unavailable.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {!result && !error && <p role="status">Loading page history…</p>}
      {result && (
        <ol className="session-steps">
          {result.rows.map((step) => {
            const when = new Date(step.at);
            const name = label(step.path, step.title);
            const tz = zone.formatToParts(when).find((p) => p.type === "timeZoneName")?.value;
            return (
              <li key={step.id}>
                <time dateTime={step.at}>
                  {time.format(when)}{" "}
                  <small>
                    {date.format(when)} · {tz}
                  </small>
                </time>
                <div className="session-destination">
                  <span>
                    {action[step.action] || step.action}
                    {step.visibleMs == null && " · " + step.status}
                  </span>
                  <strong>{name}</strong>
                  {step.path !== name && <small>{step.path}</small>}
                  {step.ipSource !== "request" && step.ip !== row.ip && (
                    <small>
                      {step.ip} · {locations(step)}
                    </small>
                  )}
                </div>
                <span className="session-length">{duration(step.visibleMs)}</span>
              </li>
            );
          })}
        </ol>
      )}
      {result && (page > 1 || result.more) && (
        <footer>
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Earlier
          </Button>
          <span>{page}</span>
          <Button variant="outline" disabled={!result.more} onClick={() => setPage(page + 1)}>
            Later
          </Button>
        </footer>
      )}
      <details className="session-technical">
        <summary>Request details</summary>
        <p>
          {[row.referrer, row.source, row.medium, row.campaign].filter(Boolean).join(" · ") ||
            "No referring domain or campaign"}
          <br />
          {row.userAgent || "User agent unavailable"}
        </p>
      </details>
    </div>
  );
}

export function TrafficSessions({ rows, request, refresh, onIp, onSource }) {
  const [opened, setOpened] = useState(null);
  return (
    <div className="session-table">
      <div className="session-columns">
        <span>Client & IP location</span>
        <span>Source</span>
        <span>Started · Los Angeles</span>
        <span>Steps</span>
        <span>Visible time</span>
      </div>
      {rows.map((row) => {
        const expanded = row.id === opened;
        const Icon = row.agent
          ? Bot
          : row.device === "Mobile"
            ? Smartphone
            : row.device === "Tablet"
              ? Tablet
              : row.device === "Desktop"
                ? Monitor
                : Globe;
        const start = new Date(row.at);
        return (
          <section key={row.id}>
            <button
              className="session-row"
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpened(expanded ? null : row.id)}
            >
              <span className="session-client">
                <i className={row.category === "ai" ? "is-agent" : ""}>
                  <Icon size={18} />
                </i>
                <span>
                  <b>{row.agent || row.browser || "Unknown client"}</b>
                  <small>{locations(row)}</small>
                </span>
              </span>
              <span>
                <b>{row.source || row.referrer || "Direct / unknown"}</b>
                <small>{row.ip}</small>
              </span>
              <span>
                <b>{time.format(start)}</b>
                <small>{date.format(start)}</small>
              </span>
              <span className="session-count">
                <Waypoints size={15} />
                {row.steps}
                <span>{row.steps === 1 ? " step" : " steps"}</span>
              </span>
              <span className="session-length">{duration(row.visibleMs)}</span>
              <ChevronDown size={16} />
            </button>
            {expanded && <Journey {...{ row, request, refresh, onIp, onSource }} />}
          </section>
        );
      })}
    </div>
  );
}
