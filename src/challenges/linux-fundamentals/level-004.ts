import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde5") ?? "";

function decoyContent(length: number, seed: number): string {
  const alphabet = "abcdef0123456789";
  let text = "";
  for (let i = 0; i < Math.max(0, length - 1); i++) {
    text += alphabet[(seed * 7 + i * 3) % alphabet.length];
  }
  return text + "\n";
}

const level: LevelDefinition = {
  challenge: {
    id: "level-04",
    level: 4,
    account: "tilde4",
    title: "Needle in the Cache",
    difficulty: "intermediate",
    description:
      "The infrastructure team stored handover files in a temporary cache. Dozens of files, backups and test records are mixed together. Only one file matches the metadata in the maintenance note.",
    story:
      "The cache was never cleaned. Its contents vary in owner, group and size. The maintenance note records exactly what the handover record should look like, but not its name.",
    objectives: [
      "Read the maintenance note in your home directory.",
      "Search the cache recursively.",
      "Combine file metadata filters.",
      "Identify and read the matching file.",
    ],
    hints: [
      "Searching by filenames alone will not be sufficient.",
      "File metadata can be used to narrow a large collection.",
      "The known properties can be combined into one search.",
    ],
    nextAccount: "tilde5",
    validation: withSecret([
      { kind: "command", name: "find", label: "Search the cache with find" },
      {
        kind: "file-read",
        path: "/var/tmp/deep-cache/batch-c/record-13.cache",
        label: "Read the matching handover record",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde4" });
    ensureDir(fs, "/home/tilde4/notes", { owner: "tilde4", group: "tilde4" });
    putFile(
      fs,
      "/home/tilde4/notes/maintenance.txt",
      `CACHE MAINTENANCE NOTE
======================
The handover record in /var/tmp/deep-cache was not given a useful name.

Known properties of the record:
  - regular file
  - owner: tilde4
  - group: ops
  - size: exactly 15 bytes

Everything else in the cache is noise. Find the record, then read it.
A byte count is expressed with a c suffix (for example, -size 15c).
`,
      { owner: "tilde4", group: "tilde4", mode: 0o644 },
    );

    ensureDir(fs, "/var/tmp/deep-cache", { mode: 0o755 });
    const batches = ["batch-a", "batch-b", "batch-c", "batch-d"];
    let seed = 1;
    for (const batch of batches) {
      ensureDir(fs, `/var/tmp/deep-cache/${batch}`, { mode: 0o755 });
      for (let i = 0; i < 17; i++) {
        const name = `record-${i}.cache`;
        const path = `/var/tmp/deep-cache/${batch}/${name}`;
        if (batch === "batch-c" && i === 13) continue;
        seed++;
        const owner = i % 2 === 0 ? "tilde4" : "root";
        const group = i % 3 === 0 ? "ops" : "root";
        let size = [8, 12, 16, 19, 22, 27, 31][i % 7];
        if (batch === "batch-c" && i === 4) {
          size = 14;
        }
        if (batch === "batch-b" && i === 9) {
          size = 16;
        }
        const meta = { owner, group, mode: 0o640 };
        putFile(fs, path, decoyContent(size, seed), meta);
      }
      ensureDir(fs, `/var/tmp/deep-cache/${batch}/nested`, { mode: 0o755 });
      putFile(
        fs,
        `/var/tmp/deep-cache/${batch}/nested/.keep`,
        "",
        { owner: "tilde4", group: "ops", mode: 0o600 },
      );
    }
    // Occupy names that look tempting but fail at least one predicate.
    putFile(fs, "/var/tmp/deep-cache/batch-a/record-13.cache", decoyContent(14, 91), {
      owner: "tilde4",
      group: "ops",
      mode: 0o640,
    });
    putFile(fs, "/var/tmp/deep-cache/batch-b/record-13.cache", decoyContent(16, 92), {
      owner: "tilde4",
      group: "ops",
      mode: 0o640,
    });
    putFile(fs, "/var/tmp/deep-cache/batch-d/record-13.cache", decoyContent(15, 93), {
      owner: "root",
      group: "ops",
      mode: 0o640,
    });
    putFile(
      fs,
      "/var/tmp/deep-cache/batch-c/record-13.cache",
      `${PASSWORD}\n`,
      { owner: "tilde4", group: "ops", mode: 0o640 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde4" }) };
  },
};

export default level;
