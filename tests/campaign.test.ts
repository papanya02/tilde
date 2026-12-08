import { describe, expect, it } from "vitest";
import { makeProgress, connect } from "./helpers";
import { passwordFor } from "../src/challenges/credentials";

interface Step {
  account: string;
  commands: string[];
}

const PLAYTHROUGH: Step[] = [
  {
    account: "tilde0",
    commands: [
      "pwd",
      "whoami",
      "uname",
      "cat /var/lib/tilde/dispatch/onboarding.note",
    ],
  },
  {
    account: "tilde1",
    commands: ["ls -la", "cat /home/tilde1/.cache/.session/.handoff"],
  },
  {
    account: "tilde2",
    commands: ["ls -la /home/tilde2/incoming", "cat /home/tilde2/incoming/-"],
  },
  {
    account: "tilde3",
    commands: [
      "ls -la /srv/records",
      'cat "/srv/records/night shift/handoff key.txt"',
    ],
  },
  {
    account: "tilde4",
    commands: [
      "cat /home/tilde4/notes/maintenance.txt",
      "find /var/tmp/deep-cache -type f -size 15c -user tilde4 -group ops",
      "cat /var/tmp/deep-cache/batch-c/record-13.cache",
    ],
  },
  {
    account: "tilde5",
    commands: ["grep 'status=accepted' /var/log/relay/auth.log"],
  },
  {
    account: "tilde6",
    commands: ["sort /opt/monitoring/records/signals.txt | uniq -u"],
  },
  {
    account: "tilde7",
    commands: ["id", "cat /srv/handoff/handoff.key"],
  },
  {
    account: "tilde8",
    commands: ["getent passwd courier", "cat /var/lib/courier/outbox/current.key"],
  },
  {
    account: "tilde9",
    commands: [
      "ps aux",
      "cat /etc/tilde/handoffd.conf",
      "cat /var/cache/handoffd/next.key",
    ],
  },
  {
    account: "tilde10",
    commands: [
      "systemctl status tilde-bridge.service",
      "journalctl -u tilde-bridge.service",
      "sed -i 's#handoff.old#handoff.key#' /etc/tilde/tilde-bridge.conf",
      "systemctl restart tilde-bridge.service",
      "cat /run/tilde/bridge/next-password",
    ],
  },
  {
    account: "tilde11",
    commands: [
      "ip addr",
      "ss -tulpen",
      "dig +short handoff.tilde.lan",
      "curl http://handoff.tilde.lan:8088/manual.txt",
      "curl http://handoff.tilde.lan:8088/handoff/current",
    ],
  },
  {
    account: "tilde12",
    commands: [
      "cat /etc/cron.d/tilde-rotate",
      "cat /usr/local/sbin/rotate-handoff",
      "cat /var/spool/tilde-rotation/last-run.key",
    ],
  },
  {
    account: "tilde13",
    commands: [
      "gzip -d /home/tilde13/backups/bundle.gz",
      "tar -xf /home/tilde13/backups/bundle -C /home/tilde13/backups",
      "gzip -d /home/tilde13/backups/handoff/payload.gz",
      "cat /home/tilde13/backups/handoff/payload",
    ],
  },
  {
    account: "tilde14",
    commands: [
      "cd /opt/shift-notes",
      "git status",
      "git log --oneline",
      "git show 7ac19de",
    ],
  },
  {
    account: "tilde15",
    commands: [
      "cat /var/log/tilde/final-incident.log",
      "cat /etc/tilde/recovery-policy.conf",
      "find /srv/recovery/2026/archive -type f -size 25c -user backupbot -group restore",
      "cat /srv/recovery/2026/archive/incident-8841.data",
    ],
  },
];

describe("campaign progression", () => {
  it("starts with only tilde0 unlocked and the initial password", () => {
    const { progress } = makeProgress();
    expect(progress.isUnlocked("tilde0")).toBe(true);
    expect(progress.isUnlocked("tilde1")).toBe(false);
    expect(passwordFor("tilde0")).toBe("tilde0");
  });

  it("can complete all 16 levels in order and unlock the chain", () => {
    const { progress } = makeProgress();
    for (const step of PLAYTHROUGH) {
      expect(progress.isUnlocked(step.account)).toBe(true);
      const session = connect(progress, step.account);
      for (const command of step.commands) {
        const result = session.submit(command);
        expect(result.output).not.toContain("command not found");
        expect(result.output).not.toContain("Permission denied");
      }
      expect(progress.isCompleted(step.account)).toBe(true);
    }
    expect(progress.completedCount()).toBe(16);
    expect(progress.state.campaignComplete).toBe(true);
  });

  it("keeps locked accounts inaccessible even with the right password", () => {
    const { progress } = makeProgress();
    const session = connect(progress, "tilde0");
    session.submit("exit");
    session.submit("ssh tilde1@tilde.local -p 2222");
    const denied = session.submitPassword(passwordFor("tilde1")!);
    expect(denied.output).toContain("Permission denied");
    expect(session.connectedAccount).toBeNull();
  });

  it("requires the next password to appear in real command output", () => {
    const { progress } = makeProgress();
    const session = connect(progress, "tilde0");
    session.submit("pwd");
    session.submit("whoami");
    session.submit("uname");
    expect(progress.isCompleted("tilde0")).toBe(false);
    session.submit("cat /var/lib/tilde/dispatch/onboarding.note");
    expect(progress.isCompleted("tilde0")).toBe(true);
    expect(progress.isUnlocked("tilde1")).toBe(true);
  });
});
