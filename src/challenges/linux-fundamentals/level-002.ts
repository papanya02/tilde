import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde3") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-02",
    level: 2,
    account: "tilde2",
    title: "The Dash",
    difficulty: "beginner",
    description:
      "An administrator created an incoming handover file whose name is a single dash. The file exists, but many commands will interpret that name as an option instead of a path.",
    story:
      "Incoming handover material was dropped into a shared directory before the team disappeared. One file was never renamed. Its name is not a typo.",
    objectives: [
      "Explore the incoming directory.",
      "Identify the unusual filename.",
      "Understand the difference between an argument and a path.",
      "Read the file without renaming it.",
    ],
    hints: [
      "The unusual filename is not a typo.",
      "Think about how command-line programs distinguish options from filenames.",
      "A path can be written in a way that makes it clear it refers to a file in the current directory.",
    ],
    nextAccount: "tilde3",
    validation: withSecret([
      {
        kind: "file-read",
        path: "/home/tilde2/incoming/-",
        label: "Read the file named dash",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde2" });
    ensureDir(fs, "/home/tilde2/incoming", { owner: "tilde2", group: "tilde2" });
    putFile(
      fs,
      "/home/tilde2/incoming/-",
      `INCOMING HANDOFF — ROTATION 41
next account: tilde3
credential: ${PASSWORD}

The dash is a valid filename. It is not an option.
`,
      { owner: "tilde2", group: "tilde2", mode: 0o600 },
    );
    putFile(
      fs,
      "/home/tilde2/incoming/previous",
      `previous rotation closed
nothing pending
`,
      { owner: "tilde2", group: "tilde2", mode: 0o644 },
    );
    putFile(
      fs,
      "/home/tilde2/incoming/notes.txt",
      `Incoming notes
--------------
The drop directory is writable by operators.
Two records were received. One was consumed by the nightly job.
The other was left for the next account.
`,
      { owner: "tilde2", group: "tilde2", mode: 0o644 },
    );
    ensureDir(fs, "/home/tilde2/notes", { owner: "tilde2", group: "tilde2" });
    putFile(
      fs,
      "/home/tilde2/notes/README",
      `Filenames are just sequences of bytes. A dash is allowed.

The shell separates options from operands before the program runs.
Use a path like ./- when you need to be explicit.
`,
      { owner: "tilde2", group: "tilde2", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde2" }) };
  },
};

export default level;
