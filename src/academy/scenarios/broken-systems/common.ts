import { createBaseFilesystem, createDefaultSystem, ensureDir, putFile } from "../../../engine/challenges/SystemBuilder";
import type { VDirNode } from "../../../types/filesystem";
import type { VirtualSystem } from "../../../types/system";
import type { UserManager } from "../../../engine/users/UserManager";

export function addBackupUser(users: UserManager): void {
  users.addGroupRecord({ name: "users", gid: 100, members: ["tilde"] });
  users.addGroupRecord({ name: "backup", gid: 34, members: ["backup-old"] });
  users.addGroupRecord({ name: "operators", gid: 2002, members: ["tilde"] });
  users.addUser({ name: "backup-old", uid: 1042, gid: 34, gecos: "Legacy backup operator", home: "/home/backup-old", shell: "/bin/bash" });
}
export function base(users: UserManager, user = "tilde"): VDirNode {
  users.addGroupRecord({ name: "tilde", gid: 1100, members: [] });
  users.addUser({ name: "tilde", uid: 1100, gid: 1100, gecos: "Academy investigator", home: "/home/tilde", shell: "/bin/bash" });
  return createBaseFilesystem({ users, currentUser: user });
}
export function system(_users: UserManager, user = "tilde"): VirtualSystem { return createDefaultSystem({ user }); }
export function put(root: VDirNode, path: string, content: string, owner = "root", group = "root", mode = 0o644): void { putFile(root, path, content, { owner, group, mode }); }
export function ensure(root: VDirNode, path: string, owner = "root", group = "root", mode = 0o755): void { ensureDir(root, path, { owner, group, mode }); }
