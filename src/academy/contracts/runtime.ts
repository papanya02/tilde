import type { Runtime } from "../contracts";

export type RuntimeStatus = "ready" | "running" | "stopped" | "completed";
export interface CommandObservation { name: string; args: string[]; code: number; cwd: string; raw: string; }
export interface RuntimeSnapshot {
  missionId: string;
  scenarioId: string;
  status: RuntimeStatus;
  cwd: string;
  commandHistory: string[];
  commands: CommandObservation[];
  fs: import("../../types/filesystem").SerializedFs;
  system: import("../../types/system").VirtualSystem;
}
export interface AcademyRuntime extends Runtime {
  scenarioId: string;
  status: RuntimeStatus;
  snapshot?: RuntimeSnapshot;
}
