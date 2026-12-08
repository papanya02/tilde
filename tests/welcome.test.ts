import { describe, expect, it } from "vitest";
import { localBanner, remoteBanner, stripAnsi } from "../src/content/ascii";
import { GITHUB_REPO_URL } from "../src/config";
import { makeProgress } from "./helpers";
import { passwordFor } from "../src/challenges/credentials";
import { TerminalSession } from "../src/engine/terminal/TerminalSession";

describe("welcome banner", () => {
  it("shows the ASCII title, repo URL and connection details on launch", () => {
    const banner = stripAnsi(localBanner());
    expect(banner).toContain("████████╗");
    expect(banner).toContain("N I G H T   S H I F T");
    expect(banner).toContain(GITHUB_REPO_URL);
    expect(banner).toContain("ssh tilde0@tilde.local -p 2222");
    expect(banner).toContain("tilde0 / tilde0");
  });

  it("shows the repo URL and motd when an SSH session opens", () => {
    const banner = stripAnsi(
      remoteBanner("tilde4", "Welcome to node four.\n", {
        lastLogin: "Mon Dec 07 22:14:07 2026",
        system: "Debian GNU/Linux 12",
        hostname: "tilde",
      }),
    );
    expect(banner).toContain("access granted");
    expect(banner).toContain("tilde4@tilde");
    expect(banner).toContain(GITHUB_REPO_URL);
    expect(banner).toContain("Welcome to node four.");
  });

  it("is printed by the local client and by a real SSH connection", () => {
    const { progress } = makeProgress();
    const session = new TerminalSession({ progress });
    session.submit("ssh tilde0@tilde.local -p 2222");
    const login = stripAnsi(session.submitPassword(passwordFor("tilde0")!).output);
    expect(login).toContain(GITHUB_REPO_URL);
    expect(login).toContain("access granted");
    session.submit("exit");
    const about = stripAnsi(session.submit("about").output);
    expect(about).toContain(GITHUB_REPO_URL);
    expect(about).toContain("████████╗");
  });

  it("keeps a narrow banner inside a phone-sized terminal", () => {
    const local = stripAnsi(localBanner(true));
    const remote = stripAnsi(
      remoteBanner(
        "tilde0",
        "Welcome to node zero. The previous operator left a long handover note near the dispatch directory for the next shift to find.\n",
        {
          lastLogin: "Mon Dec 07 22:14:07 2026 from 10.42.0.5",
          system: "Debian GNU/Linux 12",
          hostname: "tilde",
        },
        true,
      ),
    );
    for (const banner of [local, remote]) {
      expect(banner).toContain(GITHUB_REPO_URL);
      const widest = Math.max(...banner.split("\n").map((line) => line.length));
      expect(widest).toBeLessThanOrEqual(44);
    }
    expect(local).toContain("████  ██  ██");
    expect(remote).toContain("access granted");
  });

  it("selects the narrow banner when the terminal is small", () => {
    const { progress } = makeProgress();
    const session = new TerminalSession({ progress, compact: true });
    const banner = stripAnsi(session.banner());
    expect(banner).toContain("Recover the handover, one account");
    expect(banner).not.toContain("████████╗");
  });
});
