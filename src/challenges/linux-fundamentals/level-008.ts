import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde9") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-08",
    level: 8,
    account: "tilde8",
    title: "Names on the Roster",
    difficulty: "intermediate",
    description:
      "A handover directory was moved into a service account's home directory. The account name alone does not reveal where its files live. Investigate the local user and group registry.",
    story:
      "Service accounts are people too, as far as the kernel is concerned. Each has a UID, a primary group and a home directory. The handover group bridges the gap between operators and services.",
    objectives: [
      "Inspect the local account registry.",
      "Identify the service account's home directory.",
      "Inspect group membership.",
      "Locate and read the handover file.",
    ],
    hints: [
      "Service accounts have their own identity and home directory.",
      "A username may reveal where its data is stored, but the registry is authoritative.",
      "Group membership can grant access to files belonging to another user.",
    ],
    nextAccount: "tilde9",
    validation: withSecret([
      {
        kind: "any",
        label: "Inspect the local account registry",
        rules: [
          { kind: "command", name: "getent", label: "getent" },
          { kind: "file-read", path: "/etc/passwd", label: "Read /etc/passwd" },
        ],
      },
      {
        kind: "file-read",
        path: "/var/lib/courier/outbox/current.key",
        label: "Read the current courier key",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde8" });
    ensureDir(fs, "/var/lib/courier", { owner: "courier", group: "handoff", mode: 0o750 });
    ensureDir(fs, "/var/lib/courier/outbox", {
      owner: "courier",
      group: "handoff",
      mode: 0o750,
    });
    putFile(
      fs,
      "/var/lib/courier/outbox/current.key",
      `COURIER HANDOVER — ROTATION 41
next account: tilde9
credential: ${PASSWORD}

Group handoff: tilde8, courier.
`,
      { owner: "courier", group: "handoff", mode: 0o640 },
    );
    putFile(
      fs,
      "/var/lib/courier/outbox/previous.key",
      `revoked
rotation 40 closed
`,
      { owner: "courier", group: "handoff", mode: 0o640 },
    );
    putFile(
      fs,
      "/var/lib/courier/outbox/README",
      `COURIER OUTBOX
--------------
This directory is owned by the courier service account.
Members of the handoff group can read current rotation material.

Do not move files out of the outbox. The courier service notices.
`,
      { owner: "courier", group: "handoff", mode: 0o640 },
    );
    ensureDir(fs, "/home/tilde8/notes", { owner: "tilde8", group: "tilde8" });
    putFile(
      fs,
      "/home/tilde8/notes/roster-hint.txt",
      `The registry is the source of truth.
Service accounts have entries too — look beyond the tilde accounts.
`,
      { owner: "tilde8", group: "tilde8", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde8" }) };
  },
};

export default level;
