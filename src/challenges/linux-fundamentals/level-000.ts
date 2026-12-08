import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde1") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-00",
    level: 0,
    account: "tilde0",
    title: "First Contact",
    difficulty: "beginner",
    description:
      "You have been handed credentials to an unfamiliar Linux server. Before you can move deeper into the network, learn where you are and find the first handover credential.",
    story:
      "The previous operator left a short handover trail. The login message points toward a dispatch directory. The documentation is incomplete, but the first credential is still there.",
    objectives: [
      "Identify the current user.",
      "Investigate the current working directory.",
      "Identify the operating system and hostname.",
      "Read the system login message.",
      "Locate and read the initial handover note.",
    ],
    hints: [
      "Start by understanding the machine you have entered. Who are you, where are you, and what is this system?",
      "Linux systems can display a message when a user logs in. It is usually stored in a system configuration file.",
      "The login message mentions a dispatch directory. Read its README before searching further.",
    ],
    nextAccount: "tilde1",
    validation: withSecret([
      { kind: "command", name: "pwd", label: "Confirm your working directory" },
      { kind: "command", name: "whoami", label: "Identify the current user" },
      { kind: "command", name: "uname", label: "Identify the operating system" },
      { kind: "file-read", path: "/etc/motd", label: "Read the login message" },
      {
        kind: "file-read",
        path: "/var/lib/tilde/dispatch/onboarding.note",
        label: "Read the onboarding note",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({
      users,
      currentUser: "tilde0",
      motd: `TILDE NETWORK / NIGHT SHIFT
---------------------------
We are still moving the handover material after the migration.
Before doing anything else, read the dispatch documentation at
/var/lib/tilde/dispatch/README.

The old relay channel is no longer trusted. Do not use it.
`,
    });
    ensureDir(fs, "/var/lib/tilde", { mode: 0o755 });
    ensureDir(fs, "/var/lib/tilde/dispatch", { mode: 0o755 });
    putFile(
      fs,
      "/var/lib/tilde/dispatch/README",
      `TILDE DISPATCH — HANDOVER PROCEDURE
===================================

This directory holds operational handover material for the night shift.

1. Read the onboarding note in this directory.
2. It records the credential for the next account in the chain.
3. Disconnect, then connect to that account with ssh.

Do not copy credentials into personal files. Do not publish them.

-- dispatch, rotation 41
`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/var/lib/tilde/dispatch/onboarding.note",
      `TILDE ONBOARDING NOTE — rotation 41
-----------------------------------

Next account: tilde1
Handover credential: ${PASSWORD}

The next station is quiet. Look carefully at what is and is not visible.
`,
      { mode: 0o644 },
    );
    return { fs, system: createDefaultSystem({ user: "tilde0" }) };
  },
};

export default level;
