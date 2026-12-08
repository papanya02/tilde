import { UserManager } from "../src/engine/users/UserManager";
import { Shell } from "../src/engine/shell/Shell";
import { VirtualFileSystem } from "../src/engine/filesystem/VirtualFileSystem";
import { createBaseFilesystem, createDefaultSystem } from "../src/engine/challenges/SystemBuilder";
import { ProgressManager } from "../src/persistence/ProgressManager";
import { MemoryStorage, type StorageAdapter } from "../src/persistence/Storage";
import { TerminalSession } from "../src/engine/terminal/TerminalSession";
import { passwordFor } from "../src/challenges/credentials";
import { LEVEL_BY_ACCOUNT } from "../src/challenges/campaign";

export function makeUserManager(): UserManager {
  return new UserManager();
}

export function makeShell(account = "tilde0"): {
  shell: Shell;
  users: UserManager;
  vfs: VirtualFileSystem;
} {
  const users = makeUserManager();
  const user = users.getUser(account)!;
  const vfs = new VirtualFileSystem(
    createBaseFilesystem({ users, currentUser: account }),
    users,
  );
  const shell = new Shell({
    vfs,
    users,
    user,
    system: createDefaultSystem({ user: account }),
    home: user.home,
  });
  return { shell, users, vfs };
}

export function makeLevelShell(account: string): {
  shell: Shell;
  users: UserManager;
  vfs: VirtualFileSystem;
} {
  const users = makeUserManager();
  const definition = LEVEL_BY_ACCOUNT[account];
  if (!definition) throw new Error(`Unknown level: ${account}`);
  const built = definition.build(users);
  const user = users.getUser(account)!;
  const vfs = new VirtualFileSystem(built.fs, users);
  const shell = new Shell({
    vfs,
    users,
    user,
    system: built.system,
    home: user.home,
  });
  return { shell, users, vfs };
}

export function makeProgress(
  storage: StorageAdapter = new MemoryStorage(),
): { progress: ProgressManager; storage: StorageAdapter; users: UserManager } {
  const users = makeUserManager();
  const progress = new ProgressManager(storage, users);
  return { progress, storage, users };
}

export function connect(progress: ProgressManager, account: string): TerminalSession {
  const session = new TerminalSession({ progress });
  session.submit(`ssh ${account}@tilde.local -p 2222`);
  const password = passwordFor(account);
  if (password === undefined) throw new Error(`No password for ${account}`);
  session.submitPassword(password);
  if (session.connectedAccount !== account) {
    throw new Error(`Failed to connect to ${account}`);
  }
  return session;
}
