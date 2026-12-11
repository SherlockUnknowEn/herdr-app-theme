// Herdr supplies a tab's actual working start, in epoch milliseconds.
export function elapsed(since, now) {
  if (!Number.isFinite(since)) return "—";
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const pad = n => String(n).padStart(2, "0");
  return `${hours ? `${hours}:${pad(minutes)}` : minutes}:${pad(seconds % 60)}`;
}
