export interface SshRequest {
  username: string;
  host: string;
  port: number;
}

export interface SshParseResult {
  request?: SshRequest;
  error?: string;
}

export function parseSshCommand(args: string[]): SshParseResult {
  let username = "guest";
  let host: string | undefined;
  let port = 22;
  let i = 0;
  while (i < args.length) {
    const arg = args[i];
    if (arg === "-p") {
      const value = args[++i];
      if (!value || !/^\d+$/.test(value)) return { error: "ssh: option requires an argument -- 'p'" };
      port = Number(value);
      i++;
      continue;
    }
    if (arg === "-l") {
      const value = args[++i];
      if (!value) return { error: "ssh: option requires an argument -- 'l'" };
      username = value;
      i++;
      continue;
    }
    if (arg === "-o") {
      i += 2;
      continue;
    }
    if (arg === "-v" || arg === "-4" || arg === "-6" || arg === "-q") {
      i++;
      continue;
    }
    if (arg === "--") {
      i++;
      continue;
    }
    if (arg.startsWith("-")) {
      return { error: `ssh: invalid option -- '${arg.slice(1)}'` };
    }
    if (!host) {
      if (arg.includes("@")) {
        const [user, hostname] = arg.split("@");
        if (user) username = user;
        host = hostname;
      } else {
        host = arg;
      }
    }
    i++;
  }
  if (!host) {
    return { error: "usage: ssh [user@]host [-p port]" };
  }
  if (!username) username = "guest";
  return { request: { username, host, port } };
}
