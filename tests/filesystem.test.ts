import { describe, expect, it } from "vitest";
import { VirtualFileSystem, fileSize } from "../src/engine/filesystem/VirtualFileSystem";
import { modeToString } from "../src/engine/filesystem/Permissions";
import { UserManager } from "../src/engine/users/UserManager";
import {
  createBaseFilesystem,
  dirNode,
  fileNode,
  linkNode,
} from "../src/engine/challenges/SystemBuilder";

function setup(account = "tilde0") {
  const users = new UserManager();
  const root = createBaseFilesystem({ users, currentUser: account });
  const vfs = new VirtualFileSystem(root, users);
  return { users, root, vfs, identity: users.identity(users.getUser(account)!) };
}

describe("virtual filesystem", () => {
  it("resolves base system files and symlinked binaries", () => {
    const { vfs, identity } = setup();
    expect(vfs.readFile("/etc/hostname", identity).node.content.trim()).toBe("tilde");
    expect(vfs.readFile("/bin/ls", identity).node.type).toBe("file");
    expect(vfs.readFile("/usr/bin/ls", identity).node.size).toBe(43_128);
  });

  it("enforces file and directory permissions", () => {
    const { vfs, users } = setup();
    const root = vfs.root;
    const secure = dirNode("secure", { owner: "root", group: "root", mode: 0o700 });
    secure.children["secret.txt"] = fileNode("secret.txt", "top secret\n", {
      owner: "root",
      group: "root",
      mode: 0o600,
    });
    root.children["secure"] = secure;
    const tilde0 = users.identity(users.getUser("tilde0")!);
    const rootId = users.identity(users.getUser("root")!);
    expect(() => vfs.readFile("/secure/secret.txt", tilde0)).toThrowError(/EACCES/);
    expect(vfs.readFile("/secure/secret.txt", rootId).node.content).toBe("top secret\n");
  });

  it("supports symlinks and serialization round trips", () => {
    const { vfs, users, identity } = setup();
    vfs.root.children["latest"] = linkNode("latest", "/etc/hostname");
    expect(vfs.readFile("/latest", identity).node.content.trim()).toBe("tilde");
    const restored = VirtualFileSystem.fromJSON(JSON.parse(vfs.serialize()), users);
    expect(restored.readRaw("/etc/motd")).toBe(vfs.readRaw("/etc/motd"));
    expect(fileSize(restored.rawNode("/usr/bin/ls")! as never)).toBe(43_128);
  });

  it("writes, appends and removes files as their owner", () => {
    const { vfs, identity } = setup();
    vfs.writeFile("/home/tilde0/test.txt", "one\n", identity);
    vfs.writeFile("/home/tilde0/test.txt", "two\n", identity, { append: true });
    expect(vfs.readFile("/home/tilde0/test.txt", identity).node.content).toBe("one\ntwo\n");
    vfs.remove("/home/tilde0/test.txt", identity);
    expect(vfs.exists("/home/tilde0/test.txt")).toBe(false);
  });

  it("serializes simulated archive sizes without real compression", () => {
    const { vfs, identity } = setup();
    const text = "a".repeat(100);
    const gz = vfs.createFile("/home/tilde0/x.gz", text, identity);
    gz.archive = { kind: "gzip" };
    gz.size = 60;
    expect(fileSize(gz)).toBe(60);
    expect(vfs.readRaw("/home/tilde0/x.gz")).toBe(text);
  });

  it("renders full nine-character permission strings", () => {
    expect(modeToString(0o777)).toBe("rwxrwxrwx");
    expect(modeToString(0o644)).toBe("rw-r--r--");
    expect(modeToString(0o755)).toBe("rwxr-xr-x");
    expect(modeToString(0o600)).toBe("rw-------");
    expect(modeToString(0o000)).toBe("---------");
  });
});
