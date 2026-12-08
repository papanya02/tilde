import type { VDirNode } from "../../types/filesystem";
import type { VirtualSystem } from "../../types/system";
import type { Challenge } from "../../types/challenge";
import type { UserManager } from "../users/UserManager";

export interface LevelRuntime {
  fs: VDirNode;
  system: VirtualSystem;
}

export interface LevelDefinition {
  challenge: Challenge;
  build: (users: UserManager) => LevelRuntime;
}

export function withSecret(
  rules: Challenge["validation"],
  label = "Recover the next handover credential",
): Challenge["validation"] {
  return [...rules, { kind: "secret", label }];
}
