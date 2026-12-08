import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde10") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-09",
    level: 9,
    account: "tilde9",
    title: "Process Trail",
    difficulty: "intermediate",
    description:
      "A background process handles handover requests. Its configuration is undocumented, but the process was started with a path. Follow the process information to its configuration and then to the key file.",
    story:
      "The handoff daemon is still running. Nobody documented where it reads its key. The process table remembers how it was started, even when the operators do not.",
    objectives: [
      "Inspect running processes.",
      "Identify the handover service.",
      "Investigate its process information.",
      "Locate its configuration file.",
      "Follow the configuration to the handover key.",
    ],
    hints: [
      "Background programs appear in the system process list.",
      "Process information can reveal how a program was started.",
      "Running processes often receive the path to their configuration as a command-line argument.",
    ],
    nextAccount: "tilde10",
    validation: withSecret([
      { kind: "command", name: "ps", label: "Inspect the running process table" },
      {
        kind: "file-read",
        path: "/etc/tilde/handoffd.conf",
        label: "Read the handoff daemon configuration",
      },
      {
        kind: "file-read",
        path: "/var/cache/handoffd/next.key",
        label: "Read the handover key",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde9" });
    ensureDir(fs, "/etc/tilde", { mode: 0o755 });
    putFile(
      fs,
      "/etc/tilde/handoffd.conf",
      `# handoffd configuration — rotation 41
# Managed by the night-shift automation. Do not edit manually.

[daemon]
listen=unix:/run/handoffd.sock
ledger=/var/log/handoffd/ledger.log
keyfile=/var/cache/handoffd/next.key
rotation=41
mode=strict
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/var/cache/handoffd", { mode: 0o755 });
    putFile(
      fs,
      "/var/cache/handoffd/next.key",
      `${PASSWORD}\n`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/var/cache/handoffd/old.key",
      `rotation-40-revoked\n`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/proc/417", { mode: 0o555 });
    putFile(
      fs,
      "/proc/417/cmdline",
      "handoffd --config /etc/tilde/handoffd.conf\n",
      { mode: 0o444 },
    );
    putFile(
      fs,
      "/proc/417/status",
      `Name:\thandoffd
Umask:\t0022
State:\tS (sleeping)
Tgid:\t417
Ngid:\t0
Pid:\t417
PPid:\t1
TracerPid:\t0
Uid:\t0\t0\t0\t0
Gid:\t0\t0\t0\t0
FDSize:\t32
Groups:\t0 38
NStgid:\t417
NSpid:\t417
Threads:\t1
SigQ:\t0/15695
SigPnd:\t0000000000000000
voluntary_ctxt_switches:\t18
nonvoluntary_ctxt_switches:\t2
`,
      { mode: 0o444 },
    );
    putFile(fs, "/proc/1/cmdline", "/sbin/init splash\n", { mode: 0o444 });
    putFile(fs, "/proc/311/cmdline", "/usr/sbin/cron -f\n", { mode: 0o444 });
    putFile(fs, "/proc/312/cmdline", "sshd: /usr/sbin/sshd -D [listener]\n", { mode: 0o444 });
    putFile(fs, "/proc/901/cmdline", "-bash\n", { mode: 0o444 });
    ensureDir(fs, "/var/log/handoffd", { mode: 0o755 });
    putFile(
      fs,
      "/var/log/handoffd/ledger.log",
      `Dec 07 23:40:00 tilde handoffd[417]: rotation 41 started
Dec 07 23:40:01 tilde handoffd[417]: configuration loaded from /etc/tilde/handoffd.conf
Dec 07 23:40:01 tilde handoffd[417]: waiting for handover request
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/home/tilde9/notes", { owner: "tilde9", group: "tilde9" });
    putFile(
      fs,
      "/home/tilde9/notes/process.txt",
      `Something is still running on this machine after the team left.
Start with the process table, then follow what the process was told.
`,
      { owner: "tilde9", group: "tilde9", mode: 0o644 },
    );

    const system = createDefaultSystem({ user: "tilde9" });
    system.processes.push({
      pid: 417,
      ppid: 1,
      user: "root",
      command: "handoffd",
      args: "--config /etc/tilde/handoffd.conf",
      cpu: 0.0,
      mem: 0.2,
      vsz: 18_944,
      rss: 4_768,
      tty: "?",
      stat: "Ss",
      start: "23:40",
      time: "0:00",
    });
    system.services["handoffd.service"] = {
      name: "handoffd.service",
      description: "TILDE handoff daemon",
      status: "active",
      enabled: true,
      since: "2026-12-07 23:40:00",
      mainPid: 417,
      configPath: "/etc/tilde/handoffd.conf",
      logs: [
        { timestamp: "2026-12-07 23:40:00", message: "Started TILDE handoff daemon." },
        { timestamp: "2026-12-07 23:40:01", message: "Configuration loaded from /etc/tilde/handoffd.conf" },
      ],
    };
    return { fs, system };
  },
};

export default level;
