import type { EngineEvent } from "../../engine/shell/ExecutionContext";
import type { AcademyEvent } from "../contracts/events";
export function adaptTerminalEvents(events: EngineEvent[], missionId: string, scenarioId: string, now: number): AcademyEvent[] {
  return events.map((event, index) => {
    const payload: Record<string, string | number | boolean | string[]> = {};
    if (event.type === "command") { payload.command = event.name; payload.args = event.args; }
    if (event.type === "file-read" || event.type === "file-modified" || event.type === "extracted") payload.path = event.path;
    if (event.type === "service") { payload.service = event.service; payload.status = event.status; }
    if (event.type === "http") { payload.method = event.method; payload.path = event.path; payload.status = event.status; }
    return { id: `${missionId}:${now}:${index}:${event.type}`, type: event.type === "command" ? "command.executed" : event.type === "file-read" ? "file.read" : event.type === "file-modified" ? "file.modified" : event.type === "service" ? "service.inspected" : "evidence.discovered", missionId, scenarioId, timestamp: now + index, payload };
  });
}
