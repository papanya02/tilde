import { describe, expect, it } from "vitest";
import { BrowserSimulationRuntime } from "../src/academy/runtime/BrowserSimulationRuntime";
import { AcademyProgress } from "../src/academy/progress";
import { MemoryStorage } from "../src/persistence/Storage";
import { createMissionLifecycle } from "../src/academy/missions/MissionLifecycle";

function report(values: Record<string, string>): Record<string, string> { return values; }
describe("Academy browser simulation runtime", () => {
  it("boots the original Clmystery corpus as an isolated admin investigation", () => {
    const runtime = new BrowserSimulationRuntime("case-files-01", "clmystery");
    runtime.start();
    expect(runtime.executeCommand("whoami").output).toBe("admin\\n");
    expect(runtime.executeCommand("cd /home/admin/clmystery").code).toBe(0);
    expect(runtime.executeCommand("ls").output).toContain("mystery");
    expect(runtime.executeCommand("cat instructions").output).toContain("mystery");
    expect(runtime.executeCommand("cat solution").code).not.toBe(0);
    expect(runtime.executeCommand('echo "not a suspect" | md5sum | grep -qif /dev/stdin encoded').code).toBe(1);
    runtime.dispose();
  });
  it("creates isolated scenario filesystems and resets deterministically", () => {
    const first = new BrowserSimulationRuntime("broken-systems-01", "forgotten-account"); first.start();
    expect(first.executeCommand("cat /home/backup-old/.config/backup-agent.conf").output).toContain("legacy-monthly");
    const second = new BrowserSimulationRuntime("broken-systems-02", "silent-service"); second.start();
    expect(second.executeCommand("cat /home/backup-old/.config/backup-agent.conf").code).not.toBe(0);
    first.reset(); expect(first.executeCommand("cat /etc/cron.d/legacy-backup").output).toContain("backup-old");
    first.stop(); expect(first.getStatus()).toBe("stopped");
  });
  it("completes forgotten account through observations and a persisted report", () => {
    const progress = new AcademyProgress(new MemoryStorage()); const mission = createMissionLifecycle("broken-systems-01", progress);
    ["whoami", "id", "getent passwd backup-old", "ls -la /home/backup-old", "cat /home/backup-old/.config/backup-agent.conf", "cat /etc/cron.d/legacy-backup"].forEach((command) => mission.execute(command));
    mission.submitReport(report({ account: "backup-old", findings: "The former backup operator remains configured and the old scheduled job still invokes its obsolete archive workflow.", recommendedAction: "Disable the cron entry through change control, lock the account, retain required records, then remove the unused identity after verification." }));
    expect(progress.isCompleted("broken-systems-01")).toBe(true); expect(progress.isUnlocked("broken-systems-02")).toBe(true);
  });
  it("requires corrected config before the service can recover", () => {
    const progress = new AcademyProgress(new MemoryStorage()); progress.state.unlocked.push("broken-systems-02"); const mission = createMissionLifecycle("broken-systems-02", progress);
    expect(mission.execute("systemctl start archive-sync").code).toBe(1);
    ["systemctl status archive-sync", "journalctl -u archive-sync", "cat /var/log/archive-sync.log", "cat /etc/archive-sync/agent.conf", "sed -i 's/retry_limit=zero/retry_limit=3/' /etc/archive-sync/agent.conf", "systemctl reset-failed archive-sync", "systemctl start archive-sync", "systemctl status archive-sync"].forEach((command) => mission.execute(command));
    mission.submitReport(report({ rootCause: "The agent configuration used retry_limit=zero, which is not a positive integer.", configurationChange: "Changed only retry_limit to 3 while retaining source and destination paths.", verification: "Reset the failed unit, started archive-sync and verified Active: active running state." }));
    expect(progress.isCompleted("broken-systems-02")).toBe(true);
    expect(progress.isUnlocked("broken-systems-03")).toBe(true);
  });
  it("runs the intrusion investigation, answers and report through to campaign completion", () => {
    const storage = new MemoryStorage(); const progress = new AcademyProgress(storage); progress.state.unlocked.push("broken-systems-03"); const mission = createMissionLifecycle("broken-systems-03", progress);
    ["hostname", "ls -lah /var/log", "grep 'Failed password' /var/log/auth.log", "grep 'Accepted password' /var/log/auth.log", "grep sudo /var/log/auth.log"].forEach((command) => mission.execute(command));
    ["failed", "login", "sudo", "command"].forEach((label, index) => mission.addTimeline(label, `verified ${label} event`, 1765152000000 + index));
    mission.submitReport(report({ summary: "Suspicious overnight authentication activity was confirmed.", account: "deploy", source: "192.0.2.77", timeline: "Failed password attempts preceded accepted login, sudo escalation and remote bootstrap execution.", evidence: "Authentication log, accepted source, sudo record and command execution were collected.", attackSequence: "Password spraying followed by login and privileged remote command execution.", containment: "Disable sessions, rotate deploy credentials and block the suspicious source.", remediation: "Require stronger authentication, limit sudo and alert on failure bursts." }));
    expect(progress.isCompleted("broken-systems-03")).toBe(true);
    expect(new AcademyProgress(storage).isCompleted("broken-systems-03")).toBe(true);
  });
});
