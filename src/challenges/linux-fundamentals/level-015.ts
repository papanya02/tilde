import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { FINAL_FLAG } from "../credentials";

const level: LevelDefinition = {
  challenge: {
    id: "level-15",
    level: 15,
    account: "tilde15",
    title: "Last Handoff",
    difficulty: "advanced",
    description:
      "You reached the final machine in the chain. The previous team left a recovery archive away from the standard handover locations. An incident report and a recovery policy describe the file; only one candidate matches every property.",
    story:
      "The last record was intentionally separated from the credential chain. The incident report names the owner, group and size. The recovery policy confirms the restore group. Find the matching file and recover the final flag.",
    objectives: [
      "Read the final incident report.",
      "Inspect the recovery policy.",
      "Understand the required file properties.",
      "Search the recovery directory.",
      "Compare ownership, group membership and size.",
      "Identify the correct recovery file and read the final flag.",
    ],
    hints: [
      "The report gives you several independent properties of the target.",
      "The file's name is not necessarily meaningful.",
      "Combine filesystem metadata and group permissions to narrow the search.",
    ],
    validation: withSecret(
      [
        {
          kind: "file-read",
          path: "/var/log/tilde/final-incident.log",
          label: "Read the final incident report",
        },
        {
          kind: "file-read",
          path: "/etc/tilde/recovery-policy.conf",
          label: "Inspect the recovery policy",
        },
        { kind: "command", name: "find", label: "Search the recovery archive" },
      ],
      "Recover the final flag",
    ),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde15" });
    ensureDir(fs, "/var/log/tilde", { mode: 0o755 });
    putFile(
      fs,
      "/var/log/tilde/final-incident.log",
      `2026-12-07 23:59:41 tilde incidentd[8841]: INCIDENT INC-8841 OPEN
2026-12-07 23:59:41 tilde incidentd[8841]: final handover archive verified
2026-12-07 23:59:42 tilde incidentd[8841]: recovery directory /srv/recovery/2026/archive
2026-12-07 23:59:42 tilde incidentd[8841]: expected owner: backupbot
2026-12-07 23:59:42 tilde incidentd[8841]: expected group: restore
2026-12-07 23:59:42 tilde incidentd[8841]: expected size: 25 bytes
2026-12-08 00:00:03 tilde incidentd[8841]: operator account tilde15 added to restore group
2026-12-08 00:00:04 tilde incidentd[8841]: hint: find -size 25c matches the expected byte count
2026-12-08 00:00:04 tilde incidentd[8841]: waiting for final recovery
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/etc/tilde", { mode: 0o755 });
    putFile(
      fs,
      "/etc/tilde/recovery-policy.conf",
      `[recovery]
incident=INC-8841
archive=/srv/recovery/2026/archive
require_owner=backupbot
require_group=restore
require_size=25
mode=read-only
authorization=group
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/srv/recovery", { mode: 0o755 });
    ensureDir(fs, "/srv/recovery/2026", { mode: 0o755 });
    ensureDir(fs, "/srv/recovery/2026/archive", {
      owner: "backupbot",
      group: "restore",
      mode: 0o750,
    });
    const target = {
      owner: "backupbot",
      group: "restore",
      mode: 0o640,
    };
    putFile(
      fs,
      "/srv/recovery/2026/archive/incident-8841.data",
      `${FINAL_FLAG}\n`,
      target,
    );
    putFile(
      fs,
      "/srv/recovery/2026/archive/backup-01.dat",
      "TILDE{missing_the_last_byte}\n",
      target,
    );
    putFile(
      fs,
      "/srv/recovery/2026/archive/backup-02.dat",
      "TILDE{wrong_owner_for_sure}\n",
      { owner: "root", group: "restore", mode: 0o640 },
    );
    putFile(
      fs,
      "/srv/recovery/2026/archive/old-incident.data",
      "TILDE{wrong_group_for_sure}\n",
      { owner: "backupbot", group: "backup", mode: 0o640 },
    );
    putFile(
      fs,
      "/srv/recovery/2026/archive/incident-8841.bak",
      "TILDE{backup_with_extra_byte}\n",
      target,
    );
    putFile(
      fs,
      "/srv/recovery/2026/archive/archive-index.txt",
      `RECOVERY ARCHIVE INDEX
======================
Several copies exist. Only one matches the current incident policy.
Check owner, group, size and access before reading.
`,
      { owner: "backupbot", group: "restore", mode: 0o640 },
    );
    ensureDir(fs, "/home/tilde15/notes", { owner: "tilde15", group: "tilde15" });
    putFile(
      fs,
      "/home/tilde15/notes/final.txt",
      `This is the last station.

The final flag was stored by the recovery system, not the handover chain.
Read the incident record, then apply the policy to the archive.
`,
      { owner: "tilde15", group: "tilde15", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde15" }) };
  },
};

export default level;
