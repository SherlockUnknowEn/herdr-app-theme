// Herdr's UI can already have seen a completion while the core still reports it.
export function completion(agent, terminal) {
  const raw = terminal?.status;
  const reported = typeof raw === "string" ? raw : raw?.state ?? terminal?.report?.state;
  if (agent.status !== "done" && !(agent.status === "idle" && reported === "done")) return null;
  const time = [agent.since, terminal?.status_ms].find(Number.isFinite);
  return { time: time ?? null, key: time === undefined ? null : JSON.stringify([agent.address, time]) };
}

export function newestCompletionFirst(a, b) {
  // Unfinished idle entries come last; ties keep the underlying pane order.
  return Number(Boolean(b.finished)) - Number(Boolean(a.finished))
    || (b.finished?.time ?? 0) - (a.finished?.time ?? 0);
}
