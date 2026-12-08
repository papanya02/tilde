import type { VirtualFileSystem } from "../filesystem/VirtualFileSystem";
import type { UserManager } from "../users/UserManager";
import type { UserRecord } from "../../types/user";
import type { VirtualSystem } from "../../types/system";
import type { Identity } from "../../types/user";

export type EngineEvent =
  | { type: "command"; name: string; args: string[] }
  | { type: "file-read"; path: string }
  | { type: "file-modified"; path: string }
  | { type: "http"; method: string; path: string; status: number }
  | { type: "service"; service: string; status: string }
  | { type: "extracted"; path: string }
  | { type: "git-show"; commit?: string; path?: string }
  | { type: "output"; text: string };

export interface ShellState {
  cwd: string;
  oldpwd: string;
  home: string;
  env: Record<string, string>;
  history: string[];
  lastExit: number;
}

export interface CommandResult {
  stdout?: string;
  stderr?: string;
  code?: number;
  clear?: boolean;
  disconnect?: boolean;
}

export interface CommandContext {
  vfs: VirtualFileSystem;
  users: UserManager;
  user: UserRecord;
  identity: Identity;
  system: VirtualSystem;
  shell: ShellState;
  stdin: string;
  emit: (event: EngineEvent) => void;
  command: string;
  registry: Record<string, Command>;
}

export interface Command {
  name: string;
  usage: string;
  description: string;
  run: (ctx: CommandContext, args: string[]) => CommandResult;
}

export function ok(stdout = ""): CommandResult {
  return { stdout, code: 0 };
}

export function fail(stderr: string, code = 1): CommandResult {
  return { stderr: stderr.endsWith("\n") ? stderr : stderr + "\n", code };
}
