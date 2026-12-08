import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde8") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-07",
    level: 7,
    account: "tilde7",
    title: "Permission Gate",
    difficulty: "intermediate",
    description:
      "Several handover files are protected with Unix permissions. Some belong to root, others to service accounts. Not every file is readable by your account. You have been added to one operational group.",
    story:
      "The previous operator stopped trusting open handover directories. Files were split across owners and groups. Group membership is now part of the access path.",
    objectives: [
      "Inspect file permissions in /srv/handoff.",
      "Identify file owners and groups.",
      "Inspect your group memberships.",
      "Understand why some files are inaccessible.",
      "Read the accessible handover file.",
    ],
    hints: [
      "Look beyond the filename.",
      "Linux permissions distinguish between owner, group and other users.",
      "Your group membership may grant access even when you are not the file owner.",
    ],
    nextAccount: "tilde8",
    validation: withSecret([
      {
        kind: "any",
        label: "Inspect your group membership",
        rules: [
          { kind: "command", name: "id", label: "id" },
          { kind: "command", name: "groups", label: "groups" },
          { kind: "file-read", path: "/etc/group", label: "Read the group database" },
        ],
      },
      {
        kind: "file-read",
        path: "/srv/handoff/handoff.key",
        label: "Read the accessible handover file",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde7" });
    ensureDir(fs, "/srv/handoff", { mode: 0o755 });
    putFile(
      fs,
      "/srv/handoff/root-key",
      `ROOT KEY
This file is not for operators.
`,
      { owner: "root", group: "root", mode: 0o600 },
    );
    putFile(
      fs,
      "/srv/handoff/service-key",
      `SERVICE KEY
Restricted to the security group.
Credential: not-for-operators
`,
      { owner: "relay", group: "security", mode: 0o640 },
    );
    putFile(
      fs,
      "/srv/handoff/handoff.key",
      `OPERATIONS HANDOFF
==================
next account: tilde8
credential: ${PASSWORD}

Only members of the operators group can read this file.
`,
      { owner: "relay", group: "operators", mode: 0o640 },
    );
    putFile(
      fs,
      "/srv/handoff/old-handoff.key",
      `OLD HANDOFF
revoked
`,
      { owner: "backup", group: "backup", mode: 0o600 },
    );
    putFile(
      fs,
      "/srv/handoff/README",
      `HANDOFF DIRECTORY
-----------------
Four files. Three owners. Two groups.

Read the one your account can actually read.
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/home/tilde7/notes", { owner: "tilde7", group: "tilde7" });
    putFile(
      fs,
      "/home/tilde7/notes/account.txt",
      `Your account was added to an additional operational group
during rotation 41. Check the local group database if you
do not remember which one.
`,
      { owner: "tilde7", group: "tilde7", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde7" }) };
  },
};

export default level;
