import type { Command, CommandContext } from "../shell/ExecutionContext";
import { fail, ok } from "../shell/ExecutionContext";
import type { ProcessInfo, ServiceState } from "../../types/system";
import { passwordFor } from "../../challenges/credentials";
import { fsFail, simpleError } from "./helpers";

const KERNEL = "6.1.0-18-amd64";

export const date: Command = {
  name: "date", usage: "date", description: "Print the simulated system date.",
  run() { return ok("Mon Dec 08 00:20:01 UTC 2026\n"); },
};

export const last: Command = {
  name: "last", usage: "last", description: "Show recent simulated login records.",
  run(ctx) {
    const auth = ctx.vfs.readRaw("/var/log/auth.log") ?? "";
    const rows = auth.split("\n").filter((line) => line.includes("Accepted") && line.includes(" for "));
    if (!rows.length) return ok("wtmp begins Mon Dec 08 00:00:00 2026\n");
    return ok(rows.map((row) => { const match = /Accepted \w+ for (\S+) from (\S+)/.exec(row); return match ? `${match[1].padEnd(12)} pts/1        ${match[2]}       Mon Dec 08 00:15   still logged in` : row; }).join("\n") + "\n");
  },
};

export const uname: Command = {
  name: "uname",
  usage: "uname [-a] [-s] [-n] [-r] [-m]",
  description: "Print system information.",
  run(ctx, args) {
    if (args.length === 0) return ok("Linux\n");
    let out = "";
    let unknown = false;
    for (const arg of args) {
      if (arg === "-a" || arg === "--all") {
        return ok(`Linux ${ctx.system.network.hostname} ${KERNEL} #1 SMP PREEMPT_DYNAMIC Debian 6.1.76-1 (2024-02-01) x86_64 GNU/Linux\n`);
      }
      if (arg === "-s") out += "Linux ";
      else if (arg === "-n") out += `${ctx.system.network.hostname} `;
      else if (arg === "-r") out += `${KERNEL} `;
      else if (arg === "-m") out += "x86_64 ";
      else if (arg === "-o") out += "GNU/Linux ";
      else unknown = true;
    }
    if (unknown) return simpleError("uname: invalid option");
    return ok(out.trimEnd() + "\n");
  },
};

export const hostname: Command = {
  name: "hostname",
  usage: "hostname [-f] [-s] [-I]",
  description: "Show the system host name.",
  run(ctx, args) {
    const host = ctx.system.network.hostname;
    if (args.includes("-f")) return ok(`${host}.local\n`);
    if (args.includes("-s")) return ok(`${host.split(".")[0]}\n`);
    if (args.includes("-I")) {
      const addresses = ctx.system.network.interfaces.flatMap((iface) =>
        iface.addresses.filter((a) => !a.address.startsWith("127.")).map((a) => a.address),
      );
      return ok(addresses.join(" ") + "\n");
    }
    return ok(`${host}\n`);
  },
};

function processUptime(index: number): string {
  return `0:0${(index % 9) + 1}`;
}

export const ps: Command = {
  name: "ps",
  usage: "ps aux | ps -ef",
  description: "Report a snapshot of running processes.",
  run(ctx, args) {
    const joined = args.join(" ");
    const busybox = joined.includes("aux") || args.includes("aux") || args.includes("a") || args.includes("x");
    const full = joined.includes("-ef") || args.includes("-e") || args.includes("-f");
    let rows = ctx.system.processes;
    if (!busybox && !full) {
      rows = rows.filter((p) => p.pid === 1 || p.user === ctx.user.name).slice(0, 6);
    }
    if (busybox) {
      let out = "USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n";
      for (const p of rows) {
        out += `${p.user.padEnd(8)} ${String(p.pid).padStart(6)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(p.vsz).padStart(6)} ${String(p.rss).padStart(5)} ${p.tty.padEnd(8)} ${p.stat.padEnd(4)} ${p.start.padEnd(5)} ${p.time.padStart(5)} ${p.command}${p.args ? " " + p.args : ""}\n`;
      }
      return ok(out);
    }
    let out = "UID          PID    PPID  C STIME TTY          TIME CMD\n";
    rows.forEach((p, index) => {
      out += `${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid).padStart(7)}  ${index % 3} ${p.start.padEnd(5)} ${p.tty.padEnd(10)} ${p.time.padStart(5)} ${p.command}${p.args ? " " + p.args : ""}\n`;
    });
    return ok(out);
  },
};

function normalizeUnit(name: string): string {
  return name.includes(".") ? name : `${name}.service`;
}

function serviceEntries(ctx: CommandContext): [string, ServiceState][] {
  return Object.entries(ctx.system.services);
}

function findService(ctx: CommandContext, unit: string): ServiceState | undefined {
  return ctx.system.services[normalizeUnit(unit)];
}

function servicePid(service: ServiceState): number {
  return service.mainPid ?? 814;
}

function timestamp(): string {
  const date = new Date(Date.UTC(2026, 11, 7, 22, 14, 0));
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function restartService(ctx: CommandContext, service: ServiceState): { message: string; code: number } {
  const config = service.configPath ? ctx.vfs.readRaw(service.configPath) : undefined;
  if (service.name === "archive-sync.service") {
    const retry = config ? /^retry_limit=(.+)$/m.exec(config)?.[1]?.trim() : undefined;
    const valid = Boolean(retry && /^[1-9]\d*$/.test(retry));
    const stamp = timestamp();
    if (!valid) {
      service.status = "failed";
      service.mainPid = undefined;
      service.since = stamp;
      service.logs.push({ timestamp: stamp, message: `Invalid configuration: retry_limit=${retry ?? "(missing)"}; expected positive integer.` });
      ctx.emit({ type: "service", service: service.name, status: "failed" });
      return { message: `Job for ${service.name} failed because its configuration is invalid.\nSee "journalctl -u ${service.name}" for details.\n`, code: 1 };
    }
    service.status = "active";
    service.mainPid = 612;
    service.since = stamp;
    service.logs.push({ timestamp: stamp, message: `Started Archive synchronization daemon with retry_limit=${retry}.` });
    ctx.emit({ type: "service", service: service.name, status: "active" });
    return { message: "Active: active (running)\n", code: 0 };
  }
  const keyMatch = config ? /^KeyFile=(.+)$/m.exec(config) : null;
  const configured = keyMatch ? keyMatch[1].trim() : service.keyFile ?? "";
  service.keyFile = configured;
  const keyExists = configured ? ctx.vfs.exists(configured) : false;
  const stamp = timestamp();

  if (!keyExists) {
    service.status = "failed";
    service.mainPid = undefined;
    service.since = stamp;
    service.logs.push({
      timestamp: stamp,
      message: `ExecStart failed: cannot open key file ${configured || "(none)"}: No such file or directory`,
    });
    ctx.emit({ type: "service", service: service.name, status: "failed" });
    return {
      message: `Job for ${service.name} failed because the control process exited with error code.\nSee "systemctl status ${service.name}" and "journalctl -xe" for details.\n`,
      code: 1,
    };
  }

  if (service.outputPath && service.secretKey) {
    const password = passwordFor(service.secretKey);
    if (password !== undefined && service.outputPath.startsWith("/run/")) {
      const root = ctx.vfs.identityFor("root");
      const parts = service.outputPath.split("/");
      parts.pop();
      const dir = parts.join("/") || "/";
      try {
        ctx.vfs.mkdir(dir, root, true);
      } catch {
        /* directory may already exist */
      }
      try {
        ctx.vfs.writeFile(service.outputPath, `${password}\n`, root, { mode: 0o644 });
      } catch {
        /* keep service state deterministic even if the path already exists */
      }
    }
  }
  service.status = "active";
  service.mainPid = 814;
  service.since = stamp;
  service.logs.push({ timestamp: stamp, message: `Started TILDE handover bridge.` });
  service.logs.push({
    timestamp: stamp,
    message: `Handover key generated at ${service.outputPath ?? "/run/tilde/bridge/next-password"}`,
  });
  ctx.emit({ type: "service", service: service.name, status: "active" });
  return { message: "Active: active (running)\n", code: 0 };
}

export const systemctl: Command = {
  name: "systemctl",
  usage: "systemctl status|restart|start|stop|is-active [unit]",
  description: "Control the systemd service manager (simulated).",
  run(ctx, args) {
    const verb = args[0];
    if (!verb) return fail("systemctl: missing command");
    if (verb === "list-units" || verb === "list-unit-files") {
      let out = "UNIT                  LOAD   ACTIVE SUB     DESCRIPTION\n";
      for (const [name, service] of serviceEntries(ctx)) {
        out += `${name.padEnd(21)} loaded ${service.status.padEnd(6)} ${service.status === "active" ? "running" : "failed"} ${service.description}\n`;
      }
      return ok(out);
    }
    const unitName = args[1];
    if (!unitName) return fail("systemctl: missing unit name");
    const service = findService(ctx, unitName);
    if (!service) {
      return simpleError(`Unit ${normalizeUnit(unitName)} could not be found.`);
    }
    if (verb === "status") {
      ctx.emit({ type: "service", service: service.name, status: service.status });
      const activeLine =
        service.status === "active"
          ? `     Active: active (running) since ${service.since}; 2h 4min ago`
          : service.status === "failed"
            ? `     Active: failed (Result: exit-code) since ${service.since}; 14min ago`
            : `     Active: inactive (dead)`;
      let out = `● ${service.name} - ${service.description}\n`;
      out += `     Loaded: loaded (/etc/systemd/system/${service.name}; enabled; preset: enabled)\n`;
      out += `${activeLine}\n`;
      if (service.status === "active") {
        out += `   Main PID: ${servicePid(service)} (tilde-bridge)\n`;
      } else if (service.status === "failed") {
        out += `    Process: ${servicePid(service)} ExecStart=/usr/local/lib/tilde/bridge --config ${service.configPath} (code=exited, status=1/FAILURE)\n`;
      }
      out += `        Logs: journalctl -u ${service.name}\n`;
      if (service.configPath) {
        out += `\nDec 07 22:14:07 tilde systemd[1]: ${service.name}: Scheduled restart job, restart counter is at 3.\n`;
      }
      return { stdout: out, code: service.status === "active" ? 0 : 3 };
    }
    if (verb === "reset-failed") {
      if (service.status === "failed") service.status = "inactive";
      service.logs.push({ timestamp: timestamp(), message: "Reset failed state." });
      ctx.emit({ type: "service", service: service.name, status: "inactive" });
      return ok();
    }
    if (verb === "restart" || verb === "start") {
      const result = restartService(ctx, service);
      return { stdout: result.message, code: result.code };
    }
    if (verb === "stop") {
      service.status = "inactive";
      service.mainPid = undefined;
      ctx.emit({ type: "service", service: service.name, status: "inactive" });
      return ok();
    }
    if (verb === "is-active") {
      return { stdout: `${service.status}\n`, code: service.status === "active" ? 0 : 3 };
    }
    if (verb === "is-enabled") {
      return { stdout: `${service.enabled ? "enabled" : "disabled"}\n`, code: service.enabled ? 0 : 1 };
    }
    if (verb === "enable" || verb === "disable") {
      service.enabled = verb === "enable";
      return ok();
    }
    return simpleError(`systemctl: unknown command '${verb}'`);
  },
};

export const journalctl: Command = {
  name: "journalctl",
  usage: "journalctl [-u unit] [--no-pager] [-n N]",
  description: "Query the systemd journal (simulated).",
  run(ctx, args) {
    let unit: string | undefined;
    let lines = 0;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "-u" || args[i] === "--unit") unit = normalizeUnit(args[++i] ?? "");
      else if (args[i].startsWith("--unit=")) unit = normalizeUnit(args[i].slice(7));
      else if (args[i] === "-n" || args[i] === "--lines") lines = Number(args[++i] ?? 0);
      else if (/^-n\d+$/.test(args[i])) lines = Number(args[i].slice(2));
    }
    let services = Object.values(ctx.system.services);
    if (unit) {
      services = services.filter((service) => service.name === unit);
      if (services.length === 0) return ok("-- No entries --\n");
    }
    const entries = services
      .flatMap((service) =>
        service.logs.map((log) => ({
          timestamp: log.timestamp,
          message: log.message,
          unit: service.name,
          pid: servicePid(service),
        })),
      )
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    let out = "-- Logs begin at Mon 2026-12-07 20:01:14 UTC, end at Tue 2026-12-08 00:22:41 UTC. --\n";
    const selected = lines > 0 ? entries.slice(-lines) : entries;
    for (const entry of selected) {
      out += `${entry.timestamp} tilde ${entry.unit}[${entry.pid}]: ${entry.message}\n`;
    }
    if (selected.length === 0) out += "-- No entries --\n";
    return ok(out);
  },
};

export const crontab: Command = {
  name: "crontab",
  usage: "crontab -l",
  description: "Inspect scheduled cron jobs.",
  run(ctx, args) {
    if (args.includes("-l")) {
      const entries = ctx.system.cron.filter((entry) => entry.user === ctx.user.name);
      if (entries.length === 0) return simpleError(`no crontab for ${ctx.user.name}`);
      return ok(entries.map((entry) => `${entry.schedule} ${entry.command}`).join("\n") + "\n");
    }
    if (args.includes("-e")) {
      return fail("crontab: editing is disabled in this simulated environment");
    }
    return fail("usage: crontab -l");
  },
};

export const ip: Command = {
  name: "ip",
  usage: "ip addr | ip route",
  description: "Show network interfaces and routing.",
  run(ctx, args) {
    const verb = args[0];
    const network = ctx.system.network;
    if (verb === "addr" || verb === "a" || verb === "address" || verb === "a/") {
      let out = "";
      network.interfaces.forEach((iface, index) => {
        const flags = iface.name === "lo" ? "<LOOPBACK,UP,LOWER_UP>" : "<BROADCAST,MULTICAST,UP,LOWER_UP>";
        out += `${index + 1}: ${iface.name}: ${flags} mtu ${iface.mtu} qdisc noqueue state ${iface.state === "UP" ? "UP" : "DOWN"} group default qlen 1000\n`;
        out += `    link/${iface.name === "lo" ? "loopback" : "ether"} ${iface.mac} brd ff:ff:ff:ff:ff:ff\n`;
        for (const address of iface.addresses) {
          out += `    inet ${address.address}/${address.prefix} scope ${iface.name === "lo" ? "host" : "global"} ${iface.name}\n`;
          out += `       valid_lft forever preferred_lft forever\n`;
        }
      });
      return ok(out);
    }
    if (verb === "route" || verb === "r" || verb === "ro") {
      let out = "default via 10.42.0.1 dev eno1 proto dhcp src 10.42.0.17 metric 100\n";
      for (const route of network.routes) {
        if (route.destination === "default") continue;
        out += `${route.destination} dev ${route.dev} proto kernel scope link src 10.42.0.17\n`;
      }
      return ok(out);
    }
    return fail("Usage: ip [ addr | route ]");
  },
};

export const ss: Command = {
  name: "ss",
  usage: "ss -tulpen",
  description: "Inspect listening sockets.",
  run(ctx, args) {
    const flags = args.join("");
    const showProcess = flags.includes("p") || flags.includes("e");
    const tcp = flags.includes("t") || !flags.includes("u");
    const udp = flags.includes("u");
    let out = "Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process\n";
    const listeners = ctx.system.network.listeners.filter((listener) => {
      if (listener.protocol === "tcp") return tcp;
      return udp;
    });
    for (const listener of listeners) {
      const local = `${listener.address}:${listener.port}`;
      out += `${listener.protocol.padEnd(5)} ${"LISTEN".padEnd(6)} 0      4096   ${local.padEnd(26)} ${"0.0.0.0:*".padEnd(18)}`;
      if (showProcess) {
        out += ` users:(("${listener.process}",pid=${listener.pid},fd=3))`;
      }
      out += "\n";
    }
    return ok(out);
  },
};

export const dig: Command = {
  name: "dig",
  usage: "dig [+short] name [type]",
  description: "Query the simulated DNS resolver.",
  run(ctx, args) {
    const short = args.includes("+short");
    const name = args.find((arg) => !arg.startsWith("+") && arg !== "@10.42.0.2" && !/^[A-Z]+$/.test(arg));
    if (!name) return fail("dig: missing name");
    const record = ctx.system.network.dnsRecords.find(
      (entry) => entry.name.toLowerCase() === name.toLowerCase(),
    );
    if (short) return ok(record ? `${record.address}\n` : "");
    let out = `\n; <<>> DiG 9.18.24 <<>> ${name}\n`;
    out += ";; global options: +cmd\n";
    out += ";; Got answer:\n";
    out += `;; ->>HEADER<<- opcode: QUERY, status: ${record ? "NOERROR" : "NXDOMAIN"}, id: 39481\n`;
    out += ";; flags: qr rd ra; QUERY: 1, ANSWER: " + (record ? 1 : 0) + ", AUTHORITY: 0, ADDITIONAL: 1\n\n";
    out += ";; OPT PSEUDOSECTION:\n; EDNS: version: 0, flags:; udp: 1232\n";
    out += ";; QUESTION SECTION:\n";
    out += `;${name}.\t\t\tIN\tA\n\n`;
    if (record) {
      out += ";; ANSWER SECTION:\n";
      out += `${name}.\t\t60\tIN\tA\t${record.address}\n\n`;
    }
    out += ";; Query time: 1 msec\n";
    out += ";; SERVER: 10.42.0.2#53(10.42.0.2) (UDP)\n";
    out += ";; WHEN: Tue Dec 08 00:22:41 UTC 2026\n";
    out += ";; MSG SIZE  rcvd: 61\n";
    return { stdout: out, code: record ? 0 : 9 };
  },
};

function resolveCurlHost(ctx: CommandContext, host: string): string | undefined {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return host;
  if (host === "localhost") return "127.0.0.1";
  if (host === ctx.system.network.hostname || host === `${ctx.system.network.hostname}.local`) {
    return ctx.system.network.interfaces.find((iface) => iface.name !== "lo")?.addresses[0]?.address;
  }
  const record = ctx.system.network.dnsRecords.find(
    (entry) => entry.name.toLowerCase() === host.toLowerCase(),
  );
  return record?.address;
}

export const curl: Command = {
  name: "curl",
  usage: "curl [-s] [-i] URL",
  description: "Transfer data from a simulated HTTP service.",
  run(ctx, args) {
    let includeHeaders = false;
    let url: string | undefined;
    for (const arg of args) {
      if (arg === "-s" || arg === "--silent") continue;
      else if (arg === "-i" || arg === "--include") includeHeaders = true;
      else if (arg === "-L" || arg === "--location") continue;
      else if (arg.startsWith("-")) return simpleError(`curl: option ${arg}: is unknown`);
      else if (!url) url = arg;
    }
    if (!url) return fail("curl: try 'curl --help' for more information");
    if (!/^https?:\/\//.test(url)) url = `http://${url}`;
    const match = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/[^\s]*)?$/.exec(url);
    if (!match) return simpleError("curl: (3) URL using bad/illegal format or missing URL");
    const [, scheme, host, portText, pathText] = match;
    if (scheme === "https") {
      return simpleError(`curl: (7) Failed to connect to ${host} port 443: Connection refused`);
    }
    const port = portText ? Number(portText) : 80;
    const path = pathText || "/";
    const address = resolveCurlHost(ctx, host);
    if (!address) return simpleError(`curl: (6) Could not resolve host: ${host}`);
    const service = ctx.system.network.httpServices.find(
      (entry) =>
        entry.port === port &&
        (entry.host === address || entry.host === "0.0.0.0" || entry.host === host),
    );
    if (!service) {
      return { ...simpleError(`curl: (7) Failed to connect to ${host} port ${port}: Connection refused`), code: 7 };
    }
    const cleaned = path.split("?")[0] || "/";
    const route = service.routes.find((entry) => entry.path === cleaned);
    ctx.emit({ type: "http", method: "GET", path: cleaned, status: route ? route.status ?? 200 : 404 });
    if (!route) {
      const body = "404 Not Found\n";
      return { stdout: includeHeaders ? "HTTP/1.1 404 Not Found\r\ncontent-type: text/plain\r\ncontent-length: 14\r\n\r\n" + body : body, code: 0 };
    }
    let body = route.body;
    if (route.secretKey) {
      const password = passwordFor(route.secretKey);
      if (password !== undefined) body = body.replace("{{SECRET}}", password);
    }
    const contentType = route.contentType ?? "text/plain";
    const status = route.status ?? 200;
    if (includeHeaders) {
      return ok(
        `HTTP/1.1 ${status} ${status === 200 ? "OK" : "Not Found"}\r\ncontent-type: ${contentType}\r\ncontent-length: ${new TextEncoder().encode(body).length}\r\nconnection: close\r\n\r\n${body}`,
      );
    }
    return ok(body);
  },
};
