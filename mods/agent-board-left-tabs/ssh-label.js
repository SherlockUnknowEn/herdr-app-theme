const isSSH = command => typeof command === "string" && /(?:^|[/\\])ssh(?:\.exe)?$/i.test(command);
const takesValue = new Set("BbcDEeFIiJLlmOoPpQRSWw".split(""));
const portNumber = value => /^\d{1,5}$/.test(value ?? "") && +value > 0 && +value <= 65535 ? String(+value) : null;

export function sshTarget(argv) {
  let destination;
  let port = null;
  let options = true;
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (options && arg === "--") { options = false; if (destination) break; continue; }
    if (options && arg.startsWith("-") && arg !== "-") {
      // Short options may be combined. Only options that take an argument
      // consume the next token; that token is not necessarily the host.
      for (let j = 1; j < arg.length; j++) {
        const flag = arg[j];
        if (!takesValue.has(flag)) continue;
        const value = arg.slice(j + 1) || argv[++i];
        if (flag === "p") port = portNumber(value) ?? port;
        if (flag === "o") port = portNumber(value?.match(/^port(?:\s*=\s*|\s+)(\d+)$/i)?.[1]) ?? port;
        break;
      }
      continue;
    }
    if (destination) break; // Remaining tokens are the remote command.
    destination = arg;
  }

  if (!destination) return null;
  if (destination.startsWith("ssh://")) {
    const uri = destination.match(/^ssh:\/\/(?:[^@/]+@)?(\[[\da-f:.%\w-]+\]|[\w.-]+)(?::(\d+))?\/?$/i);
    if (!uri) return null;
    destination = uri[1];
    port = portNumber(uri[2]) ?? port;
  }
  const host = destination.slice(destination.lastIndexOf("@") + 1);
  if (!/^(?:[\w.-]+|\[[\da-f:.%\w-]+\]|[\da-f:]+(?:%[\w.-]+)?)$/i.test(host) || host.startsWith("-")) return null;
  return { host, port };
}

export function sshLabel(pane, terminal) {
  if (!pane.terminal) return null;
  const foreground = terminal?.foreground;
  const command = foreground?.name || foreground?.argv?.[0];
  const args = Array.isArray(foreground?.argv) && isSSH(command || foreground.argv[0]) ? foreground.argv : null;
  // On older core snapshots only the title set by the local shell is available.
  const titleArgs = pane.title?.match(/[^\s]+/g);
  const known = isSSH(command) || isSSH(pane.program?.key) || (!command && isSSH(titleArgs?.[0]));
  if (!args && !known) return null;
  const target = sshTarget(args ?? (isSSH(titleArgs?.[0]) ? titleArgs : []));
  return { name: target?.host ?? "SSH", detail: target?.port ? `SSH · Port ${target.port}` : "SSH" };
}
