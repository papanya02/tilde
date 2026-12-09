import type { ScenarioDefinition } from "../../contracts/scenario";
import { createBaseFilesystem, createDefaultSystem, putFile } from "../../../engine/challenges/SystemBuilder";
import { ensureDir } from "../../../engine/challenges/SystemBuilder";
import type { VDirNode } from "../../../types/filesystem";
import type { UserManager } from "../../../engine/users/UserManager";

// The original text corpus is bundled into the static app at build time.
// The upstream solution file is intentionally not exposed in the player filesystem.
const upstreamFiles = import.meta.glob<string>([
  "../../../../vendor/clmystery/README.md",
  "../../../../vendor/clmystery/LICENSE.md",
  "../../../../vendor/clmystery/instructions",
  "../../../../vendor/clmystery/cheatsheet.md",
  "../../../../vendor/clmystery/encoded",
  "../../../../vendor/clmystery/hint*",
  "../../../../vendor/clmystery/mystery/**/*",
], { eager: true, query: "?raw", import: "default" });

function addAdmin(users: UserManager): void {
  users.addGroupRecord({ name: "admin", gid: 1001, members: ["admin"] });
  users.addUser({ name: "admin", uid: 1001, gid: 1001, gecos: "TCPD case investigator", home: "/home/admin", shell: "/bin/bash" });
}

function createCaseFilesystem(users: UserManager): VDirNode {
  const root = createBaseFilesystem({ users, currentUser: "admin", motd: "TERMINAL CITY POLICE DEPARTMENT\nCASE FILE ACCESS / READ-ONLY EVIDENCE SNAPSHOT\nNo sudo access. All investigation work is recorded locally.\n" });
  ensureDir(root, "/home/admin", { owner: "admin", group: "admin", mode: 0o700 });
  const workspace = "/home/admin/clmystery";
  ensureDir(root, workspace, { owner: "admin", group: "admin", mode: 0o755 });
  putFile(root, workspace + "/UPSTREAM-NOTICE", "Original investigation materials: The Command Line Murders by Noah Veltman. Adapted for TILDE under the MIT License. See LICENSE.md for the full license text.\\n", { owner: "admin", group: "admin", mode: 0o644 });
  for (const [assetPath, content] of Object.entries(upstreamFiles)) {
    const marker = "/vendor/clmystery/";
    const markerIndex = assetPath.indexOf(marker);
    if (markerIndex < 0) continue;
    const relative = assetPath.slice(markerIndex + marker.length);
    if (!relative || relative === "solution" || relative.startsWith(".git/")) continue;
    putFile(root, workspace + "/" + relative, content, { owner: "admin", group: "admin", mode: 0o644 });
  }
  return root;
}

export const clmysteryScenario: ScenarioDefinition = {
  id: "clmystery",
  missionId: "case-files-01",
  name: "The Command Line Murders",
  description: "Original Clmystery evidence archive running inside TILDE's virtual Debian shell.",
  loginUser: "admin",
  createUsers: addAdmin,
  createFilesystem: createCaseFilesystem,
  createSystem: () => createDefaultSystem({ user: "admin", hostname: "terminal-city" }),
};
