import type { ArchiveData, VDirNode, VFileNode, VLinkNode, VNode } from "../../types/filesystem";
import type { VirtualSystem } from "../../types/system";
import type { UserManager } from "../users/UserManager";
import { COMMAND_NAMES } from "../commands";
import { joinPath } from "../filesystem/PathResolver";

export const MTIME = Date.UTC(2026, 11, 7, 22, 14, 0);

export interface Meta {
  owner?: string;
  group?: string;
  mode?: number;
  mtime?: number;
}

export function dirNode(name: string, meta: Meta = {}, children: Record<string, VNode> = {}): VDirNode {
  return {
    type: "dir",
    name,
    children,
    owner: meta.owner ?? "root",
    group: meta.group ?? "root",
    mode: meta.mode ?? 0o755,
    mtime: meta.mtime ?? MTIME,
  };
}

export function fileNode(name: string, content: string, meta: Meta = {}): VFileNode {
  return {
    type: "file",
    name,
    content,
    owner: meta.owner ?? "root",
    group: meta.group ?? "root",
    mode: meta.mode ?? 0o644,
    mtime: meta.mtime ?? MTIME,
  };
}

export function archiveNode(
  name: string,
  archive: ArchiveData,
  meta: Meta & { size?: number } = {},
): VFileNode {
  return {
    type: "file",
    name,
    content: "",
    archive,
    size: meta.size ?? 4096,
    owner: meta.owner ?? "root",
    group: meta.group ?? "root",
    mode: meta.mode ?? 0o644,
    mtime: meta.mtime ?? MTIME,
  };
}

export function linkNode(name: string, target: string, meta: Meta = {}): VLinkNode {
  return {
    type: "symlink",
    name,
    target,
    owner: meta.owner ?? "root",
    group: meta.group ?? "root",
    mode: meta.mode ?? 0o777,
    mtime: meta.mtime ?? MTIME,
  };
}

export function ensureDir(root: VDirNode, path: string, meta: Meta = {}): VDirNode {
  const parts = path.split("/").filter(Boolean);
  let current = root;
  let currentPath = "/";
  for (const part of parts) {
    currentPath = joinPath(currentPath, part);
    const existing = current.children[part];
    if (existing) {
      if (existing.type !== "dir") {
        throw new Error(`Cannot create directory over non-directory: ${currentPath}`);
      }
      current = existing;
      continue;
    }
    const created = dirNode(part, { mode: 0o755, ...meta });
    current.children[part] = created;
    current = created;
  }
  if (parts.length > 0) {
    current.owner = meta.owner ?? current.owner;
    current.group = meta.group ?? current.group;
    current.mode = meta.mode ?? current.mode;
    if (meta.mtime) current.mtime = meta.mtime;
  }
  return current;
}

export function putFile(root: VDirNode, path: string, content: string, meta: Meta = {}): VFileNode {
  const parts = path.split("/").filter(Boolean);
  const name = parts.pop();
  if (!name) throw new Error(`Invalid file path: ${path}`);
  const parent = ensureDir(root, "/" + parts.join("/"));
  const node = fileNode(name, content, meta);
  parent.children[name] = node;
  return node;
}

export function putNode(root: VDirNode, path: string, node: VNode): VNode {
  const parts = path.split("/").filter(Boolean);
  const name = parts.pop();
  if (!name) throw new Error(`Invalid path: ${path}`);
  const parent = ensureDir(root, "/" + parts.join("/"));
  node.name = name;
  parent.children[name] = node;
  return node;
}

export function putArchive(root: VDirNode, path: string, archive: ArchiveData, meta: Meta & { size?: number } = {}): VFileNode {
  const parts = path.split("/").filter(Boolean);
  const name = parts.pop();
  if (!name) throw new Error(`Invalid archive path: ${path}`);
  const parent = ensureDir(root, "/" + parts.join("/"));
  const node = archiveNode(name, archive, meta);
  parent.children[name] = node;
  return node;
}

export interface BaseFilesystemOptions {
  users: UserManager;
  currentUser: string;
  motd?: string;
}

const DEFAULT_MOTD = `TILDE NETWORK / NIGHT SHIFT
---------------------------
This machine is part of a decommissioned infrastructure network.
Sessions are recorded. Handover material is restricted to operators.

If you are reading this without instructions, you are already late.
`;

export function createBaseFilesystem(options: BaseFilesystemOptions): VDirNode {
  const { users, currentUser } = options;
  const root = dirNode("", { mode: 0o755 });

  for (const path of [
    "/bin",
    "/boot",
    "/dev",
    "/etc",
    "/home",
    "/lib",
    "/media",
    "/mnt",
    "/opt",
    "/proc",
    "/root",
    "/run",
    "/sbin",
    "/srv",
    "/sys",
    "/tmp",
    "/usr",
    "/usr/bin",
    "/usr/lib",
    "/usr/local",
    "/usr/local/bin",
    "/usr/local/sbin",
    "/usr/sbin",
    "/usr/share",
    "/var",
    "/var/backups",
    "/var/cache",
    "/var/lib",
    "/var/log",
    "/var/spool",
    "/var/tmp",
  ]) {
    ensureDir(root, path);
  }

  ensureDir(root, "/root", { owner: "root", group: "root", mode: 0o700 });
  ensureDir(root, "/tmp", { mode: 0o1777 });
  ensureDir(root, "/var/tmp", { mode: 0o1777 });

  root.children["bin"] = linkNode("bin", "usr/bin");
  root.children["sbin"] = linkNode("sbin", "usr/sbin");

  putFile(root, "/etc/os-release", `PRETTY_NAME="Debian GNU/Linux 12 (bookworm)"
NAME="Debian GNU/Linux"
VERSION_ID="12"
VERSION="12 (bookworm)"
VERSION_CODENAME=bookworm
ID=debian
HOME_URL="https://www.debian.org/"
SUPPORT_URL="https://www.debian.org/support"
BUG_REPORT_URL="https://bugs.debian.org/"
`);
  putFile(root, "/etc/hostname", "tilde\n");
  putFile(root, "/etc/hosts", "127.0.0.1\tlocalhost\n127.0.1.1\ttilde.local tilde\n10.42.0.53\thandoff.tilde.lan\n\n::1\tlocalhost ip6-localhost ip6-loopback\n");
  putFile(root, "/etc/debian_version", "12.5\n");
  putFile(root, "/etc/timezone", "Etc/UTC\n");
  putFile(root, "/etc/shells", "/bin/sh\n/bin/bash\n/usr/bin/bash\n");
  putFile(root, "/etc/motd", options.motd ?? DEFAULT_MOTD);
  putFile(root, "/etc/passwd", users.passwdText());
  putFile(root, "/etc/group", users.groupText());
  putFile(root, "/etc/nsswitch.conf", "passwd: files\ngroup: files\nhosts: files dns\n");
  putFile(root, "/etc/resolv.conf", "nameserver 10.42.0.2\nsearch tilde.lan\n");
  putFile(root, "/proc/mounts", "/dev/sda1 / ext4 rw,relatime 0 0\nproc /proc proc rw,nosuid,nodev,noexec,relatime 0 0\n");
  putFile(root, "/dev/null", "", { mode: 0o666 });
  putFile(root, "/dev/zero", "", { mode: 0o666 });
  putFile(root, "/var/log/syslog", `Dec 07 20:01:14 tilde systemd[1]: Started Journal Service.\nDec 07 20:01:15 tilde kernel: [    0.000000] Linux version 6.1.0-18-amd64\nDec 07 22:01:03 tilde cron[311]: (root) CMD (command -v debian-sa1 > /dev/null && debian-sa1 1 1)\n`);

  for (let i = 0; i < 16; i++) {
    const name = `tilde${i}`;
    const home = ensureDir(root, `/home/${name}`, {
      owner: name,
      group: name,
      mode: 0o700,
    });
    const meta = { owner: name, group: name, mode: 0o644 };
    home.children[".bashrc"] = fileNode(
      ".bashrc",
      `# ~/.bashrc: executed by bash(1) for non-login shells.\nexport PS1='\\u@\\h:\\w\\$ '\nalias ll='ls -alF'\nalias la='ls -A'\n`,
      meta,
    );
    home.children[".profile"] = fileNode(
      ".profile",
      `# ~/.profile: executed by the command interpreter for login shells.\nif [ -n "$BASH_VERSION" ]; then\n    if [ -f "$HOME/.bashrc" ]; then\n        . "$HOME/.bashrc"\n    fi\nfi\n`,
      meta,
    );
  }

  const usrBin = ensureDir(root, "/usr/bin");
  for (const name of COMMAND_NAMES) {
    const node = fileNode(name, "\x7fELF", { mode: 0o755 });
    node.size = 43_128;
    usrBin.children[name] = node;
  }
  const coreutils = ["bash", "dash", "sh", "lsblk", "login", "mount", "umount", "ping", "nc", "python3", "less", "nano", "vim", "openssl"];
  for (const name of coreutils) {
    const node = fileNode(name, "\x7fELF", { mode: 0o755 });
    node.size = 128_944;
    usrBin.children[name] = node;
  }

  putFile(
    root,
    "/home/guest/README",
    "Local client shell. Use `ssh user@tilde.local -p 2222` to connect.\n",
    { owner: "guest", group: "guest", mode: 0o644 },
  );

  const current = users.getUser(currentUser);
  if (current) {
    // Base snapshots are independent per account; mark the current operator's
    // login shell files as belonging to that account.
    const homeDir = root.children["home"];
    if (homeDir && homeDir.type === "dir") {
      const home = homeDir.children[currentUser];
      if (home) home.owner = currentUser;
    }
  }
  return root;
}

export interface DefaultSystemOptions {
  user: string;
  hostname?: string;
}

export function createDefaultSystem(options: DefaultSystemOptions): VirtualSystem {
  const user = options.user;
  const hostname = options.hostname ?? "tilde";
  return {
    processes: [
      { pid: 1, ppid: 0, user: "root", command: "/sbin/init", args: "splash", cpu: 0.0, mem: 0.1, vsz: 167_312, rss: 11_908, tty: "?", stat: "Ss", start: "20:01", time: "0:02" },
      { pid: 2, ppid: 0, user: "root", command: "[kthreadd]", args: "", cpu: 0.0, mem: 0.0, vsz: 0, rss: 0, tty: "?", stat: "S", start: "20:01", time: "0:00" },
      { pid: 311, ppid: 1, user: "root", command: "/usr/sbin/cron", args: "-f", cpu: 0.0, mem: 0.1, vsz: 34_488, rss: 3_024, tty: "?", stat: "Ss", start: "20:01", time: "0:00" },
      { pid: 312, ppid: 1, user: "root", command: "sshd: /usr/sbin/sshd", args: "-D [listener]", cpu: 0.0, mem: 0.3, vsz: 15_632, rss: 6_104, tty: "?", stat: "Ss", start: "20:01", time: "0:00" },
      { pid: 901, ppid: 312, user, command: "-bash", args: "", cpu: 0.0, mem: 0.2, vsz: 8_912, rss: 5_032, tty: "pts/0", stat: "Ss", start: "22:14", time: "0:00" },
    ],
    services: {
      "ssh.service": {
        name: "ssh.service",
        description: "OpenBSD Secure Shell server",
        status: "active",
        enabled: true,
        since: "2026-12-07 20:01:15",
        mainPid: 312,
        logs: [
          { timestamp: "2026-12-07 20:01:15", message: "Server listening on 0.0.0.0 port 22." },
        ],
      },
      "cron.service": {
        name: "cron.service",
        description: "Regular background program processing daemon",
        status: "active",
        enabled: true,
        since: "2026-12-07 20:01:15",
        mainPid: 311,
        logs: [{ timestamp: "2026-12-07 20:01:15", message: "Started Regular background program processing daemon." }],
      },
    },
    cron: [],
    network: {
      hostname,
      interfaces: [
        {
          name: "lo",
          state: "UP",
          mac: "00:00:00:00:00:00",
          mtu: 65536,
          addresses: [{ address: "127.0.0.1", prefix: 8 }],
        },
        {
          name: "eno1",
          state: "UP",
          mac: "52:54:00:8e:31:4a",
          mtu: 1500,
          addresses: [{ address: "10.42.0.17", prefix: 24 }],
        },
      ],
      routes: [
        { destination: "default", gateway: "10.42.0.1", dev: "eno1", metric: 100 },
        { destination: "10.42.0.0/24", dev: "eno1" },
      ],
      dnsServers: ["10.42.0.2"],
      dnsRecords: [
        { name: "tilde.local", address: "10.42.0.17" },
        { name: "tilde.lan", address: "10.42.0.17" },
      ],
      listeners: [
        { protocol: "tcp", address: "0.0.0.0", port: 22, process: "sshd", pid: 312, user: "root" },
      ],
      httpServices: [],
    },
    gitRepos: [],
  };
}
