// Use the agent's published terminal title, not a transcript or progress message.
export function taskTitle(item) {
  if (typeof item.title !== "string") return null;
  const title = item.title.replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:\[\s*[!.]\s*\]|[✳✻✽✢✶✷●○⏳✋\u2800-\u28ff])\uFE0F?\s*)+/u, "").trim();
  if (!/\p{L}/u.test(title)) return null;
  if (/^(?:[~/\\]|[a-z]:[\\/]|\.{1,2}[\\/]|[\w.-]+@[\w.-]+(?:[:\s]|$))/i.test(title)) return null;
  const key = title.toLowerCase();
  const generic = [item.program?.name, item.program?.key, item.app, item.terminal, item.address,
    "terminal", "shell", "new session", "untitled"];
  return generic.some(value => value?.toLowerCase() === key) ? null : title;
}
