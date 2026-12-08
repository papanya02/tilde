import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde7") ?? "";

function buildSignals(): string {
  const tokens: string[] = [
    "node-a7:4f19",
    "node-b2:81c4",
    "node-c9:0e77",
    "node-d1:aa30",
    "node-e5:5b62",
    "node-f3:9d08",
    "node-g8:2c1f",
    "node-h4:771e",
    "node-i6:b03a",
    "node-j0:6e95",
    "node-k2:d441",
    "node-l9:3f28",
    "node-m1:90ac",
    "node-n7:1d3b",
    "node-o3:cc08",
    "node-p5:47fa",
    "node-q8:be21",
    "node-r2:095d",
    "node-s6:6a73",
    "node-t4:f18c",
    "node-u1:5e60",
    "node-v9:278b",
    "node-w3:940f",
    "node-x7:ab55",
    "node-y5:0c2e",
    "node-z8:73b9",
    "monitor-a:14de",
    "monitor-b:9a02",
    "relay-1:6f4c",
    "relay-2:d70a",
    "cache-7:2b61",
    "cache-9:85ee",
    "backup-3:3097",
    "backup-8:bf10",
    "edge-4:5cc3",
    "edge-6:e812",
    "tor-2:741d",
    "tor-5:0aa6",
    "ops-1:c39b",
    "ops-2:48f0",
  ];
  const lines: string[] = [];
  for (const token of tokens) lines.push(token);
  for (const token of tokens) lines.push(token);
  lines.push(PASSWORD);
  // The credential is the only line that occurs once. All other records were
  // collected twice, in a different order, so a plain uniq is not enough.
  const first = lines.slice(0, tokens.length);
  const second = lines.slice(tokens.length, tokens.length * 2);
  const mixed: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    mixed.push(first[i]);
    mixed.push(second[(i + 7) % tokens.length]);
  }
  mixed.splice(Math.floor(mixed.length / 2), 0, PASSWORD);
  return mixed.join("\n") + "\n";
}

const level: LevelDefinition = {
  challenge: {
    id: "level-06",
    level: 6,
    account: "tilde6",
    title: "The Lone Signal",
    difficulty: "intermediate",
    description:
      "A monitoring export contains identifiers collected by several nodes. Almost every identifier appears more than once. One appears only once — and it belongs to the next operator.",
    story:
      "Redundant monitoring created duplicated signal records. The export was never deduplicated. The unique record is the one that matters.",
    objectives: [
      "Inspect the monitoring records.",
      "Determine which values repeat.",
      "Identify the only unique record.",
      "Extract its value.",
    ],
    hints: [
      "Most values are duplicated.",
      "Sorting can make identical records appear next to each other.",
      "There is a standard text-processing utility that can show values appearing only once.",
    ],
    nextAccount: "tilde7",
    validation: withSecret([
      {
        kind: "file-read",
        path: "/opt/monitoring/records/signals.txt",
        label: "Inspect the monitoring signal export",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde6" });
    ensureDir(fs, "/opt/monitoring/records", { mode: 0o755 });
    putFile(fs, "/opt/monitoring/records/signals.txt", buildSignals(), { mode: 0o644 });
    putFile(
      fs,
      "/opt/monitoring/records/signals-old.txt",
      `node-a7:4f19
node-b2:81c4
node-a7:4f19
relay-1:6f4c
node-b2:81c4
relay-1:6f4c
cache-7:2b61
cache-7:2b61
edge-4:5cc3
edge-4:5cc3
`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/opt/monitoring/README",
      `TILDE MONITORING EXPORT
=======================
Each line is one identifier observed by a monitoring node.
Identical observations were appended by multiple collectors.

The old export is retained for comparison only.
`,
      { mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde6" }) };
  },
};

export default level;
