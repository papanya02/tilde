import type { Mission, Objective, Evidence } from "../contracts";
import type { RuntimeSnapshot } from "../contracts/runtime";
import { ObjectiveRegistry, type ValidationResult } from "./ObjectiveRegistry";
export class ObjectiveEngine {
  constructor(private registry: ObjectiveRegistry) {}
  evaluate(objective: Objective, snapshot: RuntimeSnapshot, evidence: Evidence[], timeline: { id: string; at: number; label: string; detail: string }[], report?: Record<string, string>, answers?: Record<string, string>): ValidationResult { return this.registry.validate(objective, { snapshot, evidence, timeline, report, answers }); }
  complete(mission: Mission, statuses: Record<string, string>): boolean { return mission.objectives.filter((item) => item.required !== false).every((item) => statuses[item.id] === "completed"); }
}
