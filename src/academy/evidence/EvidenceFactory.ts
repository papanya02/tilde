import type { Evidence } from "../contracts";
import type { AcademyEvent } from "../contracts/events";

const details = (source: string, summary: string): Record<string, string> => ({ source, observation: summary });
export function evidenceFromEvent(event: AcademyEvent): Evidence[] {
  const source = String(event.payload.path ?? event.payload.command ?? event.payload.service ?? "runtime");
  const make = (id: string, kind: string, summary: string): Evidence => ({ id, missionId: event.missionId, kind, source, observedAt: event.timestamp, summary, details: details(source, summary), verified: true });
  if (event.missionId === "broken-systems-01") {
    if (event.type === "command.executed" && event.payload.command === "getent" && (event.payload.args as string[]).join(" ") === "passwd backup-old") return [make("account.record", "account", "Observed the legacy backup-old account record.")];
    if (event.type === "command.executed" && event.payload.command === "ls" && (event.payload.args as string[]).includes("/home/backup-old")) return [make("account.home_directory", "filesystem", "Inspected the backup-old home directory.")];
    if (event.type === "file.read" && event.payload.path === "/home/backup-old/.config/backup-agent.conf") return [make("backup.configuration", "configuration", "Read the obsolete backup agent configuration.")];
    if (event.type === "file.read" && event.payload.path === "/etc/cron.d/legacy-backup") return [make("legacy.cron.reference", "scheduled-task", "Observed the legacy scheduled backup task.")];
    if (event.type === "file.read" && event.payload.path === "/home/backup-old/archive/README.txt") return [make("backup.archive.note", "operational-note", "Read the retired backup workflow note.")];
  }
  if (event.missionId === "broken-systems-02") {
    if (event.type === "service.inspected" && event.payload.service === "archive-sync.service" && event.payload.status === "failed") return [make("service.initial_failure", "service", "Confirmed archive-sync is failed.")];
    if (event.type === "command.executed" && event.payload.command === "journalctl") return [make("service.journal_error", "service-log", "Reviewed the archive-sync journal.")];
    if (event.type === "file.read" && event.payload.path === "/etc/archive-sync/agent.conf") return [make("configuration.invalid_value", "configuration", "Observed the invalid retry limit.")];
    if (event.type === "file.modified" && event.payload.path === "/etc/archive-sync/agent.conf") return [make("configuration.corrected", "configuration", "Modified archive-sync configuration.")];
    if (event.type === "service.inspected" && event.payload.service === "archive-sync.service" && event.payload.status === "active") return [make("service.active", "service", "Verified archive-sync is active.")];
  }
  if (event.missionId === "broken-systems-03") {
    if (event.type === "command.executed" && event.payload.command === "grep") {
      const args = event.payload.args as string[];
      const search = args.join(" ");
      if (search.includes("Failed password")) return [make("auth.failed_attempts", "auth-log", "Identified repeated failed authentication attempts.")];
      if (search.includes("Accepted password")) return [make("auth.successful_login", "auth-log", "Identified the successful suspicious login."), make("auth.suspicious_source", "network-source", "Observed unfamiliar source 192.0.2.77.")];
      if (search.includes("sudo") || search.includes("session opened")) return [make("auth.privilege_escalation", "privilege-escalation", "Identified the privilege escalation event."), make("auth.command_execution", "command-execution", "Identified the suspicious command execution.")];
    }
  }
  return [];
}
