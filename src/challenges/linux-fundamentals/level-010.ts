import type { LevelDefinition } from "../../engine/challenges/types";
import { withSecret } from "../../engine/challenges/types";
import {
  createBaseFilesystem,
  createDefaultSystem,
  ensureDir,
  putFile,
} from "../../engine/challenges/SystemBuilder";
import { passwordFor } from "../credentials";

const PASSWORD = passwordFor("tilde11") ?? "";

const level: LevelDefinition = {
  challenge: {
    id: "level-10",
    level: 10,
    account: "tilde10",
    title: "Broken Relay",
    difficulty: "advanced",
    description:
      "The handover service is supposed to generate a temporary key, but it is failing. The previous administrator modified its configuration. Investigate the failure and restore the service.",
    story:
      "A recent configuration change points the bridge at a key file that no longer exists. The service fails before it can generate a new handover key. Repair the configuration, restart the unit, and verify the result.",
    objectives: [
      "Investigate the current service status.",
      "Read the service logs.",
      "Identify the cause of the failure.",
      "Compare the configured path with the filesystem.",
      "Correct the configuration.",
      "Restart the service and verify it is active.",
      "Read the generated handover key.",
    ],
    hints: [
      "A failed service usually provides useful information in its status and logs.",
      "The error indicates that a referenced file cannot be found.",
      "Compare the path in the service configuration with the actual files available on the system.",
    ],
    nextAccount: "tilde11",
    validation: withSecret([
      {
        kind: "file-contains",
        path: "/etc/tilde/tilde-bridge.conf",
        text: "KeyFile=/var/lib/tilde-bridge/handoff.key",
        label: "Correct the bridge key path",
      },
      {
        kind: "service-active",
        service: "tilde-bridge.service",
        label: "Bring the bridge service to active state",
      },
      {
        kind: "file-read",
        path: "/run/tilde/bridge/next-password",
        label: "Read the generated handover key",
      },
    ]),
  },
  build(users) {
    const fs = createBaseFilesystem({ users, currentUser: "tilde10" });
    ensureDir(fs, "/etc/tilde", { mode: 0o755 });
    putFile(
      fs,
      "/etc/tilde/tilde-bridge.conf",
      `[Service]
Name=tilde-bridge
# Last edited during rotation 41 — path not verified.
KeyFile=/var/lib/tilde-bridge/handoff.old
StateDir=/run/tilde/bridge
Rotation=41
`,
      { owner: "tilde10", group: "tilde10", mode: 0o644 },
    );
    ensureDir(fs, "/var/lib/tilde-bridge", { mode: 0o755 });
    putFile(
      fs,
      "/var/lib/tilde-bridge/handoff.key",
      `BRIDGE SOURCE KEY
Do not distribute. The bridge reads this file and writes a
short-lived handover token for the next station.
`,
      { mode: 0o644 },
    );
    putFile(
      fs,
      "/var/lib/tilde-bridge/README",
      `TILDE BRIDGE
------------
The bridge reads its configuration from /etc/tilde/tilde-bridge.conf.
It writes the generated handover token to /run/tilde/bridge/next-password.

After any configuration change, restart tilde-bridge.service.
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/etc/systemd/system", { mode: 0o755 });
    putFile(
      fs,
      "/etc/systemd/system/tilde-bridge.service",
      `[Unit]
Description=TILDE handover bridge
After=network.target

[Service]
Type=simple
ExecStart=/usr/local/lib/tilde/bridge --config /etc/tilde/tilde-bridge.conf
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
`,
      { mode: 0o644 },
    );
    ensureDir(fs, "/usr/local/lib/tilde", { mode: 0o755 });
    putFile(
      fs,
      "/usr/local/lib/tilde/bridge",
      `#!/bin/sh
# TILDE handover bridge
# Reads KeyFile from /etc/tilde/tilde-bridge.conf and writes a short-lived token.
exec /usr/bin/python3 /usr/local/lib/tilde/bridge.py --config "$@"
`,
      { mode: 0o755 },
    );
    ensureDir(fs, "/home/tilde10/notes", { owner: "tilde10", group: "tilde10" });
    putFile(
      fs,
      "/home/tilde10/notes/bridge.txt",
      `The bridge stopped generating keys after the last edit.
Start with systemctl. The logs usually say exactly which path failed.
`,
      { owner: "tilde10", group: "tilde10", mode: 0o644 },
    );

    const system = createDefaultSystem({ user: "tilde10" });
    system.services["tilde-bridge.service"] = {
      name: "tilde-bridge.service",
      description: "TILDE handover bridge",
      status: "failed",
      enabled: true,
      since: "2026-12-07 23:31:44",
      configPath: "/etc/tilde/tilde-bridge.conf",
      outputPath: "/run/tilde/bridge/next-password",
      secretKey: "tilde11",
      keyFile: "/var/lib/tilde-bridge/handoff.old",
      logs: [
        { timestamp: "2026-12-07 23:31:41", message: "Started TILDE handover bridge." },
        {
          timestamp: "2026-12-07 23:31:42",
          message: "Loading configuration from /etc/tilde/tilde-bridge.conf",
        },
        {
          timestamp: "2026-12-07 23:31:44",
          message:
            "cannot open key file /var/lib/tilde-bridge/handoff.old: No such file or directory",
        },
        {
          timestamp: "2026-12-07 23:31:44",
          message: "Bridge exited with status 1/FAILURE.",
        },
        {
          timestamp: "2026-12-07 23:31:44",
          message: "tilde-bridge.service: Main process exited, code=exited, status=1/FAILURE",
        },
        {
          timestamp: "2026-12-07 23:31:44",
          message: "tilde-bridge.service: Failed with result 'exit-code'.",
        },
      ],
    };
    return { fs, system };
  },
};

export default level;
