import type { Evidence, ObjectiveStatus, Runtime } from "./contracts";
import { MISSIONS } from "./catalog";
import type { StorageAdapter } from "../persistence/Storage";

export const ACADEMY_SAVE_KEY = "tilde.academy.v1";
export const ACADEMY_SAVE_VERSION = 1;
export interface AcademySave { version: number; completed: string[]; unlocked: string[]; runtimes: Record<string, Runtime>; lastMission?: string; }
function fresh(): AcademySave { return { version: ACADEMY_SAVE_VERSION, completed: [], unlocked: MISSIONS.filter((mission) => mission.prerequisites.length === 0).map((mission) => mission.id), runtimes: {} }; }

export class AcademyProgress {
  state: AcademySave;
  constructor(private storage: StorageAdapter) { this.state = this.load(); }
  private load(): AcademySave {
    try { const parsed = JSON.parse(this.storage.getItem(ACADEMY_SAVE_KEY) ?? "null") as AcademySave; if (parsed?.version !== ACADEMY_SAVE_VERSION) return fresh(); return { ...fresh(), ...parsed, unlocked: [...new Set([...(parsed.unlocked ?? []), ...MISSIONS.filter((mission) => mission.prerequisites.length === 0).map((mission) => mission.id)])], runtimes: parsed.runtimes ?? {} }; } catch { return fresh(); }
  }
  persist(): void { try { this.storage.setItem(ACADEMY_SAVE_KEY, JSON.stringify(this.state)); } catch { /* storage is optional */ } }
  runtime(missionId: string): Runtime {
    const mission = MISSIONS.find((item) => item.id === missionId); if (!mission) throw new Error(`Unknown mission: ${missionId}`);
    if (!this.state.runtimes[missionId]) this.state.runtimes[missionId] = { missionId, environment: mission.environment, status: "ready", commandHistory: [], objectiveStatus: {}, evidence: [], timeline: [], reports: {} };
    return this.state.runtimes[missionId];
  }
  isUnlocked(id: string): boolean { return this.state.unlocked.includes(id); }
  isCompleted(id: string): boolean { return this.state.completed.includes(id); }
  start(id: string): Runtime { const runtime = this.runtime(id); runtime.status = "running"; this.state.lastMission = id; this.persist(); return runtime; }
  observeCommand(id: string, command: string): void { const runtime = this.start(id); if (!runtime.commandHistory.includes(command)) runtime.commandHistory.push(command); this.persist(); }
  addEvidence(id: string, evidence: Omit<Evidence, "missionId" | "observedAt"> | Evidence): void { const runtime = this.start(id); if (!runtime.evidence.some((item) => item.id === evidence.id)) runtime.evidence.push("observedAt" in evidence ? evidence : { ...evidence, missionId: id, observedAt: Date.now() }); this.persist(); }
  setObjective(id: string, objectiveId: string, status: ObjectiveStatus): boolean { const runtime = this.start(id); if (runtime.objectiveStatus[objectiveId] === status) return false; runtime.objectiveStatus[objectiveId] = status; this.persist(); return this.completeIfReady(id); }
  completeIfReady(id: string): boolean { const mission = MISSIONS.find((item) => item.id === id); if (!mission) return false; const runtime = this.runtime(id); const ready = mission.objectives.filter((item) => item.required !== false).every((item) => runtime.objectiveStatus[item.id] === "completed"); if (!ready || this.isCompleted(id)) return false; this.state.completed.push(id); runtime.status = "completed"; for (const candidate of MISSIONS) if (candidate.prerequisites.every((pre) => this.isCompleted(pre)) && !this.state.unlocked.includes(candidate.id)) this.state.unlocked.push(candidate.id); this.persist(); return true; }
  resetMission(id: string): void { delete this.state.runtimes[id]; this.state.completed = this.state.completed.filter((item) => item !== id); this.state.unlocked = MISSIONS.filter((mission) => mission.prerequisites.every((pre) => this.isCompleted(pre))).map((mission) => mission.id); if (!this.state.unlocked.length) this.state.unlocked = MISSIONS.filter((mission) => mission.prerequisites.length === 0).map((mission) => mission.id); this.persist(); }
  resetCampaign(): void { this.state = fresh(); this.persist(); }
  completedCount(): number { return this.state.completed.length; }
}
