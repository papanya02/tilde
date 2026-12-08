import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde4") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-03",
    level: 3,
    account: "tilde3",
    title: "Lost in Whitespace",
    difficulty: "beginner",
    description:
      "An old maintenance report contains several handover documents. The relevant document was saved with spaces in its filename. Only one belongs to the night-shift handover.",
    story:
      "The records archive stores shift documents exactly as operators named them. Spaces were part of the naming convention, not a mistake. The shell needs to be told that the pieces belong together.",
    objectives: [
      "Explore the handover directory.",
      "Identify the relevant document.",
      "Access a filename containing spaces without renaming it.",
      "Read the handover document.",
    ],
    hints: [
      "The filenames are valid even though they contain spaces.",
      "The shell usually treats spaces as argument separators.",
      "Think about how to tell the shell that a sequence of words belongs to one filename.",
    ],
    nextAccount: "tilde4",
    validation: withSecret([
      {
        kind: "file-read",
        path: "/srv/records/night shift/handoff key.txt",
        label: "Read the night-shift handoff document",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde3" });
    ensureDir(fs, "/srv/records/night shift", { mode: 0o755 });
    putFile(
      fs,
      "/srv/records/night shift/handoff key.txt",
      `NIGHT SHIFT HANDOFF — ROTATION 41
=================================
next account: tilde4
credential: ${PASSWORD}

Archive the maintenance report only after confirming the receiver.
`,
      { owner: "tilde3", group: "tilde3", mode: 0o640 },
    );
    putFile(
      fs,
      "/srv/records/night shift/read me.txt",
      `NIGHT SHIFT RECORDS
-------------------
One directory. Several reports. Filenames include spaces.
The handoff key belongs to the account named in the rotation log.
`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/srv/records/night shift/previous shift.txt",
      `PREVIOUS SHIFT
--------------
closed at 22:00
no pending handoff
`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/srv/records/night shift/system status.txt",
      `SYSTEM STATUS
-------------
filesystem: ok
relay: degraded
cache: under pressure
handoff: pending
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/srv/records/day shift", { mode: 0o755 });
    putFile(
      fs,
      "/srv/records/day shift/handoff key.txt",
      `DAY SHIFT — revoked credential
This record is obsolete.
`,
      { mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde3" }) };
  },
};

export default level;
