import { useEffect, useState } from "react";
import { Bot, ChevronDown, Eye, FileText, Globe, RefreshCw, Search, X } from "lucide-react";
import { Button } from "@i-remember/ui";
import { EditorialLayout } from "./EditorialLayout.jsx";
import "./traffic.css";
import { TrafficSessions, trafficZone as timezone } from "./TrafficSessions.jsx";

const categories = {
  browser: "Browser",
  ai: "AI agent",
  crawler: "Crawler",
  tool: "HTTP tool",
  unknown: "Unknown",
};
const kinds = {
  page: "Page request",
  open: "Memory open",
  discovery: "Robots & sitemap",
  asset: "Resource",
  other: "Other request",
  api: "Public API",
};
const countries = new Intl.DisplayNames(["en"], { type: "region" });
const country = (code) => code && (countries.of(code) || code);
const format = (number) => number.toLocaleString("en-US");
const join = (...parts) => parts.filter(Boolean).join(" · ");
const defaults = {
  days: "7",
  category: "",
  kind: "",
  q: "",
  ip: "",
  dimension: "",
  value: "",
  page: 1,
};

function Ranking({ title, rows, filter }) {
  return (
    <section>
      <h2>{title}</h2>
      {rows.length === 0 && (
        <p>
          {title === "Countries"
            ? "No country headers received from a trusted proxy."
            : "No data reported"}
        </p>
      )}
      {rows.map(({ dimension, label, total }) => (
        <button
          key={label}
          type="button"
          onClick={() => filter(label)}
          style={{ "--share": (total / rows[0].total) * 100 + "%" }}
        >
          <span>{dimension === "countries" ? country(label) : label}</span>
          <strong>{format(total)}</strong>
        </button>
      ))}
    </section>
  );
}

function Event({ row, timezone, onIp, onSource }) {
  const location = join(row.city, row.region, country(row.country));
  const date = new Date(row.at);
  const stamp = (options) => date.toLocaleString("en-US", { timeZone: timezone, ...options });
  return (
    <details className="traffic-event">
      <summary>
        <span>
          <b>
            {stamp({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })}
          </b>
          <small>{stamp({ month: "short", day: "numeric", year: "numeric" })}</small>
        </span>
        <span>
          <b className={row.category === "ai" ? "agent-label" : ""}>
            {row.agent || row.browser || categories[row.category]}
          </b>
          <small>{join(row.device, row.os) || categories[row.category]}</small>
        </span>
        <span>
          <b>{row.ip}</b>
          <small>{location || "Unknown location"}</small>
        </span>
        <span>
          <b>{row.source || row.referrer || "Direct / unknown"}</b>
          <small>{row.source ? "Campaign" : row.referrer ? "Referrer" : "No referrer"}</small>
        </span>
        <span>
          <b>{row.title || row.path}</b>
          <small>{join(kinds[row.kind], row.status)}</small>
        </span>
        <ChevronDown size={16} />
      </summary>
      <div className="traffic-detail">
        <dl>
          {[
            ["IP address", row.ip],
            ["Estimated IP location", location],
            ["Client", join(categories[row.category], row.agent, row.browser, row.os, row.device)],
            ["Request", join(row.method + " " + row.path, row.status)],
            ["Memory", row.title],
            ["Referrer", row.referrer],
            ["UTM source", row.source],
            ["UTM medium", row.medium],
            ["UTM campaign", row.campaign],
            ["User agent", row.userAgent],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
        <div className="traffic-links">
          <Button size="sm" variant="outline" onClick={() => onIp(row.ip)}>
            All activity from this IP
          </Button>
          {(row.source || row.referrer) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSource(row.source || row.referrer)}
            >
              All activity from this source
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}

export default function Traffic({ request }) {
  const [view, setView] = useState("sessions");
  const sessions = view === "sessions";
  function switchView(next) {
    if (next === view) return;
    setView(next);
    setData(null);
    change({ kind: "", dimension: "", value: "" });
  }
  const [filters, setFilters] = useState(defaults);
  const [search, setSearch] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  function change(values) {
    if ("q" in values) setSearch(values.q);
    setFilters((current) => ({ ...current, page: 1, ...values }));
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setError("");
    request("/api/v1/traffic?" + new URLSearchParams({ ...filters, view }), { signal })
      .then((result) => {
        if (!signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [request, filters, refresh, view]);

  const select = (key, label, choices) => (
    <select
      aria-label={label}
      value={filters[key]}
      onChange={(e) => change({ [key]: e.target.value })}
    >
      {Object.entries(choices).map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );
  const active = filters.dimension || filters.ip || filters.q || filters.category || filters.kind;
  const clear = { ...defaults, days: filters.days };
  const pages = data && Math.ceil(data.events / data.pageSize);

  return (
    <EditorialLayout
      title="Traffic"
      description="Browse visits, page history and individual requests."
      action={
        <>
          {select("days", "Time range", {
            1: "Last 24 hours",
            7: "Last 7 days",
            30: "Last 30 days",
            all: "All time",
          })}
          <Button
            variant="outline"
            aria-label="Refresh traffic"
            disabled={busy}
            onClick={() => setRefresh((x) => x + 1)}
          >
            <RefreshCw size={16} />
          </Button>
        </>
      }
    >
      <div className="traffic" aria-busy={busy}>
        <div className="traffic-toolbar">
          <div className="traffic-tabs" role="group" aria-label="Traffic view">
            <button aria-pressed={sessions} onClick={() => switchView("sessions")}>
              Sessions
            </button>
            <button aria-pressed={!sessions} onClick={() => switchView("requests")}>
              Requests
            </button>
          </div>
          <form
            className="traffic-controls"
            onSubmit={(e) => {
              e.preventDefault();
              change({ q: search.trim() });
            }}
          >
            <label>
              <input
                aria-label="Search traffic"
                type="search"
                placeholder={
                  sessions ? "Search IP, source, client or page" : "IP, path, source or client"
                }
                maxLength={100}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (!e.target.value && filters.q) change({ q: "" });
                }}
              />
              <button aria-label="Search traffic" type="submit">
                <Search size={17} />
              </button>
            </label>
            {select("category", "Client type", { "": "All clients", ...categories })}
            {!sessions && select("kind", "Event type", { "": "All events", ...kinds })}
            {active && (
              <button type="button" onClick={() => change(clear)}>
                <X size={15} />
                Reset
              </button>
            )}
          </form>
        </div>
        {error && <p role="alert">{error}</p>}
        {data && !data.enabled && <p>Traffic recording is disabled.</p>}
        {!sessions && data && !error && (
          <>
            <div className="traffic-metrics">
              {[
                [Globe, "Distinct IPs", data.ips],
                [FileText, "Page loads", data.pages],
                [Eye, "Memory opens", data.opens],
                [Bot, "AI requests", data.ai],
              ].map(([Icon, label, value]) => (
                <div key={label}>
                  <span>
                    <Icon size={17} />
                    {label}
                  </span>
                  <strong>{format(value)}</strong>
                </div>
              ))}
            </div>
            <div className="traffic-rankings">
              {[
                ["sources", "Top sources"],
                ["countries", "Countries"],
                ["agents", "Agents & crawlers"],
              ].map(([key, title]) => (
                <Ranking
                  key={key}
                  title={title}
                  rows={data.top.filter((item) => item.dimension === key)}
                  filter={(value) => change({ dimension: key, value })}
                />
              ))}
            </div>
          </>
        )}
        {filters.dimension && (
          <button className="traffic-ip" onClick={() => change({ dimension: "", value: "" })}>
            {filters.dimension === "countries" ? country(filters.value) : filters.value}
            <X size={15} />
          </button>
        )}
        {filters.ip && (
          <button className="traffic-ip" onClick={() => change({ ip: "" })}>
            {filters.ip}
            <X size={15} />
          </button>
        )}
        {!data && busy && <p role="status">Loading traffic…</p>}
        {data && !error && (
          <>
            <header>
              <h2>
                {format(data.events)} {sessions ? "session" : "event"}
                {data.events === 1 ? "" : "s"}
              </h2>
              <span>Los Angeles · Pacific time</span>
            </header>
            {sessions && data.rows.length ? (
              <TrafficSessions
                key={JSON.stringify(filters)}
                rows={data.rows}
                request={request}
                refresh={refresh}
                onIp={(ip) => change({ ...defaults, days: "all", ip })}
                onSource={(value) =>
                  change({ ...defaults, days: "all", dimension: "sources", value })
                }
              />
            ) : (
              <div className="traffic-list" key={JSON.stringify(filters)}>
                {data.rows.length ? (
                  <>
                    <div className="traffic-labels">
                      <span>Time</span>
                      <span>Client</span>
                      <span>IP & estimated location</span>
                      <span>Source</span>
                      <span>Destination</span>
                    </div>
                    {data.rows.map((row) => (
                      <Event
                        key={row.id}
                        row={row}
                        timezone={timezone}
                        onIp={(ip) => change({ ...defaults, days: "all", ip })}
                        onSource={(value) =>
                          change({ ...defaults, days: "all", dimension: "sources", value })
                        }
                      />
                    ))}
                  </>
                ) : (
                  <p>{active ? "No matching activity." : "No activity recorded in this period."}</p>
                )}
              </div>
            )}
            {(pages > 1 || filters.page > 1) && (
              <footer>
                <Button
                  variant="outline"
                  disabled={busy || filters.page <= 1}
                  onClick={() => change({ page: filters.page - 1 })}
                >
                  Previous
                </Button>
                <span>
                  {filters.page} / {pages}
                </span>
                <Button
                  variant="outline"
                  disabled={busy || filters.page >= pages}
                  onClick={() => change({ page: filters.page + 1 })}
                >
                  Next
                </Button>
              </footer>
            )}
          </>
        )}
        {sessions ? (
          <p>
            Sessions follow a browser tab and restart after 30 minutes away. Visible time pauses in
            the background. A dash means the client did not report a duration. Requests without
            timing are grouped by IP and user agent. IP locations are approximate and may reflect a
            proxy or network provider.
          </p>
        ) : (
          <p>
            Records are kept indefinitely. Page loads count successful GET requests. Memory opens
            are reported separately by the site. Client labels come from user agents and can be
            imitated. An IP address can be shared.
          </p>
        )}
      </div>
    </EditorialLayout>
  );
}
