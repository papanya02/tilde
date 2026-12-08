export type AcademyEventType =
  | "runtime.started" | "runtime.stopped" | "runtime.reset" | "command.executed"
  | "file.read" | "file.modified" | "file.created" | "file.deleted" | "file.permission_changed"
  | "service.inspected" | "service.started" | "service.stopped" | "service.failed" | "service.recovered"
  | "evidence.discovered" | "timeline.entry_created" | "objective.completed" | "objective.failed"
  | "report.submitted" | "mission.completed";

export interface AcademyEvent {
  id: string;
  type: AcademyEventType;
  missionId: string;
  scenarioId: string;
  timestamp: number;
  payload: Record<string, string | number | boolean | string[]>;
}
