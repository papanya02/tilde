import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde6") ?? "";

function buildAuthLog(): string {
  const lines: string[] = [];
  const base = Date.UTC(2026, 11, 7, 20, 0, 0);
  const users = ["tilde0", "tilde1", "tilde2", "tilde5", "relay", "courier", "backupbot"];
  const hosts = ["10.42.0.5", "10.42.0.9", "10.42.0.12", "10.42.0.20", "192.168.44.7"];
  for (let i = 0; i < 58; i++) {
    const date = new Date(base + i * 2.7 * 60 * 1000);
    const stamp = date.toISOString().slice(0, 19).replace("T", " ").replace("Z", "");
    const user = users[i % users.length];
    const host = hosts[(i * 3) % hosts.length];
    if (i % 9 === 0) {
      lines.push(`${stamp} relay sshd[${400 + i}]: Failed password for ${user} from ${host} port ${40000 + i * 17} ssh2`);
      lines.push(`${stamp} relay sshd[${400 + i}]: event=HANDOFF status=denied user=${user} reason=expired-token`);
    } else if (i % 7 === 0) {
      lines.push(`${stamp} relay handoffd[417]: event=HANDOFF status=queued user=${user} rotation=${39 + (i % 3)}`);
    } else if (i % 5 === 0) {
      lines.push(`${stamp} relay relayd[288]: Accepted publickey for ${user} from ${host} port ${32000 + i} ssh2: ED25519 SHA256:${(i * 7919).toString(16).padStart(8, "0")}`);
    } else {
      lines.push(`${stamp} relay relayd[288]: session opened for user ${user} by (uid=0)`);
      lines.push(`${stamp} relay relayd[288]: heartbeat peers=3 queue=${(i * 13) % 11} latency=${8 + (i % 23)}ms status=ok`);
    }
  }
  lines.splice(
    37,
    0,
    "Dec 07 23:47:19 relay handoffd[417]: event=HANDOFF status=accepted user=tilde6 key=" +
      PASSWORD +
      " source=10.42.0.9 rotation=41",
  );
  return lines.slice(0, 78).join("\n") + "\n";
}

const level: LevelDefinition = {
  challenge: {
    id: "level-05",
    level: 5,
    account: "tilde5",
    title: "Log Whisper",
    difficulty: "intermediate",
    description:
      "The relay recorded a large number of authentication events. Most are routine. Some are failures. Exactly one record contains the accepted handover event.",
    story:
      "Relay logs were rotated, but not before the handoff happened. The service that accepted the handover wrote a single line into the live authentication log.",
    objectives: [
      "Locate the relay log files.",
      "Investigate authentication activity.",
      "Filter unrelated entries.",
      "Find the accepted handover event and extract the credential.",
    ],
    hints: [
      "Logs often contain a mixture of successful and unsuccessful events.",
      "Look for an event that represents an accepted handover rather than a failed attempt.",
      "The relevant event has a unique status marker. Text filtering can isolate it.",
    ],
    nextAccount: "tilde6",
    validation: withSecret([
      {
        kind: "file-read",
        path: "/var/log/relay/auth.log",
        label: "Inspect the live relay authentication log",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde5" });
    ensureDir(fs, "/var/log/relay", { mode: 0o755 });
    putFile(fs, "/var/log/relay/auth.log", buildAuthLog(), { mode: 0o644 });
    putFile(
      fs,
      "/var/log/relay/old-auth.log",
      `Dec 06 18:02:11 relay handoffd[390]: event=HANDOFF status=accepted user=tilde4 rotation=39
Dec 06 18:02:12 relay handoffd[390]: event=HANDOFF status=revoked user=tilde4 reason=rotation-complete
Dec 06 18:44:09 relay sshd[331]: Failed password for root from 10.42.0.77 port 50221 ssh2
Dec 06 19:01:55 relay relayd[288]: heartbeat peers=3 queue=0 latency=12ms status=ok
Dec 06 20:10:02 relay cron[311]: (root) CMD (logrotate /etc/logrotate.d/relay)
`,
      { mode: 0o600 },
    );
    putFile(
      fs,
      "/var/log/relay/debug.log",
      `Dec 07 23:40:00 relay handoffd[417]: debug config rotation=41 source=/var/cache/relay/source.key
Dec 07 23:40:01 relay handoffd[417]: debug waiting for queue
Dec 07 23:44:19 relay handoffd[417]: debug queue depth=1
Dec 07 23:47:19 relay handoffd[417]: debug handoff accepted, key emitted to ledger
Dec 07 23:48:00 relay handoffd[417]: debug idle
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/home/tilde5/notes", { owner: "tilde5", group: "tilde5" });
    putFile(
      fs,
      "/home/tilde5/notes/relay.txt",
      `Relay investigation
-------------------
The handoff daemon writes one structured event when it accepts a key.
Routine auth noise is written by relayd, not handoffd.
`,
      { owner: "tilde5", group: "tilde5", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde5" }) };
  },
};

export default level;
