const numeric = value => Number.isFinite(value) ? value : null;

function follows(priorTurn, turn, step) {
  return priorTurn === null || turn === null || turn === priorTurn + step;
}

export function trackWork(previous, agent, terminal, finished) {
  const state = finished ? "done" : agent.status;
  if (state !== "working" && state !== "blocked" && state !== "done") return null;
  const at = finished?.time ?? numeric(agent.since) ?? numeric(terminal?.status_ms);
  if (at === null) return null;
  const turn = numeric(terminal?.turn);
  const created = numeric(terminal?.created_ms);
  const prior = previous?.created === created && previous.at <= at ? previous : null;
  if (prior?.state === state && prior.at === at && prior.turn === turn) return prior;

  let worked = null;
  if (state === "working") {
    // A blocked run can resume; don't count the pause itself.
    worked = prior?.state === "blocked" && follows(prior.turn, turn, 0) ? prior.worked : 0;
  } else if (prior?.state === "working" && follows(prior.turn, turn, 1) && prior.worked !== null) {
    // The core increments turn each time it leaves Working. A larger jump
    // means we missed another run and can't attribute its time reliably.
    worked = prior.worked + at - prior.at;
  } else if (prior?.state === "blocked" && follows(prior.turn, turn, 0)) {
    worked = prior.worked;
  }
  return { state, at, turn, created, worked };
}

export function formatWork(ms) {
  if (!Number.isFinite(ms)) return "—";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  return `${h ? `${h}h` : ""}${h || m ? `${m}m` : ""}${seconds % 60}s`;
}

export function formatClock(ms) {
  if (!Number.isFinite(ms)) return "—";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const pad = n => String(n).padStart(2, "0");
  return `${h ? `${h}:${pad(m)}` : m}:${pad(seconds % 60)}`;
}
