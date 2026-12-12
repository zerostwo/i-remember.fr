import { useState } from "react";

export const states = {
  all: "All statuses",
  pending: "Draft",
  published: "Published",
  archived: "Archived",
  rejected: "Rejected",
};
export const audience = { PUBLIC: "Public", PRIVATE: "Private", UNLISTED: "Unlisted" };
export const sorts = {
  updated_desc: "Last edited",
  newest: "Newest first",
  views_desc: "Most opens",
  views_asc: "Fewest opens",
};
export const pageSize = 25;

const year = (value) => (/^\d{4}$/.test(value) && value !== "0000" ? value : "");

export function memoryFilters(search = "") {
  const params = new URLSearchParams(search);
  const status = Object.hasOwn(states, params.get("status")) ? params.get("status") : "all";
  const visibility = (params.get("visibility") || "").toUpperCase();
  const memoryYear = params.get("memoryYear");
  return {
    page: Math.min(40001, Math.max(1, parseInt(params.get("page"), 10) || 1)),
    status,
    active:
      !["archived", "rejected"].includes(status) && ["1", "true"].includes(params.get("active")),
    sort: Object.hasOwn(sorts, params.get("sort")) ? params.get("sort") : "newest",
    long: params.get("long") === "1",
    visitors: ["1", "0"].includes(params.get("visitors")) ? params.get("visitors") : "",
    visibility: Object.hasOwn(audience, visibility) ? visibility : "all",
    memoryYear: memoryYear === "missing" ? memoryYear : year(memoryYear),
    addedYear: year(params.get("addedYear")),
    q: params.get("q") || "",
  };
}

export function memoryQuery({
  active,
  status,
  visibility,
  visitors,
  memoryYear,
  addedYear,
  long,
  sort,
  q,
  page,
}) {
  const params = new URLSearchParams();
  if (active) params.set("active", "1");
  if (status !== "all") params.set("status", status);
  if (visibility !== "all") params.set("visibility", visibility);
  if (visitors) params.set("visitors", visitors);
  if (memoryYear) params.set("memoryYear", memoryYear);
  if (addedYear) params.set("addedYear", addedYear);
  if (long) params.set("long", "1");
  if (sort !== "newest") params.set("sort", sort);
  if (q) params.set("q", q);
  if (page > 1) params.set("page", page);
  return params.size ? "?" + params : "";
}

export function memoryRequest(list) {
  return {
    status: list.status === "published" ? "NORMAL" : list.status.toUpperCase(),
    visibility: list.visibility,
    q: list.q.trim(),
    limit: pageSize,
    offset: (list.page - 1) * pageSize,
    sort: list.sort,
    longForm: list.long,
    ...(list.visitors && { submissions: list.visitors === "1" ? "true" : "exclude" }),
    ...(list.active && { active: true }),
    ...(list.memoryYear && { memoryYear: list.memoryYear }),
    ...(list.addedYear && { addedYear: list.addedYear }),
  };
}

export function memoryPin(list) {
  const { active, status, visibility, visitors, memoryYear, addedYear, long, sort, q } = list;
  const labels = [
    q.trim(),
    memoryYear === "missing" ? "Missing dates" : memoryYear,
    addedYear && "Added " + addedYear,
    status === "pending" ? "Drafts" : status !== "all" && states[status],
    audience[visibility],
    visitors && (visitors === "1" ? "Visitors" : "Non-visitors"),
    long && "Long form",
    (sort === "views_desc" || sort === "views_asc") && sorts[sort],
  ].filter(Boolean);
  const label = labels.join(" · ") || (active ? "Active memories" : sorts[sort]);
  return { query: memoryQuery({ ...list, page: 1, q: q.trim() }), label };
}

const pinKey = "songqi-admin:memory-pins";
export const draftQuery = "?active=1&status=pending&sort=updated_desc";
export const missingQuery = "?active=1&memoryYear=missing&sort=updated_desc";
const defaultPins = [draftQuery, missingQuery];

function readPins() {
  let queries;
  try {
    queries = JSON.parse(localStorage.getItem(pinKey));
  } catch {
    // Browsers with storage disabled still support pins for the session.
  }
  if (!Array.isArray(queries)) queries = defaultPins;
  return queries
    .filter((query) => typeof query === "string" && query.startsWith("?"))
    .map((query) => memoryPin(memoryFilters(query)))
    .filter((pin) => pin.query);
}

export function useMemoryPins() {
  const [pins, setPins] = useState(readPins);
  function togglePin(pin) {
    const hasPin = pins.some((p) => p.query === pin.query);
    const next = hasPin ? pins.filter((p) => p.query !== pin.query) : [...pins, pin];
    setPins(next);
    try {
      localStorage.setItem(pinKey, JSON.stringify(next.map((p) => p.query)));
    } catch {
      // Keep the in-memory selection.
    }
  }
  return [pins, togglePin];
}
