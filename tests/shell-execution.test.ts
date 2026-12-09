import { describe, expect, it } from "vitest";
import { Shell } from "../src/engine/shell/Shell";
import { VirtualFileSystem } from "../src/engine/filesystem/VirtualFileSystem";
import { UserManager } from "../src/engine/users/UserManager";
import { createBaseFilesystem, createDefaultSystem } from "../src/engine/challenges/SystemBuilder";

function shellFor(account = "tilde0"): { shell: Shell; users: UserManager; vfs: VirtualFileSystem } {
  const users = new UserManager();
  const vfs = new VirtualFileSystem(createBaseFilesystem({ users, currentUser: account }), users);
  const user = users.getUser(account)!;
  const shell = new Shell({
    vfs,
    users,
    user,
    system: createDefaultSystem({ user: account }),
    home: user.home,
  });
  return { shell, users, vfs };
}

describe("shell execution", () => {
  it("computes standard MD5 checksums for piped input", () => {
    const { shell } = shellFor();
    const result = shell.run("echo -n hello | md5sum");
    expect(result.output).toBe("5d41402abc4b2a76b9719d911017c592  -\\n");
    expect(result.code).toBe(0);
  });

  it("reports unknown commands like bash", () => {
    const { shell } = shellFor();
    const result = shell.run("definitely-not-a-command");
    expect(result.output).toBe("bash: definitely-not-a-command: command not found\n");
    expect(result.code).toBe(127);
  });

  it("supports pipes and redirection", () => {
    const { shell } = shellFor();
    shell.run("printf-not-needed");
    const result = shell.run("echo delta > /tmp/a");
    expect(result.output).toBe("");
    expect(shell.run("cat /tmp/a").output).toBe("delta\n");
    shell.run("echo charlie >> /tmp/a");
    const piped = shell.run("cat /tmp/a | sort | uniq -c | wc -l");
    expect(piped.output.trim()).toBe("2");
  });

  it("supports && short-circuiting", () => {
    const { shell } = shellFor();
    expect(shell.run("cat /missing && echo never").output).not.toContain("never");
    expect(shell.run("echo yes && echo after").output).toBe("yes\nafter\n");
  });

  it("suppresses errors with 2>/dev/null", () => {
    const { shell } = shellFor();
    const result = shell.run("cat /missing 2>/dev/null");
    expect(result.output).toBe("");
    expect(result.code).toBe(1);
  });

  it("tracks cwd, history and exit", () => {
    const { shell } = shellFor();
    shell.run("cd /tmp");
    expect(shell.state.cwd).toBe("/tmp");
    expect(shell.run("pwd").output).toBe("/tmp\n");
    expect(shell.run("history").output).toContain("cd /tmp");
    const exit = shell.run("exit");
    expect(exit.disconnect).toBe(true);
    expect(exit.output).toContain("logout");
  });

  it("changes directory to home with cd and ~", () => {
    const { shell } = shellFor("tilde2");
    shell.run("cd /");
    shell.run("cd ~");
    expect(shell.state.cwd).toBe("/home/tilde2");
  });

  it("creates and removes relative paths in the current directory", () => {
    const { shell } = shellFor("tilde2");
    expect(shell.run("touch note.txt").code).toBe(0);
    expect(shell.run("mkdir -p work/nested").code).toBe(0);
    expect(shell.run("cd work/nested").code).toBe(0);
    expect(shell.run("pwd").output).toBe("/home/tilde2/work/nested\n");
    shell.run("cd ~");
    expect(shell.run("ls").output).toContain("note.txt");
    expect(shell.run("ls").output).toContain("work");
    expect(shell.run("rm note.txt").code).toBe(0);
    expect(shell.run("cat note.txt").output).toContain("No such file");
  });
});
