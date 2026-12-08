import { describe, expect, it } from "vitest";
import { makeLevelShell, makeShell } from "./helpers";
import { passwordFor } from "../src/challenges/credentials";

describe("level data contracts", () => {
  it("level 4 hides exactly one 15-byte record for tilde4/ops", () => {
    const { vfs } = makeLevelShell("tilde4");
    const matches: string[] = [];
    const visit = (path: string) => {
      const node = vfs.rawNode(path);
      if (!node) return;
      if (node.type === "dir") {
        for (const child of Object.keys(node.children)) visit(`${path}/${child}`);
      } else if (node.type === "file") {
        const bytes = new TextEncoder().encode(node.content).length;
        if (node.owner === "tilde4" && node.group === "ops" && bytes === 15) {
          matches.push(path);
        }
      }
    };
    visit("/var/tmp/deep-cache");
    expect(matches).toEqual(["/var/tmp/deep-cache/batch-c/record-13.cache"]);
    expect(vfs.readRaw(matches[0])).toBe(`${passwordFor("tilde5")}\n`);
  });

  it("level 5 has one accepted handoff event among more than fifty log lines", () => {
    const { vfs } = makeLevelShell("tilde5");
    const log = vfs.readRaw("/var/log/relay/auth.log")!;
    const lines = log.trim().split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(50);
    expect(lines.filter((line) => line.includes("event=HANDOFF status=accepted"))).toHaveLength(1);
    expect(log).toContain(passwordFor("tilde6")!);
  });

  it("level 6 leaves exactly one unique signal", () => {
    const { shell } = makeLevelShell("tilde6");
    const result = shell.run("sort /opt/monitoring/records/signals.txt | uniq -u");
    expect(result.output).toBe(`${passwordFor("tilde7")}\n`);
  });

  it("level 10 starts failed and only generates the key after repair and restart", () => {
    const { shell } = makeLevelShell("tilde10");
    expect(shell.run("systemctl is-active tilde-bridge.service").output.trim()).toBe("failed");
    const failed = shell.run("systemctl restart tilde-bridge.service");
    expect(failed.code).toBe(1);
    expect(shell.run("cat /run/tilde/bridge/next-password").output).toContain("No such file");

    const edited = shell.run(
      "sed -i 's#handoff.old#handoff.key#' /etc/tilde/tilde-bridge.conf",
    );
    expect(edited.code).toBe(0);
    expect(shell.run("systemctl restart tilde-bridge.service").code).toBe(0);
    expect(shell.run("systemctl is-active tilde-bridge.service").output.trim()).toBe("active");
    expect(shell.run("cat /run/tilde/bridge/next-password").output).toBe(
      `${passwordFor("tilde11")}\n`,
    );
  });

  it("level 13 nests gzip inside tar inside gzip", () => {
    const { shell } = makeLevelShell("tilde13");
    expect(shell.run("file /home/tilde13/backups/bundle.gz").output).toContain("gzip");
    expect(shell.run("tar -tf /home/tilde13/backups/bundle.gz").code).not.toBe(0);
    expect(shell.run("gzip -d /home/tilde13/backups/bundle.gz").code).toBe(0);
    expect(shell.run("tar -xf /home/tilde13/backups/bundle -C /home/tilde13/backups").code).toBe(0);
    expect(shell.run("file /home/tilde13/backups/handoff/payload.gz").output).toContain("gzip");
    expect(shell.run("gzip -d /home/tilde13/backups/handoff/payload.gz").code).toBe(0);
    expect(shell.run("cat /home/tilde13/backups/handoff/payload").output).toBe(
      `${passwordFor("tilde14")}\n`,
    );
  });

  it("level 14 keeps the removed password in git history", () => {
    const { shell } = makeLevelShell("tilde14");
    shell.run("cd /opt/shift-notes");
    expect(shell.run("git status").output).toContain("working tree clean");
    expect(shell.run("git log --oneline").output).toContain("Remove obsolete handover credentials");
    const show = shell.run("git show 7ac19de");
    expect(show.output).toContain(`PASSWORD=${passwordFor("tilde15")}`);
    const pathShow = shell.run("git show 7ac19de:config/dispatch.env");
    expect(pathShow.output).toContain(`PASSWORD=${passwordFor("tilde15")}`);
  });

  it("level 15 contains a single recovery file matching the incident policy", () => {
    const { shell, vfs } = makeLevelShell("tilde15");
    const found = shell.run(
      "find /srv/recovery/2026/archive -type f -size 25c -user backupbot -group restore",
    );
    expect(found.output).toBe("/srv/recovery/2026/archive/incident-8841.data\n");
    expect(vfs.readRaw("/srv/recovery/2026/archive/incident-8841.data")).toBe(
      "TILDE{you_found_the_way}\n",
    );
  });
});

describe("command simulations", () => {
  it("supports network inspection and curl route errors", () => {
    const { shell } = makeLevelShell("tilde11");
    expect(shell.run("ip addr").output).toContain("10.42.0.17");
    expect(shell.run("ss -tulpen").output).toContain("handoff-http");
    expect(shell.run("dig +short handoff.tilde.lan").output.trim()).toBe("10.42.0.53");
    expect(shell.run("curl http://10.42.0.53:8088/healthz").output).toBe("ok\n");
    expect(shell.run("curl -s http://10.42.0.53:8088/nope").code).toBe(0);
  });

  it("reports permission errors for unreadable files", () => {
    const { shell } = makeLevelShell("tilde7");
    expect(shell.run("cat /srv/handoff/root-key").output).toContain("Permission denied");
    expect(shell.run("cat /srv/handoff/handoff.key").output).toContain(passwordFor("tilde8")!);
  });

  it("runs journalctl and crontab", () => {
    const { shell } = makeLevelShell("tilde12");
    expect(shell.run("crontab -l").output).toContain("no crontab");
    expect(shell.run("journalctl -u cron.service").output).toContain("cron");
  });

  it("supports base shell builtins", () => {
    const { shell } = makeShell("tilde1");
    expect(shell.run("echo $HOME").output).toBe("/home/tilde1\n");
    expect(shell.run("export GREETING=hello").code).toBe(0);
    expect(shell.run("echo $GREETING").output).toBe("hello\n");
    expect(shell.run("which ls").output).toBe("/usr/bin/ls\n");
    expect(shell.run("man find").output).toContain("FIND(1)");
    expect(shell.run("help find").output).toContain("Usage:");
  });
});
