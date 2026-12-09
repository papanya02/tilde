import type { VDirNode } from "../../types/filesystem";
import type { VirtualSystem } from "../../types/system";
import type { UserManager } from "../../engine/users/UserManager";

export interface ScenarioDefinition {
  id: string;
  missionId: string;
  name: string;
  description: string;
  loginUser?: string;
  createUsers: (users: UserManager) => void;
  createFilesystem: (users: UserManager) => VDirNode;
  createSystem: (users: UserManager) => VirtualSystem;
  evidencePaths?: Record<string, string>;
  answers?: Record<string, string>;
}
