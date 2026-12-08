import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde2") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-01",
    level: 1,
    account: "tilde1",
    title: "Dot Below",
    difficulty: "beginner",
    description:
      "A handover note was hidden inside your home directory. It will not appear in an ordinary listing and it is nested somewhere unexpected.",
    story:
      "The previous operator did not trust ordinary directory listings. A session cache contains a handoff record that was never meant to be found by a casual observer.",
    objectives: [
      "Explore the home directory.",
      "Discover hidden filesystem entries.",
      "Navigate into nested directories.",
      "Locate the hidden handover file.",
      "Read its contents.",
    ],
    hints: [
      "A normal listing does not always show everything.",
      "Some directory names begin with a special character.",
      "Explore hidden entries recursively instead of looking only at the home directory.",
    ],
    nextAccount: "tilde2",
    validation: withSecret([
      { kind: "command", name: "ls", label: "Inspect the home directory" },
      {
        kind: "file-read",
        path: "/home/tilde1/.cache/.session/.handoff",
        label: "Read the hidden handoff file",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde1" });
    ensureDir(fs, "/home/tilde1/notes", { owner: "tilde1", group: "tilde1" });
    ensureDir(fs, "/home/tilde1/documents", { owner: "tilde1", group: "tilde1" });
    ensureDir(fs, "/home/tilde1/.cache", { owner: "tilde1", group: "tilde1", mode: 0o700 });
    ensureDir(fs, "/home/tilde1/.cache/.session", {
      owner: "tilde1",
      group: "tilde1",
      mode: 0o700,
    });
    putFile(
      fs,
      "/home/tilde1/notes/welcome.txt",
      `Welcome to tilde1.

This account was used for session recovery during the migration.
Most of the useful material has already been moved. The rest is
buried in the places that normal ` + "`ls`" + ` does not show.
`,
      { owner: "tilde1", group: "tilde1", mode: 0o644 },
    );
    putFile(
      fs,
      "/home/tilde1/notes/old-note.txt",
      `Rotation 39 notes
-----------------
- relay queue drained
- old keys revoked
- cache cleanup pending

Do not remove the session cache until the handover is confirmed.
`,
      { owner: "tilde1", group: "tilde1", mode: 0o644 },
    );
    putFile(
      fs,
      "/home/tilde1/documents/system.txt",
      `System inventory fragment
--------------------------
hostname: tilde
role: operator relay
status: degraded
uevent: manual handover required
`,
      { owner: "tilde1", group: "tilde1", mode: 0o644 },
    );
    putFile(
      fs,
      "/home/tilde1/.cache/.session/.handoff",
      `session handoff accepted
next account: tilde2
credential: ${PASSWORD}

This file is removed at the end of the rotation.
`,
      { owner: "tilde1", group: "tilde1", mode: 0o600 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde1" }) };
  },
};

export default level;
