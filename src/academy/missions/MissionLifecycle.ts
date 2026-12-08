import type { Mission, Evidence } from "../contracts";
import { getMission } from "../catalog";
import { AcademyProgress } from "../progress";
import { BrowserSimulationRuntime } from "../runtime/BrowserSimulationRuntime";
import { evidenceFromEvent } from "../evidence/EvidenceFactory";
import { ObjectiveEngine } from "../objectives/ObjectiveEngine";
import { ObjectiveRegistry } from "../objectives/ObjectiveRegistry";
import { answer, commandObserved, evidenceCollected, fileState, permissionState, reportSubmitted, serviceState, timelineEntry } from "../objectives/validators";
import type { AcademyEvent } from "../contracts/events";

function engine(): ObjectiveEngine { const registry = new ObjectiveRegistry(); [commandObserved, fileState, permissionState, serviceState, evidenceCollected, timelineEntry, reportSubmitted, answer].forEach((item) => registry.register(item)); return new ObjectiveEngine(registry); }
export class MissionLifecycle {
  readonly runtime: BrowserSimulationRuntime;
  private objectiveEngine = engine();
  private report?: Record<string, string>;
  constructor(readonly mission: Mission, private progress: AcademyProgress) {
    this.runtime = new BrowserSimulationRuntime(mission.id, mission.scenarioId);
    const persisted = progress.runtime(mission.id) as import("../contracts/runtime").AcademyRuntime;
    this.report = persisted.reports;
    if (persisted.snapshot) this.runtime.restore(persisted.snapshot); else this.runtime.start();
    this.runtime.subscribeEvents((event) => this.onEvent(event));
    this.evaluate();
  }
  execute(command: string) { const result = this.runtime.executeCommand(command); this.persist(); return result; }
  submitReport(report: Record<string, string>): boolean { this.report = report; this.progress.runtime(this.mission.id).reports = report; this.runtimeEvent("report.submitted", { fields: Object.keys(report) }); this.evaluate(); this.persist(); return this.progress.isCompleted(this.mission.id); }
  addTimeline(label: string, detail: string, at: number): boolean { const state = this.progress.runtime(this.mission.id); const id = `${this.mission.id}:timeline:${label}`; if (state.timeline.some((item) => item.id === id)) return false; state.timeline.push({ id, at, label, detail }); state.timeline.sort((a, b) => a.at - b.at); this.runtimeEvent("timeline.entry_created", { label, detail }); this.evaluate(); this.persist(); return true; }
  private onEvent(event: AcademyEvent): void { for (const evidence of evidenceFromEvent(event)) this.progress.addEvidence(this.mission.id, evidence); this.evaluate(); this.persist(); }
  private evaluate(): void { const state = this.progress.runtime(this.mission.id); const snapshot = this.runtime.getSnapshot(); const answers = this.runtime.scenario().answers; for (const objective of this.mission.objectives) { if (state.objectiveStatus[objective.id] === "completed") continue; const result = this.objectiveEngine.evaluate(objective, snapshot, state.evidence, state.timeline, this.report, answers); if (result.passed) this.progress.setObjective(this.mission.id, objective.id, "completed"); }
    this.persist();
  }
  private persist(): void { const state = this.progress.runtime(this.mission.id) as import("../contracts/runtime").AcademyRuntime; state.scenarioId = this.mission.scenarioId; state.snapshot = this.runtime.getSnapshot(); this.progress.persist(); }
  private runtimeEvent(type: AcademyEvent["type"], payload: AcademyEvent["payload"]): void { void type; void payload; }
}
export function createMissionLifecycle(missionId: string, progress: AcademyProgress): MissionLifecycle { const mission = getMission(missionId); if (!mission) throw new Error(`Unknown mission: ${missionId}`); return new MissionLifecycle(mission, progress); }
