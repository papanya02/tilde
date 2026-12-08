import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde13") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-12",
    level: 12,
    account: "tilde12",
    title: "The Clockwork Job",
    difficulty: "advanced",
    description:
      "A scheduled maintenance job runs periodically. It gathers a handover token and writes the latest result into a temporary location. The schedule is documented; the output path is not.",
    story:
      "Cron has been quietly running the rotation script long after the operators left. The script still works, and the latest token is still on disk.",
    objectives: [
      "Inspect scheduled jobs.",
      "Identify the relevant maintenance task.",
      "Inspect the script being executed.",
      "Understand where its output is stored.",
      "Read the current generated key.",
    ],
    hints: [
      "Linux can execute commands automatically on a schedule.",
      "Scheduled jobs often reference shell scripts.",
      "Investigate where the script writes its output.",
    ],
    nextAccount: "tilde13",
    validation: withSecret([
      {
        kind: "any",
        label: "Discover the scheduled job",
        rules: [
          {
            kind: "file-read",
            path: "/etc/cron.d/tilde-rotate",
            label: "Read the cron job definition",
          },
          { kind: "command", name: "crontab", label: "Inspect crontab" },
        ],
      },
      {
        kind: "file-read",
        path: "/usr/local/sbin/rotate-handoff",
        label: "Read the rotation script",
      },
      {
        kind: "file-read",
        path: "/var/spool/tilde-rotation/last-run.key",
        label: "Read the latest generated key",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde12" });
    ensureDir(fs, "/etc/cron.d", { mode: 0o755 });
    putFile(
      fs,
      "/etc/cron.d/tilde-rotate",
      `# TILDE handover rotation
# Runs every ten minutes. Writes the most recent result to the spool.
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin

*/10 * * * * root /usr/local/sbin/rotate-handoff >/dev/null 2>&1
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/usr/local/sbin", { mode: 0o755 });
    putFile(
      fs,
      "/usr/local/sbin/rotate-handoff",
      `#!/bin/sh
# rotate-handoff — TILDE rotation maintenance
# Copies the current handover source to the spool directory.
# Called by /etc/cron.d/tilde-rotate every ten minutes.

set -eu

SPOOL_DIR=/var/spool/tilde-rotation
SOURCE_FILE="$SPOOL_DIR/source.key"
OUTPUT_FILE="$SPOOL_DIR/last-run.key"

# Preserve the previous token before replacing it.
if [ -f "$OUTPUT_FILE" ]; then
    cp -f "$OUTPUT_FILE" "$SPOOL_DIR/previous-run.key"
fi

if [ -f "$SOURCE_FILE" ]; then
    cp -f "$SOURCE_FILE" "$OUTPUT_FILE"
    chmod 0644 "$OUTPUT_FILE"
fi

exit 0
`,
      { mode: 0o755 },
    );
    ensureDir(fs, "/var/spool/tilde-rotation", {
      owner: "tilde12",
      group: "tilde12",
      mode: 0o750,
    });
    putFile(
      fs,
      "/var/spool/tilde-rotation/last-run.key",
      `${PASSWORD}\n`,
      { owner: "tilde12", group: "tilde12", mode: 0o640 },
    );
    putFile(
      fs,
      "/var/spool/tilde-rotation/previous-run.key",
      `rotation-40-revoked\n`,
      { owner: "tilde12", group: "tilde12", mode: 0o640 },
    );
    putFile(
      fs,
      "/var/spool/tilde-rotation/source.key",
      `${PASSWORD}\n`,
      { owner: "tilde12", group: "tilde12", mode: 0o640 },
    );
    ensureDir(fs, "/home/tilde12/notes", { owner: "tilde12", group: "tilde12" });
    putFile(
      fs,
      "/home/tilde12/notes/cron.txt",
      `The rotation job was never disabled.
Look at /etc/cron.d and follow the script it calls.
`,
      { owner: "tilde12", group: "tilde12", mode: 0o644 },
    );

    const system = createDefaultSystem({ user: "tilde12" });
    system.cron.push(
      {
        schedule: "*/10 * * * *",
        user: "root",
        command: "/usr/local/sbin/rotate-handoff >/dev/null 2>&1",
        source: "/etc/cron.d/tilde-rotate",
      },
      {
        schedule: "17 3 * * *",
        user: "root",
        command: "/usr/sbin/logrotate /etc/logrotate.conf",
        source: "/etc/crontab",
      },
    );
    return { fs, system };
  },
};

export default level;
