import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putArchive,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde14") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-13",
    level: 13,
    account: "tilde13",
    title: "Nested Backup",
    difficulty: "advanced",
    description:
      "An old maintenance backup was transferred to this machine. Its filename does not clearly describe its format. The archive contains another compressed file, which contains the final handover document.",
    story:
      "Backups were nested to survive a careless copy. The outer layer is a gzip stream that expands to a tar archive. The inner layer is one more gzip file. The handover token is at the bottom.",
    objectives: [
      "Identify the file type.",
      "Decompress the outer archive.",
      "Inspect archive contents.",
      "Extract the relevant file.",
      "Identify its compression format.",
      "Decompress the nested file.",
      "Read the resulting text.",
    ],
    hints: [
      "A filename does not always reveal the actual file format.",
      "Inspect the file before deciding how to process it.",
      "The backup has more than one layer.",
    ],
    nextAccount: "tilde14",
    validation: withSecret([
      { kind: "command", name: "tar", label: "Inspect and extract the tar archive" },
      {
        kind: "any",
        label: "Decompress the nested gzip file",
        rules: [
          { kind: "command", name: "gzip", label: "gzip -d" },
          { kind: "command", name: "gunzip", label: "gunzip" },
        ],
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde13" });
    ensureDir(fs, "/home/tilde13/backups", { owner: "tilde13", group: "tilde13" });
    putFile(
      fs,
      "/home/tilde13/backups/README",
      `MAINTENANCE BACKUP
==================
The transfer tool wrapped everything twice.
Do not trust the filename — inspect it first.

Suggested order:
  file, decompress, inspect, extract, repeat.
`,
      { owner: "tilde13", group: "tilde13", mode: 0o644 },
    );
    putArchive(
      fs,
      "/home/tilde13/backups/bundle.gz",
      {
        kind: "gzip",
        inner: {
          kind: "tar",
          entries: [
            { name: "handoff", directory: true, mode: 0o755 },
            {
              name: "handoff/README.txt",
              content: `HANDOFF ARCHIVE — ROTATION 41
============================
payload.gz contains the final rotated token for this station.
Decompress it after extraction.
`,
              mode: 0o644,
            },
            {
              name: "handoff/payload.gz",
              content: `${PASSWORD}\n`,
              archive: { kind: "gzip" },
              mode: 0o644,
            },
          ],
        },
      },
      { owner: "tilde13", group: "tilde13", mode: 0o644, size: 1_284 },
    );
    putFile(
      fs,
      "/home/tilde13/backups/manifest.txt",
      `bundle.gz      gzip stream (outer)
  handoff/     directory
    README.txt
    payload.gz gzip stream (inner)
`,
      { owner: "tilde13", group: "tilde13", mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde13" }) };
  },
};

export default level;
