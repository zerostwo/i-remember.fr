export function mergeV1Dashboard(payload, dashboard) {
  if (!dashboard) return payload;
  return {
    ...payload,
    counts: {
      ...(payload.counts || {}),
      totalMemory: dashboard.totalMemories,
      pendingMemory: dashboard.pendingMemories,
      publishedMemory: dashboard.publishedMemories,
      archivedMemory: dashboard.archivedMemories,
      rejectedMemory: dashboard.rejectedMemories,
      users: dashboard.totalUsers,
      attachments: dashboard.archive?.media.total ?? payload.counts?.attachments,
    },
    archive: dashboard.archive,
  };
}

// Keep an empty year on the axis when dates are close together. For an
// unusually long archive, omit gaps instead of allocating thousands of ticks.
export function yearChart(rows) {
  const first = rows[0]?.year,
    last = rows.at(-1)?.year;
  const compact = last - first >= 60;
  const byYear = new Map(rows.map((item) => [item.year, item]));
  const years =
    !rows.length || compact
      ? rows
      : Array.from(
          { length: last - first + 1 },
          (_, i) => byYear.get(first + i) || { year: first + i, published: 0, drafts: 0 },
        );
  const peak = Math.max(1, ...years.map((y) => y.published + y.drafts));
  const magnitude = Math.max(1, 10 ** Math.floor(Math.log10(peak / 3)));
  const step = [1, 2, 3, 4, 5, 6, 8, 10].find((n) => n * magnitude * 3 >= peak) * magnitude;
  return { years, ticks: [step * 3, step * 2, step, 0], compact };
}

export function chartQuery(year, added, status) {
  const query = new URLSearchParams({ active: "1" });
  if (status) query.set("status", status);
  query.set(added ? "addedYear" : "memoryYear", String(year).padStart(4, "0"));
  return "?" + query;
}
